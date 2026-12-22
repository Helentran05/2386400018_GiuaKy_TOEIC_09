
from contextlib import closing

import pyodbc
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.toeic_db import get_connection

app = FastAPI(
    title="TOEIC Exam Manager",
    description="API quản lý đề thi TOEIC Reading",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "TOEIC Exam Manager API",
        "student_id": "2386400018"
    }


@app.get("/health")
def health():
    try:
        with closing(get_connection()) as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT DB_NAME()")
            database = cursor.fetchone()[0]

        return {
            "status": "success",
            "database": database
        }

    except pyodbc.Error:
        raise HTTPException(
            status_code=503,
            detail="Không thể kết nối SQL Server"
        )


@app.get("/api/v1/exams")
def get_exams():
    try:
        with closing(get_connection()) as conn:
            cursor = conn.cursor()

            cursor.execute("""
                SELECT
                    e.ExamId,
                    e.Title,
                    e.DurationMinutes,
                    e.Status,
                    e.CreatedAt,
                    (
                        SELECT COUNT(*)
                        FROM Question q
                        WHERE q.ExamId = e.ExamId
                    ) AS QuestionCount
                FROM Exam e
                ORDER BY e.ExamId DESC
            """)

            columns = [
                column[0]
                for column in cursor.description
            ]

            return [
                dict(zip(columns, row))
                for row in cursor.fetchall()
            ]

    except pyodbc.Error:
        raise HTTPException(
            status_code=500,
            detail="Không thể lấy danh sách đề thi"
        )

from fastapi import UploadFile, File
from app.toeic_parser import parse_exam
from app.toeic_import import save_exam


@app.post("/api/v1/exams/import", status_code=201)
def import_exam(file: UploadFile = File(...)):

    if not (file.filename or "").lower().endswith(".docx"):
        raise HTTPException(
            status_code=400,
            detail="Chỉ hỗ trợ file Word .docx"
        )

    max_size = 10 * 1024 * 1024
    raw = file.file.read(max_size + 1)

    if len(raw) > max_size:
        raise HTTPException(
            status_code=400,
            detail="File không được vượt quá 10 MB"
        )

    try:
        exam = parse_exam(raw)

    except ValueError as e:
        raise HTTPException(
            status_code=422,
            detail=str(e)
        )

    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Không đọc được file Word"
        )

    try:
        return save_exam(exam)

    except ValueError as e:
        raise HTTPException(
            status_code=422,
            detail=str(e)
        )

    except pyodbc.Error as e:
        print("Loi import SQL Server:", e)

        raise HTTPException(
            status_code=500,
            detail="Lưu đề thi thất bại. Dữ liệu đã được rollback."
        )
from app.toeic_teacher import router as teacher_router

app.include_router(teacher_router)
from app.toeic_student import router as student_router

app.include_router(student_router)

import asyncio
import logging

from contextlib import suppress
from app.toeic_student import expire_attempts_once


async def exam_expiry_loop():

    while True:

        try:
            await asyncio.to_thread(
                expire_attempts_once
            )

        except Exception:
            logging.exception(
                "Lỗi kiểm tra bài thi hết hạn"
            )

        await asyncio.sleep(3)


@app.on_event("startup")
async def start_expiry_worker():

    app.state.expiry_task = asyncio.create_task(
        exam_expiry_loop()
    )


@app.on_event("shutdown")
async def stop_expiry_worker():

    task = getattr(
        app.state,
        "expiry_task",
        None
    )

    if task:
        task.cancel()

        with suppress(asyncio.CancelledError):
            await task
from app.toeic_figma import router as figma_router
app.include_router(figma_router)

