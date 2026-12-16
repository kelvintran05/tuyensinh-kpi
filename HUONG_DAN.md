# Hướng dẫn chạy & triển khai — Tuyển sinh KPI

Tài liệu tóm tắt cách khởi động **Database (DB)**, **Backend (BE)**, **Frontend (FE)**, cách push Git và triển khai production.

## 1. Yêu cầu môi trường

| Công cụ | Phiên bản gợi ý |
| --- | --- |
| Node.js | 20+ |
| npm | 10+ |
| PostgreSQL | 15+ (hoặc Docker) |
| Docker + Docker Compose | Tùy chọn (chạy full stack) |
| Git | Bất kỳ |

Cài dependencies (chỉ cần lần đầu):

```bash
cd backend && npm install
cd ../frontend && npm install
```

## 2. Thông tin dịch vụ

| Dịch vụ | URL / Cổng | Ghi chú |
| --- | --- | --- |
| DB (local) | `localhost:5432` | DB: `tuyensinh_kpi`, user: `trankelvin` (theo `backend/.env`) |
| BE | http://localhost:4010/api | Swagger: http://localhost:4010/api/docs |
| FE (dev) | http://localhost:5173 | Proxy `/api` → `http://localhost:4010` |

Tài khoản demo (sau khi seed): `admin@tuyensinh.vn` / `Admin@123`.

---

## 3. Chạy Database (DB)

### Cách A — PostgreSQL cài bằng Homebrew (local)

```bash
# Khởi động
brew services start postgresql@15

# Kiểm tra đang chạy
pg_ctl -D /opt/homebrew/var/postgresql@15 status

# Tạo database (chỉ lần đầu)
createdb tuyensinh_kpi
```

### Cách B — PostgreSQL bằng Docker

```bash
docker run -d --name tuyensinh-kpi-db \
  -e POSTGRES_USER=tuyensinh \
  -e POSTGRES_PASSWORD=tuyensinh \
  -e POSTGRES_DB=tuyensinh_kpi \
  -p 5432:5432 postgres:15-alpine
```

> Nếu dùng Docker, cập nhật `DATABASE_URL` trong `backend/.env` cho khớp user/password.

### Áp dụng schema + dữ liệu

```bash
cd backend
npx prisma migrate deploy   # áp dụng migration
npx prisma generate         # (nếu cần) sinh Prisma Client
npm run seed                # XÓA toàn bộ dữ liệu và nạp dữ liệu demo
```

Dừng DB:

```bash
brew services stop postgresql@15     # nếu dùng Homebrew
docker stop tuyensinh-kpi-db          # nếu dùng Docker
```

---

## 4. Chạy Backend (BE)

Tạo file môi trường (lần đầu):

```bash
cd backend
cp .env.example .env
```

Nội dung `backend/.env` mẫu:

```env
DATABASE_URL="postgresql://trankelvin@localhost:5432/tuyensinh_kpi?schema=public"
JWT_SECRET="dev-secret-tuyensinh-kpi-change-me-2026"
JWT_EXPIRES_IN="1d"
PORT=4010
FRONTEND_ORIGIN="http://localhost:5173,http://localhost:8080"
```

Chạy chế độ dev (auto-reload):

```bash
cd backend
npm run start:dev
# hoặc: npm run dev
```

Chạy bản build production:

```bash
cd backend
npm run build
npm start
```

Dừng: `Ctrl + C` tại terminal đang chạy.

Kiểm tra nhanh API:

```bash
curl http://localhost:4010/api/health
```

---

## 5. Chạy Frontend (FE)

```bash
cd frontend
npm run dev
```

Mở http://localhost:5173. Dev server proxy `/api` sang `http://localhost:4010` (xem `frontend/vite.config.ts`).

Có thể đổi API đích khi chạy:

```bash
VITE_API_PROXY=http://localhost:4010 npm run dev
```

Dừng: `Ctrl + C` tại terminal đang chạy.

> Chạy FE và BE ở **hai terminal riêng biệt**.

### 5.1 Sử dụng trang Theo dõi KPI

- Tab **Nhập liệu** có ba bảng cho Uyên, Kim và Lan. Nhập thông tin vào hàng đầu tiên của bảng tương ứng rồi nhấn nút lưu ở cuối hàng; nhấn biểu tượng bút để sửa dòng đã lưu.
- Khóa học gợi ý theo sheet **Danh muc khoa hoc** trong workbook; số tiền được định dạng theo tiền Việt khi nhập.
- Tab **Sheet tổng hợp** cho chọn ngày bắt đầu và kết thúc để lọc báo cáo và xuất Excel.
- KPI mục tiêu vẫn chọn theo tháng riêng; phần trăm đạt = doanh thu trong khoảng báo cáo / KPI mục tiêu, số còn thiếu không thấp hơn 0.
- Mục tiêu tháng 10/2026 theo workbook là 403.228.893đ.
- Quản trị viên và quản lý được cấp quyền cấu hình có thể lưu KPI mục tiêu riêng cho từng tháng.
- Nút **Xuất Excel** dùng bộ lọc tháng và nhân viên hiện tại.
- Workbook Excel là mẫu tham khảo; trang dùng dữ liệu đang có trong database, không tự nhập lại các dòng trong workbook.

---

## 6. Chạy nhanh toàn bộ bằng Docker Compose

```bash
# Build và khởi động DB + BE + FE
docker compose up -d --build

# Nạp dữ liệu demo (tùy chọn — sẽ xóa dữ liệu cũ)
docker compose exec backend npm run seed

# Xem log
docker compose logs -f

# Dừng
docker compose down
```

| Dịch vụ | URL |
| --- | --- |
| Giao diện | http://localhost:8080 |
| API | http://localhost:4010/api |
| Swagger | http://localhost:4010/api/docs |
| PostgreSQL | `localhost:5432` (user/pass: `tuyensinh` / `tuyensinh`) |

---

## 7. Push Git

Repo: `https://github.com/kelvintran05/tuyensinh-kpi.git` (nhánh `main`).

```bash
# Kiểm tra trạng thái
git status

# Thêm và commit thay đổi
git add .
git commit -m "mô tả thay đổi"

# Đẩy lên GitHub
git push origin main

# Lần đầu chưa có remote (nếu cần)
git remote add origin https://github.com/kelvintran05/tuyensinh-kpi.git
```

Lưu ý:
- File `.env` đã nằm trong `.gitignore` — **không** commit bí mật.
- File rác macOS (`._*`) cũng đã được bỏ qua.

---

## 8. Triển khai (Deploy)

### 8.1 Backend lên Render (Docker)

Repo đã có sẵn `render.yaml` (Blueprints):

- Service: `vietgiao-kpi-api` — runtime Docker, dùng `backend/Dockerfile`.
- Database: `vietgiao-kpi-db` (PostgreSQL).
- Health check: `/api/health`.
- Biến môi trường `DATABASE_URL` tự nối từ database; `JWT_SECRET` tự sinh.

Các bước:

1. Vào Render → **New** → **Blueprint** → chọn repo GitHub.
2. Render đọc `render.yaml` và tạo service + database.
3. Sau khi deploy xong, ghi lại URL API, dạng `https://vietgiao-kpi-api.onrender.com`.
4. Cập nhật `FRONTEND_ORIGIN` (trong `render.yaml` hoặc dashboard) đúng domain FE.

> Container backend tự chạy `prisma migrate deploy` và `seed:production` khi khởi động (seed chỉ nạp khi DB rỗng, an toàn khi redeploy).

### 8.2 Frontend lên Vercel

Repo đã có `vercel.json` (build thư mục `frontend/dist`, SPA rewrite).

1. Vào Vercel → **Add New Project** → import repo GitHub.
2. Cấu hình đã lấy từ `vercel.json`.
3. Thêm biến môi trường **Production**:

   ```env
   VITE_API_URL=https://vietgiao-kpi-api.onrender.com
   ```

   (mẫu tại `frontend/.env.production.example`)
4. Deploy. Domain mặc định dạng `https://vietgiao-kpi.vercel.app`.

Hoặc deploy bằng CLI:

```bash
npm i -g vercel
vercel --prod
```

### 8.3 Deploy full stack bằng Docker (VPS)

```bash
git clone https://github.com/kelvintran05/tuyensinh-kpi.git
cd tuyensinh-kpi

# Chỉnh docker-compose.yml / biến môi trường cho production:
#  - JWT_SECRET mạnh
#  - POSTGRES_PASSWORD mạnh
#  - FRONTEND_ORIGIN đúng domain thật

docker compose up -d --build
docker compose exec backend npm run seed   # tùy chọn, chỉ khi muốn dữ liệu demo
```

## 9. Kiểm tra sau deploy

- `GET https://<api-domain>/api/health` trả về OK.
- Truy cập domain FE, đăng nhập tài khoản admin.
- Kiểm tra CORS: `FRONTEND_ORIGIN` phải chứa đúng origin của FE.
- Nếu API lỗi kết nối: kiểm tra `VITE_API_URL` trên Vercel và build lại FE.

## 10. Lỗi thường gặp

| Lỗi | Cách xử lý |
| --- | --- |
| `Can't reach database server` | DB chưa chạy hoặc `DATABASE_URL` sai |
| Cổng 5432/4010/5173 bị chiếm | Tắt tiến trình cũ: `lsof -nP -iTCP:<port> -sTCP:LISTEN` rồi `kill <PID>` |
| FE gọi API 401/network | Sai `VITE_API_URL`, BE chưa chạy, hoặc CORS chặn origin |
| Prisma Client lỗi | Chạy `npx prisma generate` trong `backend` |
| Migration lệch | `npx prisma migrate status` rồi `npx prisma migrate deploy` |
