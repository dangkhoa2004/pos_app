<div align="center">

<img src="src-tauri/icons/icon.png" alt="POS App" width="128" />

# POS App

**Quản lý bán hàng cho quán và cửa hàng nhỏ.**

Ứng dụng máy tính cho Windows: bán hàng, hóa đơn, sản phẩm, kho, khách hàng và báo cáo.
Dữ liệu lưu trong MySQL của XAMPP.

[![License: MIT](https://img.shields.io/badge/license-MIT-8b5cf6)](LICENSE)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078d4)
![Built with Tauri](https://img.shields.io/badge/built%20with-Tauri%202-24c8db)
![API](https://img.shields.io/badge/API-Rust%20Axum-b7410e)

[Tính năng](#tính-năng) · [Cài đặt](#cài-đặt) · [Dữ liệu](#dữ-liệu) · [Build từ mã nguồn](#build-từ-mã-nguồn) · [REST API](#rest-api) · [Cấu trúc dự án](#cấu-trúc-dự-án)

</div>

---

## Tính năng

**Bán hàng**

- Màn hình bán hàng với lưới sản phẩm, lọc theo danh mục, tìm theo tên.
- Quét mã vạch: máy quét USB gõ mã rồi nhấn Enter, sản phẩm vào đơn ngay. `F3` để tìm, `F9` để thanh toán.
- Nhiều đơn mở cùng lúc, mỗi đơn một tab, giữ nguyên khi tắt ứng dụng.
- Gắn khách hàng và bàn, áp mã khuyến mãi, ghi chú đơn, đổi giá bán cho riêng một đơn.
- Tổng tiền, khuyến mãi và VAT do máy chủ tính, nên màn hình và hóa đơn luôn khớp.
- Thanh toán tiền mặt (gợi ý mệnh giá, tính tiền thừa), thẻ hoặc chuyển khoản, MoMo, ZaloPay, VNPay.
- In hóa đơn khổ 80 mm.

**Quản lý**

- **Hóa đơn**: tìm theo số hóa đơn hoặc khách hàng, lọc theo ngày, in lại. Quản trị viên có thể trả hàng hoặc hủy hóa đơn, có tùy chọn cộng lại tồn kho.
- **Sản phẩm** và **danh mục**: ảnh sản phẩm, mã vạch, giá, tồn kho, lọc hàng sắp hết.
- **Kho hàng**: phiếu nhập và xuất kho có ghi chú. Không xuất quá số đang có.
- **Khách hàng**: thông tin liên hệ, số đơn và tổng chi tiêu.
- **Khuyến mãi**: mã giảm theo phần trăm hoặc số tiền, có thời hạn, bật hoặc tắt.
- **Bàn**: sơ đồ bàn với trạng thái trống, có khách, đã đặt. Bàn tự về trống khi thanh toán xong.
- **Nhân viên**: tài khoản, chức vụ Admin hoặc Nhân viên. Luôn giữ ít nhất một quản trị viên.
- **Tổng quan**: doanh thu, số hóa đơn, biểu đồ theo ngày, sản phẩm bán chạy, doanh thu theo danh mục và theo hình thức thanh toán.
- **Nhật ký thao tác**: mọi lần thêm, sửa, xóa, đăng nhập, kèm dữ liệu trước và sau. Xuất được file `.log`.
- **Cài đặt**: thông tin cửa hàng, thuế VAT, tiền tố số hóa đơn, đổi mật khẩu, kiểm tra kết nối MySQL.

**Phân quyền**

| Thao tác                                              | Nhân viên | Admin |
| ----------------------------------------------------- | :-------: | :---: |
| Bán hàng, xem hóa đơn, sản phẩm, kho, khách hàng, bàn |    ✔️     |  ✔️   |
| Thêm/sửa sản phẩm, danh mục, khách hàng, bàn, kho     |    ✔️     |  ✔️   |
| Trả hàng / hủy hóa đơn                                |           |  ✔️   |
| Quản lý nhân viên, khuyến mãi, cài đặt cửa hàng       |           |  ✔️   |
| Xem nhật ký thao tác                                  |           |  ✔️   |

## Cài đặt

1. Cài [XAMPP](https://www.apachefriends.org/) và bật **MySQL**.
2. Tạo cơ sở dữ liệu: mở phpMyAdmin, chọn **Import** rồi chọn file [`database/pos_app.sql`](database/pos_app.sql).
   File này tạo database `pos_app`, các bảng và dữ liệu mẫu.
3. Chạy file cài đặt `POS App_x.y.z_x64-setup.exe`.
4. Mở POS App và đăng nhập bằng tài khoản mẫu **`admin` / `admin123`**. Hãy đổi mật khẩu trong **Cài đặt**.

Màn hình đăng nhập cho biết đã kết nối được MySQL chưa.

## Dữ liệu

- Mọi dữ liệu bán hàng nằm trong database MySQL `pos_app` của XAMPP. Sao lưu bằng phpMyAdmin (**Export**).
- Ảnh sản phẩm nằm trong `%APPDATA%\com.posapp.desktop\uploads\products\`.
- Mật khẩu được băm bằng Argon2. Tài khoản cũ từ bản Java (mật khẩu dạng chữ thường) vẫn đăng nhập được,
  và mật khẩu được băm lại ngay lần đăng nhập đầu tiên.
- Không dùng XAMPP mặc định (có mật khẩu root, cổng khác)? Tạo file `%APPDATA%\com.posapp.desktop\pos-api.env`
  theo mẫu [`.env.example`](.env.example).

## Build từ mã nguồn

Cần [Node.js 22+](https://nodejs.org/), [pnpm](https://pnpm.io/), [Rust](https://rustup.rs/) và
[các yêu cầu của Tauri trên Windows](https://tauri.app/start/prerequisites/).

```powershell
pnpm install
pnpm tauri dev      # chạy ứng dụng (API được khởi động bên trong ứng dụng)
pnpm tauri build    # tạo bộ cài NSIS và MSI
```

Chạy riêng phần web và API, ví dụ để phát triển giao diện trên trình duyệt:

```powershell
pnpm api            # REST API tại http://127.0.0.1:8080/api/v1
pnpm dev            # giao diện tại http://127.0.0.1:1420
```

Kiểm tra:

```powershell
pnpm typecheck; pnpm lint; pnpm test
cargo test --manifest-path server/Cargo.toml
```

## REST API

Tiền tố `/api/v1`. JSON dạng camelCase. Mọi đường dẫn trừ `/health` và `/auth/login` cần header
`Authorization: Bearer <token>`. Lỗi trả về `{ "error": { "code", "message" } }`.

| Tài nguyên | Đường dẫn                                                                                                                          |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Hệ thống   | `GET /health`                                                                                                                      |
| Đăng nhập  | `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PUT /auth/password`                                                      |
| Danh mục   | `GET, POST /categories` · `GET, PUT, DELETE /categories/{id}`                                                                      |
| Sản phẩm   | `GET, POST /products` · `GET, PUT, DELETE /products/{id}` · `GET /products/barcode/{code}` · `POST /products/images`               |
| Kho        | `GET /stock` · `POST /stock/in` · `POST /stock/out`                                                                                |
| Khách hàng | `GET, POST /customers` · `GET, PUT, DELETE /customers/{id}`                                                                        |
| Nhân viên  | `GET /roles` · `GET, POST /employees` · `GET, PUT, DELETE /employees/{id}`                                                         |
| Bàn        | `GET, POST /tables` · `PUT, DELETE /tables/{id}`                                                                                   |
| Khuyến mãi | `GET, POST /discounts` · `PUT, DELETE /discounts/{id}` · `GET /discounts/code/{code}`                                              |
| Bán hàng   | `POST /cart/quote` · `GET /invoices` · `POST /invoices` (thanh toán) · `GET /invoices/{id}` · `DELETE /invoices/{id}?restock=true` |
| Báo cáo    | `GET /reports/summary?from=&to=`                                                                                                   |
| Nhật ký    | `GET /audit-logs`                                                                                                                  |
| Cài đặt    | `GET, PUT /settings`                                                                                                               |

Danh sách trả về `{ "items": [...], "total": n }` và nhận `?q=&page=&pageSize=`.
Sửa sản phẩm hoặc khách hàng gửi kèm `version`: nếu người khác vừa lưu trước, API trả `409`.

## Công nghệ

| Phần          | Công nghệ                                                                     |
| ------------- | ----------------------------------------------------------------------------- |
| Ứng dụng      | Tauri 2                                                                       |
| Giao diện     | React 19, TypeScript, Vite, Tailwind CSS 4, Radix UI, TanStack Query, Zustand |
| Biểu mẫu      | React Hook Form, Zod                                                          |
| REST API      | Rust, Axum 0.8, SQLx (MySQL), Argon2                                          |
| Cơ sở dữ liệu | MySQL / MariaDB (XAMPP)                                                       |
| Kiểm tra      | Vitest, Testing Library, `cargo test`, ESLint, Prettier                       |

## Cấu trúc dự án

```text
pos_app/
├── database/pos_app.sql      # Lược đồ và dữ liệu mẫu, import vào XAMPP
├── server/                   # REST API (Rust, Axum), chạy riêng hoặc bên trong ứng dụng
│   └── src/
│       ├── controllers/      # Mỗi tài nguyên một controller: định tuyến HTTP
│       ├── services/         # Nghiệp vụ: thanh toán, kho, đăng nhập, nhật ký
│       ├── repositories/     # Truy vấn SQL, mỗi bảng một repository
│       ├── models/           # Dữ liệu trả về và dữ liệu nhận vào
│       └── http/             # Xác thực Bearer, phân quyền Admin, đọc JSON
├── src/                      # Giao diện React
│   ├── api/                  # HttpClient và các lớp tài nguyên REST
│   ├── app/                  # Router, providers
│   ├── components/
│   │   ├── ui/               # Component dùng lại: Button, Dialog, DataTable, StatCard…
│   │   └── layout/           # Thanh tiêu đề, thanh bên, khung trang
│   ├── pages/                # Mỗi trang một thư mục: pos, invoices, products…
│   ├── hooks/                # Truy vấn dùng chung, CRUD, debounce
│   ├── stores/               # Đăng nhập, giỏ hàng nhiều đơn, thông báo
│   └── lib/                  # Định dạng tiền, ngày, nhãn tiếng Việt
├── src-tauri/                # Vỏ ứng dụng Windows, khởi động API khi mở
└── tests/                    # Kiểm tra giao diện (Vitest)
```

## Giấy phép

[MIT](LICENSE)
