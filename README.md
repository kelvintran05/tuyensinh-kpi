# Hệ thống quản lý khách hàng tiềm năng & KPI tuyển sinh

Ứng dụng web nội bộ dành cho trường nghề, giúp đội tuyển sinh quản lý khách hàng tiềm năng, theo dõi doanh thu thực thu và đo lường mức độ hoàn thành KPI theo **kỳ tuyển sinh tùy chỉnh** (không bắt buộc trùng tháng dương lịch, ví dụ `10/01 → 10/02`).

## Tính năng

- **Đăng nhập & phân quyền** theo vai trò `ADMIN` / `MANAGER` / `STAFF`, JWT bảo vệ toàn bộ API.
- **Khách hàng tiềm năng**: CRUD, gán nhân viên phụ trách, mức độ tư vấn A–F, khoản thu, lịch sử chuyển giao, kiểm tra trùng số điện thoại/CCCD.
- **Khoản thu**: thêm/sửa/hủy (void) khoản thu, hỗ trợ 2 cách tính ngày doanh thu (ngày thu tiền hoặc ngày doanh thu của khách).
- **KPI**: KPI năm, nhiều kỳ KPI với khoảng ngày tùy chỉnh, phân bổ chỉ tiêu cho nhóm/nhân viên, khóa kỳ và mở khóa (chỉ admin).
- **Dashboard**: doanh thu, số khách hàng, % hoàn thành KPI, doanh thu theo nhân viên / kỳ / mức tư vấn, biểu đồ, drill-down chi tiết.
- **Báo cáo Excel**: xuất báo cáo KPI, nhân viên, khách hàng, khoản thu, mức tư vấn theo bộ lọc kỳ/phạm vi.
- **Cài đặt**: tên đơn vị, cách tính doanh thu, hệ đào tạo, chế độ kiểm tra trùng, quản lý mức tư vấn.
- **Audit log**: ghi nhận thao tác quan trọng (tạo/sửa/xóa, khóa kỳ, chuyển giao, phân bổ chỉ tiêu...).

## Công nghệ

| Thành phần | Công nghệ |
| --- | --- |
| Frontend | React 18 + TypeScript + Vite + TailwindCSS + React Query + Recharts |
| Backend | NestJS 10 + TypeScript + Prisma ORM + Passport JWT + ExcelJS |
| Cơ sở dữ liệu | PostgreSQL 15 |

## Cấu trúc thư mục

```
tuyensinh-kpi/
├── backend/                # NestJS API
│   ├── prisma/             # schema, migrations, seed
│   └── src/                # modules: auth, employees, teams, customers, payments, kpi, analytics, dashboard, reports, settings, audit
├── frontend/               # React SPA
│   └── src/
│       ├── pages/          # Login, Dashboard, Customers, Employees, KPI, Reports, Settings
│       ├── components/     # UI dùng chung, PeriodFilter, DrilldownModal
│       ├── contexts/       # Auth, Toast
│       └── api/            # axios client
└── docker-compose.yml      # PostgreSQL + backend + frontend (nginx)
```

## Chạy local (không dùng Docker)

Yêu cầu: Node.js 20+, PostgreSQL 15+.

```bash
# 1) Tạo database
createdb tuyensinh_kpi

# 2) Backend
cd backend
cp .env.example .env          # chỉnh DATABASE_URL nếu cần
npm install
npx prisma migrate deploy     # áp dụng migration
npm run seed                  # dữ liệu demo (LƯU Ý: xóa toàn bộ dữ liệu hiện có)
npm run start:dev             # API tại http://localhost:4010/api

# 3) Frontend (terminal khác)
cd frontend
npm install
npm run dev                   # http://localhost:5173
```

Frontend dev proxy `/api` sang `http://localhost:4010` (xem `frontend/vite.config.ts`).

Nếu chỉ chạy giao diện local và muốn kết nối API production:

```bash
VITE_API_PROXY=https://vietgiao-kpi-api.onrender.com npm run dev -- --host 0.0.0.0 --port 3000
```

Lưu ý: mọi thao tác ghi từ giao diện local theo cách này sẽ cập nhật dữ liệu production. Muốn thử nghiệm an toàn, hãy chạy backend với PostgreSQL local như hướng dẫn phía trên.

## Chạy bằng Docker Compose

```bash
docker compose up -d --build
docker compose exec backend npm run seed   # nạp dữ liệu demo (tùy chọn, xóa dữ liệu cũ)
```

| Dịch vụ | URL |
| --- | --- |
| Giao diện | http://localhost:8080 |
| API | http://localhost:4010/api |
| Swagger | http://localhost:4010/api/docs |
| PostgreSQL | `localhost:5432` (user/pass: `tuyensinh` / `tuyensinh`) |

## Tài khoản demo (sau khi seed)

| Vai trò | Email | Mật khẩu |
| --- | --- | --- |
| Quản trị viên | `admin@tuyensinh.vn` | `Admin@123` |
| Trưởng phòng | `truongphong@tuyensinh.vn` | `Manager@123` |
| Nhân viên | `nhanvien1@tuyensinh.vn` | `Staff@123` |

## Biến môi trường backend

| Biến | Mô tả |
| --- | --- |
| `DATABASE_URL` | Chuỗi kết nối PostgreSQL |
| `JWT_SECRET` | Khóa ký JWT (đổi khi triển khai thật) |
| `JWT_EXPIRES_IN` | Thời hạn token, mặc định `1d` |
| `PORT` | Cổng API, mặc định `4010` |
| `FRONTEND_ORIGIN` | Danh sách origin được CORS, phân tách bằng dấu phẩy |

## Quy tắc nghiệp vụ quan trọng

- Các **kỳ KPI trong cùng một năm không được chồng lấn thời gian**.
- Kỳ KPI **đã khóa** sẽ chặn chỉnh sửa chỉ tiêu và các khoản thu/ngày doanh thu rơi vào kỳ; chỉ **quản trị viên** được mở khóa.
- Phân quyền dữ liệu: `ADMIN` xem tất cả, `MANAGER` xem theo nhóm phụ trách, `STAFF` chỉ xem dữ liệu của mình.
- Chỉ `MANAGER` được cấp `canConfigureKpi` mới được tạo/sửa kỳ KPI và phân bổ chỉ tiêu.
- Không xóa cứng nhân viên/khách hàng đã có dữ liệu phát sinh; dùng trạng thái "Ngưng hoạt động" hoặc hủy khoản thu.
- Tiền tệ dùng `NUMERIC(15,2)`, hiển thị định dạng `vi-VN`; ngày xử lý theo múi giờ `Asia/Ho_Chi_Minh`.

## Ghi chú

- `npm run seed` sẽ **xóa toàn bộ dữ liệu** và nạp lại dữ liệu demo cho năm 2026 (bao gồm kỳ `Kỳ tuyển sinh 10/01 - 10/02`).
- Bản build frontend hiện gói trong một chunk lớn (~877 kB); có thể bổ sung code-splitting nếu cần tối ưu.
- Đây là ứng dụng demo nội bộ, cần cấu hình `JWT_SECRET`, mật khẩu DB và HTTPS trước khi triển khai thực tế.
