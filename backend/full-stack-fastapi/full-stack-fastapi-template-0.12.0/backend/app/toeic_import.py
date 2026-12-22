
from contextlib import closing
from app.toeic_db import get_connection


def save_exam(exam):
    with closing(get_connection()) as conn:
        conn.autocommit = False
        cursor = conn.cursor()

        try:
            cursor.execute("""
                INSERT INTO Exam
                    (Title, DurationMinutes, Status)
                OUTPUT INSERTED.ExamId
                VALUES (?, ?, 0)
            """, exam["title"], exam["minutes"])

            exam_id = int(cursor.fetchone()[0])

            question_count = 0
            answer_count = 0
            group_count = 0
            passage_count = 0

            def save_question(q, part, group_id):
                nonlocal question_count, answer_count

                cursor.execute("""
                    INSERT INTO Question (
                        ExamId,
                        GroupId,
                        Part,
                        QuestionNo,
                        Content,
                        Hint,
                        CorrectKey,
                        AllowShuffleAnswer,
                        AllowShuffleQuestion
                    )
                    OUTPUT INSERTED.QuestionId
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                    exam_id,
                    group_id,
                    part,
                    q["number"],
                    q["content"],
                    q["hint"],
                    q["key"],
                    q["shuffle_a"],
                    q["shuffle_q"]
                )

                question_id = int(cursor.fetchone()[0])
                question_count += 1

                for key, content in q["answers"].items():
                    cursor.execute("""
                        INSERT INTO Answer (
                            QuestionId,
                            OptionKey,
                            Content
                        )
                        VALUES (?, ?, ?)
                    """, question_id, key, content)

                    answer_count += 1

            for part_data in exam["parts"]:
                part = part_data["part"]

                cursor.execute("""
                    INSERT INTO ExamPart (
                        ExamId, Part, Directions
                    )
                    VALUES (?, ?, ?)
                """,
                    exam_id,
                    part,
                    part_data["directions"]
                )

                for q in part_data["questions"]:
                    save_question(q, part, None)

                for group in part_data["groups"]:
                    group_count += 1

                    cursor.execute("""
                        INSERT INTO QuestionGroup (
                            ExamId,
                            Part,
                            GroupCode,
                            Instruction,
                            OrderNo,
                            AllowShuffleGroup
                        )
                        OUTPUT INSERTED.GroupId
                        VALUES (?, ?, ?, ?, ?, ?)
                    """,
                        exam_id,
                        part,
                        group["code"],
                        group["instruction"],
                        group_count,
                        group["shuffle"]
                    )

                    group_id = int(cursor.fetchone()[0])

                    for order, passage in enumerate(
                        group["passages"], start=1
                    ):
                        cursor.execute("""
                            INSERT INTO Passage (
                                GroupId,
                                PassageText,
                                OrderNo
                            )
                            VALUES (?, ?, ?)
                        """, group_id, passage, order)

                        passage_count += 1

                    for q in group["questions"]:
                        save_question(q, part, group_id)

            if question_count != 100 or answer_count != 400:
                raise ValueError(
                    "Không đủ 100 câu hỏi và 400 phương án"
                )

            conn.commit()

            return {
                "message": "Import đề thi thành công",
                "exam_id": exam_id,
                "title": exam["title"],
                "duration_minutes": exam["minutes"],
                "part_count": len(exam["parts"]),
                "question_count": question_count,
                "answer_count": answer_count,
                "group_count": group_count,
                "passage_count": passage_count,
                "status": "Bản nháp"
            }

        except Exception:
            conn.rollback()
            raise
