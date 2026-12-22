
from contextlib import closing

from fastapi import APIRouter, HTTPException

from app.toeic_db import get_connection

router = APIRouter(
    prefix="/api/v1",
    tags=["Teacher"]
)


def fetch_rows(cursor, sql, *params):
    cursor.execute(sql, *params)

    columns = [
        col[0] for col in cursor.description
    ]

    return [
        dict(zip(columns, row))
        for row in cursor.fetchall()
    ]


@router.get("/exams/{exam_id}")
def get_exam_detail(exam_id: int):

    with closing(get_connection()) as conn:
        cursor = conn.cursor()

        exams = fetch_rows(cursor, """
            SELECT *
            FROM Exam
            WHERE ExamId = ?
        """, exam_id)

        if not exams:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy đề thi"
            )

        exam = exams[0]

        parts = fetch_rows(cursor, """
            SELECT *
            FROM ExamPart
            WHERE ExamId = ?
            ORDER BY Part
        """, exam_id)

        groups = fetch_rows(cursor, """
            SELECT *
            FROM QuestionGroup
            WHERE ExamId = ?
            ORDER BY Part, OrderNo
        """, exam_id)

        passages = fetch_rows(cursor, """
            SELECT p.*
            FROM Passage p
            JOIN QuestionGroup g
                ON p.GroupId = g.GroupId
            WHERE g.ExamId = ?
            ORDER BY p.GroupId, p.OrderNo
        """, exam_id)

        questions = fetch_rows(cursor, """
            SELECT *
            FROM Question
            WHERE ExamId = ?
            ORDER BY QuestionNo
        """, exam_id)

        answers = fetch_rows(cursor, """
            SELECT a.*
            FROM Answer a
            JOIN Question q
                ON a.QuestionId = q.QuestionId
            WHERE q.ExamId = ?
            ORDER BY a.QuestionId, a.OptionKey
        """, exam_id)

        answer_map = {}

        for answer in answers:
            question_id = answer["QuestionId"]

            if question_id not in answer_map:
                answer_map[question_id] = []

            answer_map[question_id].append(answer)

        for question in questions:
            question["Answers"] = answer_map.get(
                question["QuestionId"], []
            )

        return {
            "exam": exam,
            "parts": parts,
            "groups": groups,
            "passages": passages,
            "questions": questions,
            "total_questions": len(questions)
        }

from pydantic import BaseModel


class QuestionEdit(BaseModel):
    content: str | None
    hint: str
    correct_key: str
    answers: dict[str, str]


class PassageEdit(BaseModel):
    text: str


def require_draft(cursor, exam_id):
    cursor.execute("""
        SELECT Status
        FROM Exam WITH (UPDLOCK, HOLDLOCK)
        WHERE ExamId = ?
    """, exam_id)

    row = cursor.fetchone()

    if not row:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy đề thi"
        )

    if row[0] != 0:
        raise HTTPException(
            status_code=409,
            detail="Chỉ được chỉnh sửa đề thi bản nháp"
        )


@router.put("/questions/{question_id}")
def update_question(question_id: int, data: QuestionEdit):

    answers = data.answers

    if set(answers.keys()) != {"A", "B", "C", "D"}:
        raise HTTPException(
            status_code=422,
            detail="Cần đủ 4 phương án A, B, C, D"
        )

    if any(not value.strip() for value in answers.values()):
        raise HTTPException(
            status_code=422,
            detail="Phương án không được để trống"
        )

    if data.correct_key not in answers:
        raise HTTPException(
            status_code=422,
            detail="Đáp án đúng không hợp lệ"
        )

    if not data.hint.strip():
        raise HTTPException(
            status_code=422,
            detail="Gợi ý không được để trống"
        )

    with closing(get_connection()) as conn, conn:
        cursor = conn.cursor()

        cursor.execute("""
            SELECT ExamId, Part
            FROM Question
            WHERE QuestionId = ?
        """, question_id)

        row = cursor.fetchone()

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy câu hỏi"
            )

        exam_id, part = row

        require_draft(cursor, exam_id)

        if part != 6 and not (data.content or "").strip():
            raise HTTPException(
                status_code=422,
                detail="Nội dung câu hỏi không được để trống"
            )

        cursor.execute("""
            UPDATE Question
            SET Content = ?,
                Hint = ?,
                CorrectKey = ?
            WHERE QuestionId = ?
        """,
            data.content,
            data.hint,
            data.correct_key,
            question_id
        )

        for key, content in answers.items():
            cursor.execute("""
                UPDATE Answer
                SET Content = ?
                WHERE QuestionId = ?
                    AND OptionKey = ?
            """, content, question_id, key)

            if cursor.rowcount != 1:
                raise HTTPException(
                    status_code=409,
                    detail="Phương án trong database không hợp lệ"
                )

        return {
            "message": "Cập nhật câu hỏi thành công",
            "question_id": question_id
        }


@router.put("/passages/{passage_id}")
def update_passage(passage_id: int, data: PassageEdit):

    if not data.text.strip():
        raise HTTPException(
            status_code=422,
            detail="Đoạn đọc không được để trống"
        )

    with closing(get_connection()) as conn, conn:
        cursor = conn.cursor()

        cursor.execute("""
            SELECT g.ExamId
            FROM Passage p
            JOIN QuestionGroup g
                ON p.GroupId = g.GroupId
            WHERE p.PassageId = ?
        """, passage_id)

        row = cursor.fetchone()

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy đoạn đọc"
            )

        require_draft(cursor, row[0])

        cursor.execute("""
            UPDATE Passage
            SET PassageText = ?
            WHERE PassageId = ?
        """, data.text, passage_id)

        return {
            "message": "Cập nhật đoạn đọc thành công",
            "passage_id": passage_id
        }


@router.post("/exams/{exam_id}/publish")
def publish_exam(exam_id: int):

    with closing(get_connection()) as conn, conn:
        cursor = conn.cursor()

        require_draft(cursor, exam_id)

        cursor.execute("""
            SELECT QuestionNo, Part
            FROM Question
            WHERE ExamId = ?
            ORDER BY QuestionNo
        """, exam_id)

        actual = [
            (row[0], row[1])
            for row in cursor.fetchall()
        ]

        expected = [
            (n, 5 if n <= 130 else 6 if n <= 146 else 7)
            for n in range(101, 201)
        ]

        if actual != expected:
            raise HTTPException(
                status_code=422,
                detail="Sai số lượng hoặc thứ tự câu hỏi"
            )

        cursor.execute("""
            SELECT q.QuestionId
            FROM Question q
            LEFT JOIN Answer a
                ON q.QuestionId = a.QuestionId
            WHERE q.ExamId = ?
            GROUP BY q.QuestionId, q.CorrectKey
            HAVING COUNT(a.AnswerId) <> 4
                OR COUNT(DISTINCT a.OptionKey) <> 4
                OR SUM(
                    CASE WHEN a.OptionKey IN
                        ('A', 'B', 'C', 'D')
                        THEN 1 ELSE 0 END
                ) <> 4
                OR SUM(
                    CASE WHEN a.OptionKey = q.CorrectKey
                        THEN 1 ELSE 0 END
                ) <> 1
        """, exam_id)

        if cursor.fetchone():
            raise HTTPException(
                status_code=422,
                detail="Đề thi có câu hỏi thiếu hoặc sai đáp án"
            )

        cursor.execute("""
            UPDATE Exam
            SET Status = 1
            WHERE ExamId = ?
        """, exam_id)

        return {
            "message": "Xuất bản đề thi thành công",
            "exam_id": exam_id,
            "status": 1
        }

@router.get("/exams/{exam_id}/statistics")
def get_exam_statistics(exam_id: int):

    with closing(get_connection()) as conn:
        cursor = conn.cursor()

        exams = fetch_rows(cursor, """
            SELECT ExamId, Title, Status
            FROM Exam
            WHERE ExamId = ?
        """, exam_id)

        if not exams:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy đề thi"
            )

        cursor.execute("""
            SELECT
                COUNT(*) AS TotalAttempts,

                COALESCE(SUM(
                    CASE WHEN Status = 0
                        THEN 1 ELSE 0 END
                ), 0) AS ActiveAttempts,

                COALESCE(SUM(
                    CASE WHEN Status IN (1, 2)
                        THEN 1 ELSE 0 END
                ), 0) AS CompletedAttempts,

                AVG(
                    CASE WHEN Status IN (1, 2)
                        THEN CAST(CorrectCount AS FLOAT) / 10
                    END
                ) AS AverageScore

            FROM Attempt
            WHERE ExamId = ?
        """, exam_id)

        stats = cursor.fetchone()

        top_wrong = fetch_rows(cursor, """
            SELECT TOP 10
                q.QuestionId,
                q.QuestionNo,
                q.Part,
                q.Content,
                COUNT(*) AS WrongTimes
            FROM AttemptAnswer aa
            JOIN Question q
                ON aa.QuestionId = q.QuestionId
            JOIN Attempt a
                ON aa.AttemptId = a.AttemptId
            WHERE q.ExamId = ?
                AND a.ExamId = q.ExamId
                AND aa.IsCorrect = 0
                AND a.Status IN (1, 2)
            GROUP BY
                q.QuestionId,
                q.QuestionNo,
                q.Part,
                q.Content
            ORDER BY
                WrongTimes DESC,
                q.QuestionNo ASC
        """, exam_id)

        return {
            "exam_id": exam_id,
            "title": exams[0]["Title"],
            "total_attempts": stats[0],
            "active_attempts": stats[1],
            "completed_attempts": stats[2],
            "average_score": (
                round(stats[3], 2)
                if stats[3] is not None
                else None
            ),
            "top_wrong_questions": top_wrong
        }
