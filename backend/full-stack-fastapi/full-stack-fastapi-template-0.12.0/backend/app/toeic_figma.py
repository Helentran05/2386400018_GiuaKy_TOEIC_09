"""Additional teacher endpoints for the original Figma interface (local development)."""
from fastapi import APIRouter, HTTPException, UploadFile, File
from app.toeic_db import get_connection
from app.toeic_parser import parse_exam

router = APIRouter(prefix="/api/v1/figma", tags=["Figma Teacher"])


def rows(cur, statement, *params):
    cur.execute(statement, *params)
    columns = [column[0] for column in cur.description]
    return [dict(zip(columns, row)) for row in cur.fetchall()]


def field(row, *names, default=None):
    for name in names:
        if name in row:
            return row[name]
    return default


def require_exam(cur, exam_id, lock=False):
    result = rows(cur, "SELECT * FROM Exam " + ("WITH (UPDLOCK, HOLDLOCK) " if lock else "") + "WHERE ExamId = ?", exam_id)
    if not result:
        raise HTTPException(404, "Không tìm thấy đề thi")
    return result[0]


def snapshot(cur, exam_id):
    exam = require_exam(cur, exam_id)
    parts = rows(cur, "SELECT * FROM ExamPart WHERE ExamId = ? ORDER BY Part", exam_id)
    groups = rows(cur, "SELECT * FROM QuestionGroup WHERE ExamId = ? ORDER BY Part, GroupId", exam_id)
    passages = rows(cur, "SELECT p.* FROM Passage p JOIN QuestionGroup g ON p.GroupId = g.GroupId WHERE g.ExamId = ?", exam_id)
    questions = rows(cur, "SELECT * FROM Question WHERE ExamId = ? ORDER BY QuestionNo", exam_id)
    options = rows(cur, "SELECT a.* FROM Answer a JOIN Question q ON a.QuestionId = q.QuestionId WHERE q.ExamId = ?", exam_id)
    return {
        "id": exam["ExamId"], "title": exam["Title"], "time": exam["DurationMinutes"],
        "created": exam["CreatedAt"], "published": int(exam["Status"]) == 1,
        "directions": [next((p["Directions"] for p in parts if p["Part"] == n), "") for n in (5, 6, 7)],
        "groups": [{
            "id": g["GroupId"], "part": g["Part"] - 5,
            "code": g["GroupCode"], "instruction": g.get("Instruction") or "",
            "shuffle": bool(field(g, "AllowShuffleGroup", "ShuffleGroup", "AllowShuffleQuestion", "ShuffleQuestion", "ShuffleQuestions", "AllowShuffleQuestions", "ShuffleQ", default=0)),
            "docs": [p["PassageText"] or "" for p in sorted((p for p in passages if p["GroupId"] == g["GroupId"]), key=lambda p: field(p, "OrderNo", "PassageId"))],
            "passageIds": [p["PassageId"] for p in sorted((p for p in passages if p["GroupId"] == g["GroupId"]), key=lambda p: field(p, "OrderNo", "PassageId"))],
        } for g in groups],
        "questions": [{
            "id": q["QuestionId"], "n": q["QuestionNo"], "text": q["Content"] or "",
            "options": [next((a["Content"] for a in options if a["QuestionId"] == q["QuestionId"] and a["OptionKey"] == k), "") for k in "ABCD"],
            "answer": "ABCD".find(q["CorrectKey"] or "!"), "hint": q["Hint"] or "",
            "shuffle": bool(field(q, "AllowShuffleAnswer", "ShuffleAnswer", "ShuffleAnswers", "AllowShuffleAnswers", "ShuffleA", default=0)),
            "independent": bool(field(q, "AllowShuffleQuestion", "ShuffleQuestion", "ShuffleQuestions", "AllowShuffleQuestions", "ShuffleQ", default=0)),
            "group": q["GroupId"] or 0,
        } for q in questions],
    }


@router.get("/exams")
def get_exams():
    conn = get_connection()
    try:
        cur = conn.cursor()
        all_exams = rows(cur, "SELECT e.*, (SELECT COUNT(*) FROM Question q WHERE q.ExamId=e.ExamId) AS QuestionCount FROM Exam e ORDER BY e.ExamId DESC")
        return [{
            "id": e["ExamId"], "title": e["Title"], "time": e["DurationMinutes"],
            "created": e["CreatedAt"], "published": int(e["Status"]) == 1,
            "questionCount": e["QuestionCount"],
        } for e in all_exams]
    finally:
        conn.close()


@router.get("/exams/{exam_id}")
def get_exam(exam_id: int):
    conn = get_connection()
    try:
        return snapshot(conn.cursor(), exam_id)
    finally:
        conn.close()


@router.get("/attempts")
def get_attempts():
    conn = get_connection()
    try:
        cur = conn.cursor()
        attempts = rows(cur, "SELECT * FROM Attempt ORDER BY StartedAt DESC")
        wrong = rows(cur, """SELECT aa.AttemptId, q.QuestionNo FROM AttemptAnswer aa
            JOIN Question q ON q.QuestionId = aa.QuestionId
            WHERE aa.SelectedAnswerId IS NOT NULL AND aa.IsCorrect = 0""")
        return [{
            "id": str(a["AttemptId"]), "exam": a["ExamId"], "name": a["StudentName"],
            "start": a["StartedAt"], "end": a["SubmittedAt"],
            "right": a["CorrectCount"], "wrong": a["WrongCount"], "skipped": a["SkippedCount"],
            "errors": [w["QuestionNo"] for w in wrong if w["AttemptId"] == a["AttemptId"]],
            "status": "Đang làm bài" if int(a["Status"]) == 0 else ("Hết giờ" if int(a["Status"]) == 2 else "Đã nộp bài"),
        } for a in attempts]
    finally:
        conn.close()


@router.post("/validate")
def validate(file: UploadFile = File(...)):
    if not (file.filename or "").lower().endswith(".docx"):
        raise HTTPException(400, "Chỉ hỗ trợ tệp Word .docx")
    try:
        data = parse_exam(file.file.read())
    except Exception as exc:
        raise HTTPException(400, str(exc) if isinstance(exc, ValueError) else "Không đọc được tệp Word") from exc
    parts = []
    groups = passages = 0
    for part in data["parts"]:
        group_list = part["groups"]
        parts.append(len(part["questions"]) + sum(len(g["questions"]) for g in group_list))
        groups += len(group_list)
        passages += sum(len(g["passages"]) for g in group_list)
    return {"title": data["title"], "minutes": data["minutes"], "parts": parts,
            "questions": sum(parts), "groups": groups, "passages": passages, "answers": sum(parts)*4}


def fail(message):
    raise HTTPException(400, message)


def column(row, *names):
    name = next((name for name in names if name in row), None)
    if not name:
        raise HTTPException(409, "Chưa xác định được cột hoán vị trong SQL Server: " + ", ".join(names))
    return name


@router.put("/exams/{exam_id}")
def edit_exam(exam_id: int, data: dict):
    """Atomic draft update; cannot change the number of questions or reading links."""
    conn = get_connection()
    try:
        cur = conn.cursor()
        exam = require_exam(cur, exam_id, lock=True)
        if int(exam["Status"]) != 0:
            raise HTTPException(409, "Chỉ được chỉnh sửa đề bản nháp")
        title, directions = data.get("title"), data.get("directions")
        if not isinstance(title, str) or not title.strip() or len(title) > 200 or data.get("time") != 75:
            fail("Tên đề tối đa 200 ký tự và thời lượng phải là 75 phút")
        if not isinstance(directions, list) or len(directions) != 3 or any(not isinstance(d, str) or not d.strip() for d in directions):
            fail("Phải có hướng dẫn cho 3 Part")
        old = snapshot(cur, exam_id)
        old_q = {q["n"]: q for q in old["questions"]}
        new_q = data.get("questions", [])
        if len(new_q) != 100 or sorted(q.get("n", 0) for q in new_q) != list(range(101,201)) or len(old_q) != 100:
            fail("Phải có đủ 100 câu từ 101 đến 200")
        cur.execute("UPDATE Exam SET Title=?, DurationMinutes=? WHERE ExamId=?", title.strip(), 75, exam_id)
        for i, d in enumerate(directions):
            cur.execute("UPDATE ExamPart SET Directions=? WHERE ExamId=? AND Part=?", d, exam_id, i+5)
        question_row = rows(cur, "SELECT TOP 1 * FROM Question WHERE ExamId=?", exam_id)[0]
        qa_col = column(question_row, "AllowShuffleAnswer", "ShuffleAnswer", "ShuffleAnswers", "AllowShuffleAnswers", "ShuffleA")
        qq_col = column(question_row, "AllowShuffleQuestion", "ShuffleQuestion", "ShuffleQuestions", "AllowShuffleQuestions", "ShuffleQ")
        for q in new_q:
            n = q["n"]
            previous = old_q[n]
            content, hint, opts, answer = q.get("text"), q.get("hint"), q.get("options"), q.get("answer")
            if q.get("group") != previous["group"]:
                fail("Không được thay đổi liên kết nhóm bài đọc")
            if not isinstance(content, str) or (not 131 <= n <= 146 and not content.strip()):
                fail(f"Câu {n}: thiếu nội dung")
            if not isinstance(hint, str) or not hint.strip():
                fail(f"Câu {n}: thiếu gợi ý")
            if not isinstance(opts, list) or len(opts) != 4 or any(not isinstance(o, str) or not o.strip() for o in opts) or type(answer) is not int or not 0 <= answer <= 3:
                fail(f"Câu {n}: phương án hoặc đáp án không hợp lệ")
            qid = previous["id"]
            cur.execute(f"UPDATE Question SET Content=?, Hint=?, CorrectKey=?, [{qa_col}]=?, [{qq_col}]=? WHERE QuestionId=? AND ExamId=?",
                        content or None, hint, "ABCD"[answer], int(bool(q.get("shuffle"))), int(n <= 130 and bool(q.get("independent"))), qid, exam_id)
            for key, option in zip("ABCD", opts):
                cur.execute("UPDATE Answer SET Content=? WHERE QuestionId=? AND OptionKey=?", option, qid, key)
        old_groups = {g["id"]: g for g in old["groups"]}
        new_groups = data.get("groups", [])
        if sorted(g.get("id", 0) for g in new_groups) != sorted(old_groups):
            fail("Không được thêm hoặc xóa nhóm bài đọc")
        if new_groups:
            group_row = rows(cur, "SELECT TOP 1 * FROM QuestionGroup WHERE ExamId=?", exam_id)[0]
            group_col = column(group_row, "AllowShuffleGroup", "ShuffleGroup", "AllowShuffleQuestion", "ShuffleQuestion", "ShuffleQuestions", "AllowShuffleQuestions", "ShuffleQ")
            for g in new_groups:
                gid = g["id"]
                ids = old_groups[gid]["passageIds"]
                docs = g.get("docs", [])
                if len(docs) != len(ids) or any(not isinstance(d, str) or not d.strip() for d in docs):
                    fail("Các đoạn đọc không được để trống hoặc thay đổi số lượng")
                cur.execute(f"UPDATE QuestionGroup SET [{group_col}]=? WHERE GroupId=? AND ExamId=?", int(bool(g.get("shuffle"))), gid, exam_id)
                for pid, doc in zip(ids, docs):
                    cur.execute("UPDATE Passage SET PassageText=? WHERE PassageId=? AND GroupId=?", doc, pid, gid)
        result = snapshot(cur, exam_id)
        conn.commit()
        return result
    except HTTPException:
        conn.rollback()
        raise
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
