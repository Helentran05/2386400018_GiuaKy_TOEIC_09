
import random

from contextlib import closing
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.toeic_db import get_connection
from app.toeic_teacher import fetch_rows


router = APIRouter(
    prefix="/api/v1",
    tags=["Student"]
)


class StartAttempt(BaseModel):
    student_name: str = Field(
        min_length=1,
        max_length=100
    )


def shuffle_allowed(items, flag_name):
    result = list(items)

    positions = [
        i for i, item in enumerate(result)
        if item[flag_name]
    ]

    movable = [result[i] for i in positions]
    random.shuffle(movable)

    for i, item in zip(positions, movable):
        result[i] = item

    return result


@router.get("/student/exams")
def get_student_exams():

    with closing(get_connection()) as conn:
        cursor = conn.cursor()

        return fetch_rows(cursor, """
            SELECT
                e.ExamId,
                e.Title,
                e.DurationMinutes,
                COUNT(q.QuestionId) AS QuestionCount
            FROM Exam e
            LEFT JOIN Question q
                ON e.ExamId = q.ExamId
            WHERE e.Status = 1
            GROUP BY
                e.ExamId,
                e.Title,
                e.DurationMinutes
            ORDER BY e.ExamId DESC
        """)


@router.post("/exams/{exam_id}/start", status_code=201)
def start_exam(exam_id: int, data: StartAttempt):

    name = data.student_name.strip()

    if not name:
        raise HTTPException(
            status_code=422,
            detail="Họ tên không được để trống"
        )

    with closing(get_connection()) as conn, conn:
        cursor = conn.cursor()

        cursor.execute("""
            SELECT Title, DurationMinutes
            FROM Exam
            WHERE ExamId = ?
                AND Status = 1
        """, exam_id)

        exam = cursor.fetchone()

        if not exam:
            raise HTTPException(
                status_code=404,
                detail="Đề thi chưa được xuất bản"
            )

        title = exam[0]
        duration = exam[1]

        questions = fetch_rows(cursor, """
            SELECT *
            FROM Question
            WHERE ExamId = ?
            ORDER BY QuestionNo
        """, exam_id)

        groups = fetch_rows(cursor, """
            SELECT *
            FROM QuestionGroup
            WHERE ExamId = ?
            ORDER BY OrderNo
        """, exam_id)

        answers = fetch_rows(cursor, """
            SELECT a.AnswerId, a.QuestionId, a.OptionKey
            FROM Answer a
            JOIN Question q
                ON q.QuestionId = a.QuestionId
            WHERE q.ExamId = ?
            ORDER BY a.OptionKey
        """, exam_id)

        if len(questions) != 100:
            raise HTTPException(
                status_code=422,
                detail="Đề thi không đủ 100 câu hỏi"
            )

        ordered_questions = []

        part5 = [
            q for q in questions
            if q["Part"] == 5
        ]

        ordered_questions.extend(
            shuffle_allowed(
                part5,
                "AllowShuffleQuestion"
            )
        )

        for part in (6, 7):

            part_groups = [
                g for g in groups
                if g["Part"] == part
            ]

            part_groups = shuffle_allowed(
                part_groups,
                "AllowShuffleGroup"
            )

            for group in part_groups:

                group_questions = [
                    q for q in questions
                    if q["GroupId"] == group["GroupId"]
                ]

                ordered_questions.extend(
                    group_questions
                )

        if len(ordered_questions) != 100:
            raise HTTPException(
                status_code=422,
                detail="Cấu trúc nhóm câu hỏi không hợp lệ"
            )

        cursor.execute("""
            SET NOCOUNT ON;

            DECLARE @now DATETIME2 = SYSDATETIME();

            INSERT INTO Attempt (
                ExamId,
                StudentName,
                StartedAt,
                ExpiresAt,
                Status
            )
            OUTPUT
                INSERTED.AttemptId,
                INSERTED.StartedAt,
                INSERTED.ExpiresAt
            VALUES (
                ?, ?, @now,
                DATEADD(MINUTE, ?, @now),
                0
            )
        """, exam_id, name, duration)

        attempt = cursor.fetchone()

        attempt_id = int(attempt[0])
        started_at = attempt[1]
        expires_at = attempt[2]

        for order, q in enumerate(
            ordered_questions,
            start=1
        ):
            question_id = q["QuestionId"]

            answer_ids = [
                a["AnswerId"]
                for a in answers
                if a["QuestionId"] == question_id
            ]

            if len(answer_ids) != 4:
                raise HTTPException(
                    status_code=422,
                    detail="Câu hỏi không đủ 4 phương án"
                )

            if q["AllowShuffleAnswer"]:
                random.shuffle(answer_ids)

            answer_order = ",".join(
                str(a) for a in answer_ids
            )

            cursor.execute("""
                INSERT INTO AttemptAnswer (
                    AttemptId,
                    ExamId,
                    QuestionId,
                    DisplayOrder,
                    AnswerOrder
                )
                VALUES (?, ?, ?, ?, ?)
            """,
                attempt_id,
                exam_id,
                question_id,
                order,
                answer_order
            )

        return {
            "message": "Bắt đầu làm bài thành công",
            "attempt_id": attempt_id,
            "exam_id": exam_id,
            "title": title,
            "student_name": name,
            "started_at": started_at,
            "expires_at": expires_at,
            "duration_minutes": duration,
            "remaining_seconds": duration * 60,
            "total_questions": len(ordered_questions),
            "status": 0
        }

@router.get("/attempts/{attempt_id}/questions")
def get_attempt_questions(attempt_id: int):

    with closing(get_connection()) as conn:
        cursor = conn.cursor()

        attempts = fetch_rows(cursor, """
            SELECT
                a.*,
                e.Title,
                DATEDIFF(
                    SECOND,
                    SYSDATETIME(),
                    a.ExpiresAt
                ) AS RemainingSeconds
            FROM Attempt a
            JOIN Exam e
                ON e.ExamId = a.ExamId
            WHERE a.AttemptId = ?
        """, attempt_id)

        if not attempts:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy lượt làm bài"
            )

        attempt = attempts[0]

        remaining = max(
            0, attempt["RemainingSeconds"]
        )

        if attempt["Status"] != 0:
            raise HTTPException(
                status_code=409,
                detail="Bài thi đã kết thúc"
            )

        if remaining == 0:
            raise HTTPException(
                status_code=409,
                detail="Đã hết thời gian làm bài"
            )

        exam_id = attempt["ExamId"]

        questions = fetch_rows(cursor, """
            SELECT
                q.QuestionId,
                q.QuestionNo,
                q.Part,
                q.GroupId,
                q.Content,
                aa.DisplayOrder,
                aa.AnswerOrder,
                aa.SelectedAnswerId
            FROM AttemptAnswer aa
            JOIN Question q
                ON q.QuestionId = aa.QuestionId
            WHERE aa.AttemptId = ?
            ORDER BY aa.DisplayOrder
        """, attempt_id)

        answers = fetch_rows(cursor, """
            SELECT
                a.AnswerId,
                a.QuestionId,
                a.Content
            FROM Answer a
            JOIN Question q
                ON q.QuestionId = a.QuestionId
            WHERE q.ExamId = ?
        """, exam_id)

        answer_map = {
            a["AnswerId"]: a
            for a in answers
        }

        for q in questions:

            ordered_ids = [
                int(value)
                for value in q["AnswerOrder"].split(",")
            ]

            options = []

            for index, answer_id in enumerate(ordered_ids):

                answer = answer_map[answer_id]

                options.append({
                    "AnswerId": answer_id,
                    "OptionKey": chr(65 + index),
                    "Content": answer["Content"]
                })

            q["Answers"] = options

            q.pop("AnswerOrder", None)

        parts = fetch_rows(cursor, """
            SELECT Part, Directions
            FROM ExamPart
            WHERE ExamId = ?
            ORDER BY Part
        """, exam_id)

        groups = fetch_rows(cursor, """
            SELECT
                GroupId,
                Part,
                GroupCode,
                Instruction
            FROM QuestionGroup
            WHERE ExamId = ?
        """, exam_id)

        passages = fetch_rows(cursor, """
            SELECT p.*
            FROM Passage p
            JOIN QuestionGroup g
                ON p.GroupId = g.GroupId
            WHERE g.ExamId = ?
            ORDER BY p.GroupId, p.OrderNo
        """, exam_id)

        answered_count = sum(
            1 for q in questions
            if q["SelectedAnswerId"] is not None
        )

        return {
            "attempt_id": attempt_id,
            "exam_id": exam_id,
            "title": attempt["Title"],
            "remaining_seconds": remaining,
            "expires_at": attempt["ExpiresAt"],
            "total_questions": len(questions),
            "answered_count": answered_count,
            "unanswered_count": (
                len(questions) - answered_count
            ),
            "status": attempt["Status"],
            "parts": parts,
            "groups": groups,
            "passages": passages,
            "questions": questions
        }

class AnswerSelection(BaseModel):
    answer_id: int | None


@router.put(
    "/attempts/{attempt_id}/answers/{question_id}"
)
def save_answer(
    attempt_id: int,
    question_id: int,
    data: AnswerSelection
):

    with closing(get_connection()) as conn, conn:
        cursor = conn.cursor()

        cursor.execute("""
            SELECT
                Status,
                CASE
                    WHEN ExpiresAt <= SYSDATETIME()
                    THEN 1 ELSE 0
                END AS Expired
            FROM Attempt WITH (UPDLOCK, HOLDLOCK)
            WHERE AttemptId = ?
        """, attempt_id)

        attempt = cursor.fetchone()

        if not attempt:
            raise HTTPException(
                status_code=404,
                detail="Không tìm thấy lượt thi"
            )

        if attempt[0] != 0:
            raise HTTPException(
                status_code=409,
                detail="Bài thi đã được nộp"
            )

        if attempt[1] == 1:
            raise HTTPException(
                status_code=409,
                detail="Đã hết thời gian làm bài"
            )

        cursor.execute("""
            SELECT AnswerOrder
            FROM AttemptAnswer
            WHERE AttemptId = ?
                AND QuestionId = ?
        """, attempt_id, question_id)

        question = cursor.fetchone()

        if not question:
            raise HTTPException(
                status_code=404,
                detail="Câu hỏi không thuộc lượt thi"
            )

        allowed_ids = [
            int(value)
            for value in question[0].split(",")
        ]

        if (
            data.answer_id is not None
            and data.answer_id not in allowed_ids
        ):
            raise HTTPException(
                status_code=422,
                detail="Phương án không hợp lệ"
            )

        cursor.execute("""
            UPDATE aa
            SET SelectedAnswerId = ?,
                IsCorrect = NULL
            FROM AttemptAnswer aa
            JOIN Attempt a
                ON aa.AttemptId = a.AttemptId
            WHERE aa.AttemptId = ?
                AND aa.QuestionId = ?
                AND a.Status = 0
                AND a.ExpiresAt > SYSDATETIME()
        """,
            data.answer_id,
            attempt_id,
            question_id
        )

        if cursor.rowcount != 1:
            raise HTTPException(
                status_code=409,
                detail="Không thể lưu đáp án do bài thi đã hết hạn"
            )

        cursor.execute("""
            SELECT COUNT(*)
            FROM AttemptAnswer
            WHERE AttemptId = ?
                AND SelectedAnswerId IS NOT NULL
        """, attempt_id)

        answered_count = cursor.fetchone()[0]

        return {
            "message": (
                "Đã hủy lựa chọn"
                if data.answer_id is None
                else "Đã lưu đáp án"
            ),
            "attempt_id": attempt_id,
            "question_id": question_id,
            "selected_answer_id": data.answer_id,
            "answered_count": answered_count,
            "unanswered_count": 100 - answered_count
        }

def get_attempt_result_data(cursor, attempt_id):

    rows = fetch_rows(cursor, """
        SELECT
            a.AttemptId,
            a.ExamId,
            a.StudentName,
            a.StartedAt,
            a.SubmittedAt,
            a.Status,
            a.CorrectCount,
            a.WrongCount,
            a.SkippedCount,
            e.Title
        FROM Attempt a
        JOIN Exam e
            ON e.ExamId = a.ExamId
        WHERE a.AttemptId = ?
    """, attempt_id)

    if not rows:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy lượt thi"
        )

    row = rows[0]

    correct = row["CorrectCount"] or 0
    wrong = row["WrongCount"] or 0
    skipped = row["SkippedCount"] or 0

    return {
        "attempt_id": row["AttemptId"],
        "exam_id": row["ExamId"],
        "title": row["Title"],
        "student_name": row["StudentName"],
        "started_at": row["StartedAt"],
        "submitted_at": row["SubmittedAt"],
        "correct_count": correct,
        "wrong_count": wrong,
        "skipped_count": skipped,
        "total_questions": correct + wrong + skipped,
        "score": round(correct / 100 * 10, 2),
        "status": row["Status"]
    }


def finish_attempt(cursor, attempt_id, auto=False):

    cursor.execute("""
        SELECT
            Status,
            CASE
                WHEN ExpiresAt <= SYSDATETIME()
                THEN 1 ELSE 0
            END AS Expired
        FROM Attempt WITH (UPDLOCK, HOLDLOCK)
        WHERE AttemptId = ?
    """, attempt_id)

    attempt = cursor.fetchone()

    if not attempt:
        raise HTTPException(
            status_code=404,
            detail="Không tìm thấy lượt thi"
        )

    if attempt[0] != 0:
        return get_attempt_result_data(
            cursor, attempt_id
        )

    expired = bool(attempt[1])

    if auto and not expired:
        return None

    final_status = 2 if expired else 1

    cursor.execute("""
        UPDATE aa
        SET IsCorrect =
            CASE
                WHEN aa.SelectedAnswerId IS NULL
                    THEN NULL
                WHEN a.OptionKey = q.CorrectKey
                    THEN 1
                ELSE 0
            END
        FROM AttemptAnswer aa
        JOIN Question q
            ON aa.QuestionId = q.QuestionId
        LEFT JOIN Answer a
            ON aa.SelectedAnswerId = a.AnswerId
            AND aa.QuestionId = a.QuestionId
        WHERE aa.AttemptId = ?
    """, attempt_id)

    cursor.execute("""
        SELECT
            SUM(
                CASE WHEN IsCorrect = 1
                    THEN 1 ELSE 0 END
            ),
            SUM(
                CASE WHEN IsCorrect = 0
                    THEN 1 ELSE 0 END
            ),
            SUM(
                CASE WHEN SelectedAnswerId IS NULL
                    THEN 1 ELSE 0 END
            )
        FROM AttemptAnswer
        WHERE AttemptId = ?
    """, attempt_id)

    counts = cursor.fetchone()

    correct = counts[0] or 0
    wrong = counts[1] or 0
    skipped = counts[2] or 0

    if correct + wrong + skipped != 100:
        raise HTTPException(
            status_code=409,
            detail="Dữ liệu bài làm không đủ 100 câu"
        )

    cursor.execute("""
        UPDATE Attempt
        SET
            CorrectCount = ?,
            WrongCount = ?,
            SkippedCount = ?,
            Status = ?,
            SubmittedAt =
                CASE
                    WHEN ? = 2 THEN ExpiresAt
                    ELSE SYSDATETIME()
                END
        WHERE AttemptId = ?
    """,
        correct,
        wrong,
        skipped,
        final_status,
        final_status,
        attempt_id
    )

    return get_attempt_result_data(
        cursor, attempt_id
    )


@router.post("/attempts/{attempt_id}/submit")
def submit_attempt(attempt_id: int):

    with closing(get_connection()) as conn, conn:
        cursor = conn.cursor()

        result = finish_attempt(
            cursor, attempt_id
        )

        return {
            "message": "Nộp bài thành công",
            **result
        }


@router.get("/attempts/{attempt_id}/result")
def get_attempt_result(attempt_id: int):

    with closing(get_connection()) as conn, conn:
        cursor = conn.cursor()

        result = finish_attempt(
            cursor,
            attempt_id,
            auto=True
        )

        if result is None:
            raise HTTPException(
                status_code=409,
                detail="Bài thi chưa được nộp"
            )

        return result

def expire_attempts_once():

    with closing(get_connection()) as conn:
        cursor = conn.cursor()

        cursor.execute("""
            SELECT AttemptId
            FROM Attempt
            WHERE Status = 0
                AND ExpiresAt <= SYSDATETIME()
        """)

        attempt_ids = [
            row[0] for row in cursor.fetchall()
        ]

    for attempt_id in attempt_ids:

        with closing(get_connection()) as conn, conn:
            cursor = conn.cursor()

            finish_attempt(
                cursor,
                attempt_id,
                auto=True
            )


@router.get("/attempts/{attempt_id}/review")
def review_attempt(attempt_id: int):
    """Review the original displayed order, only after completion."""
    with closing(get_connection()) as conn, conn:
        cursor = conn.cursor()
        result = finish_attempt(cursor, attempt_id, auto=True)
        if result is None:
            raise HTTPException(status_code=409, detail="Bài thi chưa được nộp")
        questions = fetch_rows(cursor, """
            SELECT q.QuestionId, q.QuestionNo, q.Part, q.GroupId,
                   q.Content, q.Hint, q.CorrectKey,
                   aa.DisplayOrder, aa.AnswerOrder, aa.SelectedAnswerId,
                   aa.IsCorrect
            FROM AttemptAnswer aa
            JOIN Question q ON q.QuestionId = aa.QuestionId
            WHERE aa.AttemptId = ?
            ORDER BY aa.DisplayOrder
        """, attempt_id)
        answers = fetch_rows(cursor, """
            SELECT a.AnswerId, a.QuestionId, a.OptionKey, a.Content
            FROM Answer a
            JOIN AttemptAnswer aa ON aa.QuestionId = a.QuestionId
            WHERE aa.AttemptId = ?
        """, attempt_id)
        answer_map = {a["AnswerId"]: a for a in answers}
        for q in questions:
            order = [int(x) for x in q.pop("AnswerOrder").split(",")]
            correct_key = q.pop("CorrectKey")
            options = []
            correct_id = None
            for i, answer_id in enumerate(order):
                answer = answer_map.get(answer_id)
                if answer is None:
                    raise HTTPException(status_code=409, detail="Nội dung đề thi đã thay đổi")
                if answer["OptionKey"] == correct_key:
                    correct_id = answer_id
                options.append({
                    "AnswerId": answer_id,
                    "OptionKey": chr(65 + i),
                    "Content": answer["Content"],
                })
            q["Answers"] = options
            q["CorrectAnswerId"] = correct_id
        passages = fetch_rows(cursor, """
            SELECT p.* FROM Passage p
            JOIN QuestionGroup g ON g.GroupId = p.GroupId
            WHERE g.ExamId = ?
            ORDER BY p.GroupId, p.OrderNo
        """, result["exam_id"])
        return {"attempt_id": attempt_id, "questions": questions, "passages": passages}
