# TOEIC Exam Manager – Hệ thống quản lý và thi TOEIC Reading

## 1. Thông tin đề tài

| Thông tin | Nội dung |
| --- | --- |
| Sinh viên | Trần Thị Thúy Hiền |
| Mã sinh viên | 2386400018 |
| Môn học | Lập trình trên thiết bị di động |
| Đề tài | Xây dựng hệ thống quản lý đề thi và thi TOEIC Reading |
| Source code | [GitHub](https://github.com/Helentran05/2386400018_GiuaKy_TOEIC_09) |
Hệ thống hỗ trợ giảng viên tạo và quản lý đề thi TOEIC Reading từ file Word được định dạng theo thẻ (tag), đồng thời cung cấp ứng dụng di động để sinh viên làm bài, nộp bài và xem kết quả. Đề thi mẫu ETS Test 09 – Reading gồm 100 câu hỏi (Part 5: 30, Part 6: 16, Part 7: 54), thời gian làm bài 75 phút.

### Chức năng giảng viên

- Import file Word (.docx), kiểm tra dữ liệu hợp lệ trước khi lưu.
- Xem trước, cập nhật câu hỏi, đáp án, gợi ý và đoạn văn của đề thi bản nháp.
- Xuất bản đề thi để sinh viên có thể làm bài.
- Thống kê lượt thi đã kết thúc, số câu đúng/sai/bỏ qua trung bình, phân bố kết quả và các câu hỏi có nhiều lượt trả lời sai nhất.

### Chức năng sinh viên

- Xem, tìm kiếm và lựa chọn đề thi đã xuất bản; nhập họ tên trước khi thi.
- Làm bài có đồng hồ đếm ngược; xáo trộn câu hỏi, nhóm câu hỏi và phương án trả lời theo cấu hình đề.
- Chọn, đổi hoặc hủy đáp án; điều hướng câu hỏi; xem đoạn văn Part 6 và Part 7.
- Nộp bài, xem số câu đúng/sai/bỏ qua và điểm trên thang 10; xem lại đáp án và gợi ý.
- Hệ thống được thiết kế tự kết thúc bài thi khi hết giờ. Trường hợp hết giờ cần được kiểm thử lại khi cài đặt trên máy mới.

## 2. Công nghệ và kiến trúc

| Thành phần | Công nghệ |
| --- | --- |
| Website giảng viên | React, TypeScript, Vite, Tailwind CSS; dựa trên Full Stack FastAPI Template 0.12.0 |
| Backend API | Python, FastAPI, Uvicorn, pyodbc |
| Ứng dụng sinh viên | Flutter, Dart |
| Cơ sở dữ liệu | Microsoft SQL Server |
| Thiết kế | Figma (website), Google Stitch (mobile) |
| Máy ảo Android | Genymotion Desktop; môi trường đã dùng VirtualBox, Android 13 (API 33) |

```mermaid
flowchart LR
    A[Website giảng viên - React] -->|HTTP / REST API| C[FastAPI]
    B[Ứng dụng sinh viên - Flutter] -->|HTTP / REST API| C
    C -->|pyodbc / ODBC Driver 18| D[(SQL Server)]
```

Website và ứng dụng Flutter sử dụng chung Backend và cơ sở dữ liệu; ứng dụng Flutter không truy cập SQL Server trực tiếp.

## 3. Cấu trúc dự án

```text
2386400018_GiuaKy/
├── backend/
│   └── full-stack-fastapi/
│       └── full-stack-fastapi-template-0.12.0/
│           ├── backend/
│           │   ├── app/
│           │   │   ├── toeic_main.py
│           │   │   ├── toeic_db.py
│           │   │   ├── toeic_parser.py
│           │   │   ├── toeic_teacher.py
│           │   │   ├── toeic_figma.py
│           │   │   └── toeic_student.py
│           │   └── pyproject.toml
│           ├── frontend/
│           │   ├── src/
│           │   │   ├── routes/toeic.tsx
│           │   │   └── toeic/
│           │   └── package.json
│           └── ...
├── frontend/
│   ├── android/
│   ├── assets/fonts/
│   ├── lib/main.dart
│   ├── test/
│   ├── pubspec.yaml
│   └── pubspec.lock
└── README.md
```

**Lưu ý:** Có hai thư mục tên `frontend`. Thư mục nằm trong Full Stack FastAPI Template là mã nguồn website React của giảng viên. Thư mục `frontend` ở cấp ngoài cùng là dự án Flutter dành cho sinh viên.

File `database.sql` và file Word TOEIC đã gắn tag được gửi kèm bài nộp, không lưu công khai trên GitHub. Cần có các file này để khôi phục dữ liệu hoặc import đề thi. Nếu có nhu cầu cài trực tiếp lên Genymotion, sử dụng file `app-release.apk` nộp kèm hoặc build lại từ nguồn.

## 4. Yêu cầu môi trường

Hướng dẫn dưới đây dành cho Windows, sử dụng PowerShell. Cài đặt các công cụ sau trước khi thực hiện:

| Công cụ | Mục đích | Nguồn cài đặt |
| --- | --- | --- |
| Git | Tải mã nguồn | https://git-scm.com/downloads |
| SQL Server (Developer hoặc Express) | Lưu dữ liệu; môi trường sinh viên dùng SQL Server 2022 instance S1 | https://www.microsoft.com/en-us/sql-server/sql-server-downloads |
| SQL Server Management Studio (SSMS) | Khôi phục và quản lý CSDL | https://learn.microsoft.com/en-us/ssms/install/install |
| Microsoft ODBC Driver 18 for SQL Server | Kết nối Python với SQL Server | https://learn.microsoft.com/en-us/sql/connect/odbc/download-odbc-driver-for-sql-server |
| uv | Quản lý môi trường Python và dependencies | https://docs.astral.sh/uv/getting-started/installation/ |
| Python | Sử dụng phiên bản phù hợp với `requires-python` trong `pyproject.toml`; template gốc khai báo Python >= 3.14 | https://www.python.org/downloads/ |
| Bun | Quản lý dependencies và chạy React/Vite | https://bun.sh/docs/installation |
| Flutter SDK | Biên dịch ứng dụng Android; môi trường sinh viên dùng Flutter 3.50.1 | https://docs.flutter.dev/install |
| Android Studio/Android SDK | SDK, build tools, platform-tools, ADB và công cụ build Android | https://developer.android.com/studio |
| Genymotion Desktop | Chạy ứng dụng trên máy ảo Android | https://www.genymotion.com/download/ |

Môi trường Flutter đã sử dụng Android SDK API 36 và NDK 28.2.13676358. Nếu Gradle yêu cầu phiên bản khác, cài đúng phiên bản khai báo trong project. Kiểm tra các công cụ:

```powershell
git --version
uv --version
bun --version
flutter --version
flutter doctor -v
flutter doctor --android-licenses
```

Chỉ cần hoàn tất phần Android toolchain để chạy ứng dụng Android; không cần cài Visual Studio C++ nếu không build ứng dụng Windows. Bật hỗ trợ ảo hóa phần cứng theo cấu hình máy và hướng dẫn Genymotion.

## 5. Tải source code

Mở PowerShell tại thư mục muốn đặt dự án:

```powershell
git clone https://github.com/Helentran05/2386400018_GiuaKy_TOEIC_09.git 2386400018_GiuaKy
cd 2386400018_GiuaKy
```

Trong ví dụ bên dưới, project được đặt tại `D:\2386400018_GiuaKy`. Có thể thay đổi đường dẫn theo vị trí thực tế. Các lệnh `cd` ở từng bước sử dụng đường dẫn đầy đủ để tránh nhầm thư mục.

Nếu repository ở chế độ Private, đăng nhập GitHub bằng tài khoản đã được cấp quyền hoặc tải source bằng Code → Download ZIP rồi giải nén thành thư mục `2386400018_GiuaKy`.

## 6. Thiết lập cơ sở dữ liệu SQL Server

### 6.1. Khôi phục dữ liệu

1. Khởi động SQL Server Management Studio (SSMS).
2. Kết nối instance SQL Server trên máy giảng viên bằng Windows Authentication.
3. Mở file `database.sql` được gửi kèm: File → Open → File.
4. Kiểm tra các lệnh CREATE DATABASE, USE, FILENAME, đường dẫn .mdf/.ldf và phiên bản tương thích trước khi chạy. Nếu script chứa đường dẫn ổ đĩa của máy sinh viên, sửa đường dẫn tới thư mục dữ liệu SQL Server hợp lệ trên máy đích.
5. Nếu script tự tạo database, chạy trên kết nối master khi chưa tồn tại database cùng tên. Nếu script chỉ tạo bảng và chèn dữ liệu, tạo database `TOEIC_2386400018` trước và chọn database này để chạy script.
6. Nhấn Execute (F5) và Refresh Databases. Không chạy lại script có dữ liệu trên database đã khôi phục nếu chưa có phương án tránh trùng khóa. Không xóa database đang sử dụng.
7. Tài khoản Windows chạy Backend phải có quyền đọc/ghi dữ liệu trong database này.

Kiểm tra các bảng bằng New Query:

```sql
USE [TOEIC_2386400018];

SELECT TABLE_NAME
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = 'dbo' AND TABLE_TYPE = 'BASE TABLE'
ORDER BY TABLE_NAME;

SELECT ExamId, Title, DurationMinutes, Status
FROM dbo.Exam;

SELECT ExamId, COUNT(*) AS QuestionCount
FROM dbo.Question
GROUP BY ExamId;
```

Database gồm 8 bảng nghiệp vụ:

| Bảng | Chức năng |
| --- | --- |
| Exam | Thông tin đề thi, trạng thái và thời gian |
| ExamPart | Các phần thi Part 5, 6, 7 |
| QuestionGroup | Nhóm câu hỏi, hướng dẫn và cấu hình xáo trộn nhóm |
| Passage | Nội dung đoạn văn thuộc nhóm |
| Question | Câu hỏi, đáp án đúng, gợi ý và cấu hình xáo trộn |
| Answer | Các lựa chọn A, B, C, D |
| Attempt | Lượt làm bài, thời gian, trạng thái và kết quả |
| AttemptAnswer | Lựa chọn của sinh viên, kết quả và thứ tự hiển thị |

Nếu không có dữ liệu đề thi, sử dụng file Word đã gắn tag được nộp kèm để import và xuất bản một đề mới sau khi Backend và website hoạt động.

### 6.2. Cấu hình kết nối database

Mở file:

```text
backend/full-stack-fastapi/full-stack-fastapi-template-0.12.0/backend/app/toeic_db.py
```

Mã nguồn hiện dùng Windows Authentication và ODBC Driver 18. Cấu hình mẫu:

```python
import pyodbc

CONNECTION_STRING = (
    r"DRIVER={ODBC Driver 18 for SQL Server};"
    r"SERVER=localhost\S1;"
    r"DATABASE=TOEIC_2386400018;"
    r"Trusted_Connection=yes;"
    r"Encrypt=yes;"
    r"TrustServerCertificate=yes;"
)

def get_connection():
    return pyodbc.connect(CONNECTION_STRING, timeout=5)
```

Thay dòng SERVER bằng tên instance thật trên máy đích, ví dụ:

| Instance SQL Server | Giá trị SERVER |
| --- | --- |
| Instance S1 | `localhost\S1` |
| SQL Server Express | `localhost\SQLEXPRESS` |
| Default instance | `localhost` |

Tên database phải khớp với database đã khôi phục. Có thể kiểm tra tên server SQL trong SSMS bằng `SELECT @@SERVERNAME;`. Kiểm tra Driver 18 bằng PowerShell: `Get-OdbcDriver | Where-Object Name -Like "*SQL Server*"`.

Không cần tài khoản sa hoặc mật khẩu ghi trực tiếp trong mã nguồn khi dùng Windows Authentication. Cấu hình TrustServerCertificate hiện tại dành cho môi trường demo nội bộ, không phải cấu hình triển khai production.

## 7. Cài đặt và khởi chạy Backend FastAPI

Mở **Terminal 1**:

```powershell
cd "D:\2386400018_GiuaKy\backend\full-stack-fastapi\full-stack-fastapi-template-0.12.0\backend"

uv sync
```

Kiểm tra thư viện kết nối:

```powershell
uv run python -c "import pyodbc; print(pyodbc.drivers())"
```

Nếu thiếu pyodbc, bổ sung dependency vào môi trường dự án:

```powershell
uv add pyodbc
```

Nếu module import Word báo thiếu `docx`, cài dependency `uv add python-docx`. Thực hiện khi có lỗi thiếu module tương ứng.

Kiểm tra kết nối SQL Server trước khi chạy API:

```powershell
uv run python -c "from app.toeic_db import get_connection; c=get_connection(); print(c.cursor().execute('SELECT DB_NAME()').fetchone()); c.close()"
```

Kết quả cần hiển thị `TOEIC_2386400018`.

Khởi chạy:

```powershell
uv run uvicorn app.toeic_main:app --reload --host 127.0.0.1 --port 8000
```

**Quan trọng:** Chạy `app.toeic_main:app`, không chạy `app.main:app` của template mặc định. Phần TOEIC sử dụng SQL Server; không cần khởi chạy PostgreSQL, Docker Compose hoặc các migration PostgreSQL của template để kiểm thử luồng TOEIC độc lập. Các file .env riêng của máy sinh viên không được đưa lên GitHub. Nếu một module phụ thuộc cấu hình template, tạo cấu hình local thích hợp từ thông báo lỗi; không chép mật khẩu thật vào repository.

Kiểm tra bằng trình duyệt:

- Swagger API: http://127.0.0.1:8000/docs
- API danh sách đề thi: http://127.0.0.1:8000/api/v1/student/exams
- API quản lý đề thi: http://127.0.0.1:8000/api/v1/figma/exams

Hoặc dùng Terminal khác:

```powershell
Invoke-RestMethod "http://127.0.0.1:8000/api/v1/student/exams"
```

Kết quả là danh sách các đề thi đã xuất bản, hoặc danh sách rỗng nếu chưa có đề thi. Giữ Terminal 1 chạy trong suốt quá trình sử dụng hệ thống.

## 8. Cài đặt và chạy website giảng viên (React)

Mở **Terminal 2**:

```powershell
cd "D:\2386400018_GiuaKy\backend\full-stack-fastapi\full-stack-fastapi-template-0.12.0\frontend"

bun install
```

Tạo file `.env.local` trong thư mục React (không đưa file .env lên GitHub) để chỉ định API nếu cần:

```dotenv
VITE_TOEIC_API_URL=http://127.0.0.1:8000
VITE_API_URL=http://127.0.0.1:8000
```

VITE_TOEIC_API_URL sử dụng địa chỉ gốc của Backend, không thêm /api/v1 vì mã giao diện TOEIC tự thêm đường dẫn API.

Chạy website:

```powershell
bun run dev
```

Truy cập trực tiếp trang TOEIC:

**http://localhost:5173/toeic**

Nếu Vite sử dụng cổng khác, dùng đúng cổng hiển thị trên Terminal, đồng thời bổ sung origin tương ứng trong cấu hình CORSMiddleware của FastAPI (nếu chưa được phép). Origin mặc định là `http://localhost:5173` và/hoặc `http://127.0.0.1:5173`.

Không truy cập trang đăng nhập mặc định của Full Stack FastAPI Template để thay cho trang TOEIC. Giữ Terminal 2 chạy khi cần sử dụng website giảng viên.

### Kiểm thử website

1. Chọn Import đề thi, tải file Word TOEIC đã gắn tag đi kèm bài nộp.
2. Kiểm tra file hợp lệ và 100 câu hỏi, đủ Part 5/6/7; lưu đề thi.
3. Vào Quản lý đề thi, mở đề bản nháp, xem trước và thử chỉnh sửa.
4. Xuất bản đề thi trước khi sinh viên bắt đầu.
5. Quay lại trang Thống kê kết quả sau khi có lượt làm bài kết thúc.

Import lại cùng một file có thể tạo thêm một đề thi; tránh import lặp nếu chỉ muốn xem dữ liệu đã khôi phục.

## 9. Cài đặt và chạy ứng dụng Flutter (sinh viên)

Mở **Terminal 3**. Đây là thư mục Flutter nằm ở cấp ngoài cùng, khác với frontend React ở bước 8.

```powershell
cd "D:\2386400018_GiuaKy\frontend"

flutter pub get
flutter analyze lib/main.dart
```

### 9.1. Khởi động Genymotion

1. Mở Genymotion Desktop, chọn hoặc tạo thiết bị Android phù hợp (môi trường đã kiểm thử sử dụng Android 13/API 33, x86_64 trên Windows).
2. Cấu hình Genymotion sử dụng Android SDK/ADB đã cài trên máy nếu cần.
3. Start máy ảo, chờ Android khởi động hoàn tất.
4. Kiểm tra thiết bị:

```powershell
flutter devices
```

Nếu ADB không nằm trong PATH:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" devices -l
```

Dùng đúng ID được hiển thị, không dùng địa chỉ IP máy ảo của sinh viên một cách cố định.

### 9.2. Địa chỉ Backend trên Android

Trong môi trường này, ứng dụng đọc cấu hình API_BASE từ `--dart-define`.

| Thiết bị | API_BASE |
| --- | --- |
| Genymotion Desktop (VirtualBox, host loopback) | http://10.0.3.2:8000/api/v1 |
| Android Studio Emulator (nếu sử dụng thay thế) | http://10.0.2.2:8000/api/v1 |
| Kết nối ADB reverse (nếu đã cấu hình và hoạt động) | http://127.0.0.1:8000/api/v1 |

Địa chỉ localhost bên trong Android không phải localhost của Windows. Với Genymotion dùng VirtualBox, trước tiên thử mở URL danh sách đề thi trên trình duyệt máy ảo để kiểm tra kết nối.

### 9.3. Chạy ứng dụng ở chế độ phát triển

Khi FastAPI đã chạy, thực hiện:

```powershell
flutter run -d <DEVICE_ID> --dart-define=API_BASE=http://10.0.3.2:8000/api/v1
```

Thay `<DEVICE_ID>` bằng ID thực tế. Nếu chỉ có một thiết bị Android có thể bỏ `-d <DEVICE_ID>` và chọn thiết bị khi Flutter yêu cầu.

### 9.4. Build APK Release và cài trên Genymotion

Nếu chỉ cần demo, có thể sử dụng APK Release để giảm chi phí xử lý Debug:

```powershell
flutter build apk --release --dart-define=API_BASE=http://10.0.3.2:8000/api/v1
```

File đầu ra:

```text
frontend/build/app/outputs/flutter-apk/app-release.apk
```

Kéo thả file APK vào cửa sổ Genymotion đang chạy hoặc cài đặt bằng ADB:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" -s <DEVICE_ID> install -r ".\build\app\outputs\flutter-apk\app-release.apk"
```

Mở ứng dụng TOEIC Exam trực tiếp trên máy ảo. Không cần chạy flutter run khi đã cài APK Release. Vẫn phải duy trì Backend FastAPI và SQL Server. Nếu thay địa chỉ máy chủ, cần build lại APK với API_BASE phù hợp.

Kiểm tra `frontend/android/app/src/main/AndroidManifest.xml` có quyền INTERNET; môi trường demo sử dụng HTTP nên có thuộc tính `android:usesCleartextTraffic="true"` trong thẻ application. Cấu hình cho HTTP chỉ dùng nội bộ.

## 10. Quy trình kiểm thử toàn hệ thống

| Bước | Thao tác | Kết quả mong đợi |
| --- | --- | --- |
| 1 | Khởi động SQL Server và Backend | Kết nối CSDL thành công; Swagger hoạt động |
| 2 | Mở website /toeic | Hiển thị danh sách đề thi |
| 3 | Import file Word đúng định dạng | Tạo đề đủ 100 câu hỏi, 400 lựa chọn |
| 4 | Kiểm tra, sửa đề nháp, xuất bản | Đề thi chuyển sang trạng thái đã xuất bản |
| 5 | Mở ứng dụng Flutter | Hiển thị đề đã xuất bản |
| 6 | Chọn đề và nhập họ tên | Bắt đầu lượt thi và hiển thị bộ đếm 75 phút |
| 7 | Chọn và đổi/hủy đáp án, chuyển Part | Lưu và hiển thị tiến độ chính xác |
| 8 | Nộp bài khi chưa làm hết | Xác nhận nộp, trả về kết quả |
| 9 | Xem lại bài làm | Hiển thị đáp án đúng, sai, bỏ qua và gợi ý |
| 10 | Mở thống kê trên website | Kết quả trùng với lượt thi vừa nộp |

Điểm demo được tính trên thang 10 theo số câu đúng, không phải điểm TOEIC chuẩn hóa. Để kiểm thử chức năng tự nộp khi hết giờ, sử dụng đề kiểm thử riêng có thời lượng ngắn nếu hệ thống cho phép; không chỉnh sửa hoặc xóa dữ liệu thi thật.

## 11. Xử lý các lỗi thường gặp

| Hiện tượng | Cách kiểm tra/khắc phục |
| --- | --- |
| Không tìm thấy uv, bun hoặc flutter | Cài công cụ tương ứng, kiểm tra PATH, mở lại PowerShell |
| No module named pyodbc | Chạy uv add pyodbc trong đúng thư mục Backend |
| ODBC Driver không tìm thấy / IM002 | Cài Microsoft ODBC Driver 18 đúng kiến trúc Python/Windows |
| SQL Server timeout, login failed | Kiểm tra service SQL, SERVER, database và quyền Windows Authentication |
| API báo 500 | Xem Terminal 1, kiểm tra bảng đã được khôi phục và kết nối SQL |
| API báo 404 | Đảm bảo đang chạy app.toeic_main:app, kiểm tra URL trong Swagger |
| Website không tải dữ liệu | Kiểm tra Backend port 8000, VITE_TOEIC_API_URL, CORS; khởi động lại Vite sau khi đổi biến môi trường |
| Website vào màn hình login template | Mở trực tiếp /toeic |
| Flutter không tìm thấy thiết bị | Khởi động Genymotion, kiểm tra flutter devices/ADB và Android SDK |
| App báo kết nối quá thời gian | Kiểm tra Backend đang chạy, API_BASE phù hợp loại máy ảo và quyền Internet |
| Android báo Cleartext HTTP not permitted | Kiểm tra manifest/network security cho demo HTTP nội bộ |
| Lỗi Gradle, SDK hoặc NDK | Kiểm tra flutter doctor -v và phiên bản SDK/NDK theo project; chấp nhận Android licenses |
| Lỗi APK không tương thích | Kiểm tra ABI/Android SDK của máy ảo; dùng APK có kiến trúc tương ứng |
| System UI isn't responding | Tắt bớt ứng dụng trên Windows, kiểm tra tài nguyên VM, dùng cấu hình Android phù hợp; APK Release không khắc phục mọi lỗi của máy ảo |

Nếu Backend cần truy cập qua mạng LAN thay vì địa chỉ host loopback, chỉ bind `0.0.0.0` khi thực sự cần trong mạng kiểm thử tin cậy và cấu hình firewall phù hợp. Không công khai API ra Internet.

## 12. Tài liệu thiết kế và bàn giao

- Link Figma giao diện giảng viên: https://www.figma.com/make/7FipxplRlN99fR4kjaeS7C/Qu%E1%BA%A3n-l%C3%BD-%C4%91%E1%BB%81-thi-TOEIC?t=WakkSqmhZlhJwWch-1.
- Link Google Stitch giao diện sinh viên: [TOEIC Exam Mobile App](https://stitch.google.com/projects/3241059169892660520).
- Link video demo: [[Bổ sung link Google Drive có quyền xem]](https://drive.google.com/file/d/14gUVj5L56Wz0ccn2IdGh9MO0Y0X7xnEr/view?usp=sharing).
- File Word TOEIC có tag: gửi kèm bài nộp.
- File báo cáo Word: gửi kèm bài nộp.
- File database.sql: gửi kèm bài nộp để khôi phục SQL Server.
- File app-release.apk (nếu có): gửi kèm bài nộp, hoặc build từ mã nguồn theo mục 9.4.

## 13. Lưu ý sử dụng

- Dự án được xây dựng cho mục đích học tập và kiểm thử local.
- Giữ lại các file khai báo dependencies và lockfile; node_modules, .venv, build, cache sẽ được tái tạo
- Bộ đề mẫu sử dụng văn bản trong Word được gắn tag.
