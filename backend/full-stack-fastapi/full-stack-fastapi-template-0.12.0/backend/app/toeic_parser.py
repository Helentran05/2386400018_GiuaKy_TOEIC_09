
import re
from io import BytesIO
from docx import Document

PREFIX = "2386400018"


def parse_exam(raw):
    doc = Document(BytesIO(raw))

    if doc.tables or doc.element.xpath(
        ".//w:drawing | .//w:pict"
    ):
        raise ValueError(
            "File hiện tại phải là văn bản đã gắn Tags, "
            "chưa hỗ trợ bảng hoặc hình ảnh."
        )

    data = []

    for p in doc.paragraphs:
        s = p.text.strip()

        if not s:
            continue

        m = re.match(
            r"^\[(\d+)_([A-Z_/]+)\](.*)$",
            s,
            re.S
        )

        if m:
            if m[1] != PREFIX:
                raise ValueError("Sai MSSV trong Tag")

            data.append((m[2], m[3].strip()))
        else:
            data.append(("TEXT", s))

    i = 0

    def peek():
        return data[i][0] if i < len(data) else "END"

    def take(expected):
        nonlocal i

        if peek() != expected:
            raise ValueError(
                f"Vị trí {i + 1}: cần {expected}, "
                f"gặp {peek()}"
            )

        value = data[i][1]
        i += 1

        return value

    def body():
        lines = []

        while peek() == "TEXT":
            lines.append(take("TEXT"))

        return "\n".join(lines)

    def flag(tag):
        v = take(tag)

        if v not in ("0", "1"):
            raise ValueError(
                f"{tag} phải là 0 hoặc 1"
            )

        return int(v)

    def pair(tag):
        v = take(tag)
        a, sep, b = v.partition("|")

        if not sep or not a.strip() or not b.strip():
            raise ValueError(f"{tag} thiếu dữ liệu")

        return a.strip(), b.strip()

    def question(part, grouped):
        n = int(take("Q"))
        content = body()

        if part != 6 and not content:
            raise ValueError(
                f"Câu {n} thiếu nội dung"
            )

        answers = {}

        for _ in range(4):
            k, v = pair("A")

            if (
                k not in "ABCD"
                or len(k) != 1
                or k in answers
            ):
                raise ValueError(
                    f"Câu {n} sai hoặc trùng phương án"
                )

            answers[k] = v

        key = take("KEY")

        if key not in answers:
            raise ValueError(f"Câu {n} sai KEY")

        hint = take("HINT")

        if not hint:
            raise ValueError(f"Câu {n} thiếu HINT")

        shuffle_q = (
            0 if grouped else flag("SHUFFLE_Q")
        )
        shuffle_a = flag("SHUFFLE_A")

        take("/Q")

        return {
            "number": n,
            "content": content or None,
            "answers": answers,
            "key": key,
            "hint": hint,
            "shuffle_q": shuffle_q,
            "shuffle_a": shuffle_a
        }

    title, minutes = pair("EXAM")

    if int(minutes) != 75 or len(title) > 200:
        raise ValueError(
            "Tên đề hoặc thời lượng không hợp lệ"
        )

    parts = []

    for part, start, end in [
        (5, 101, 130),
        (6, 131, 146),
        (7, 147, 200)
    ]:
        if int(take("PART")) != part:
            raise ValueError("Sai thứ tự Part")

        directions = take("DIRECTIONS")

        if not directions:
            raise ValueError("Thiếu hướng dẫn Part")

        questions = []
        groups = []

        if part == 5:
            while peek() == "Q":
                questions.append(
                    question(part, False)
                )

        else:
            while peek() == "GROUP":
                code, instruction = pair("GROUP")
                shuffle = flag("SHUFFLE_Q")

                passages = []

                while peek() == "PASSAGE":
                    take("PASSAGE")

                    passage = body()

                    take("/PASSAGE")

                    if not passage:
                        raise ValueError(
                            "Đoạn đọc rỗng"
                        )

                    passages.append(passage)

                qs = []

                while peek() == "Q":
                    qs.append(question(part, True))

                take("/GROUP")

                if not passages or not qs:
                    raise ValueError(
                        "Nhóm thiếu đoạn đọc hoặc câu hỏi"
                    )

                a, sep, b = code.partition("-")

                if not sep:
                    raise ValueError(
                        f"Sai mã nhóm {code}"
                    )

                first = int(a)
                last = int(b)

                if not 101 <= first <= last <= 200:
                    raise ValueError(
                        f"Sai phạm vi câu hỏi nhóm {code}"
                    )

                if [q["number"] for q in qs] != list(
                    range(first, last + 1)
                ):
                    raise ValueError(
                        f"Sai số câu nhóm {code}"
                    )

                groups.append({
                    "code": code,
                    "instruction": instruction,
                    "shuffle": shuffle,
                    "passages": passages,
                    "questions": qs
                })

        all_q = questions + [
            q
            for g in groups
            for q in g["questions"]
        ]

        if [q["number"] for q in all_q] != list(
            range(start, end + 1)
        ):
            raise ValueError(
                f"Part {part} thiếu, trùng hoặc sai thứ tự câu"
            )

        parts.append({
            "part": part,
            "directions": directions,
            "questions": questions,
            "groups": groups
        })

    if peek() != "END":
        raise ValueError(
            "Còn dữ liệu ngoài cấu trúc đề"
        )

    return {
        "title": title,
        "minutes": int(minutes),
        "parts": parts
    }