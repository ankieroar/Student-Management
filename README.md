# Ứng dụng quản lý lớp CNTN K26

Ứng dụng chạy trên máy cá nhân bằng **Node.js**, **MySQL 8.4** và các trang HTML có biểu mẫu. Backend truy vấn trực tiếp cơ sở dữ liệu `cntn_k26`. Giao diện dùng được bằng trình duyệt, gồm tài khoản giáo vụ và tài khoản sinh viên.

## Chạy trên Windows

Cần Node.js **22 trở lên** và MySQL **8.4**. Hai lệnh `mysql` và `mysqld` phải có trong PATH.

```powershell
cd 26cntn
node --version
mysql --version
mysqld --version
npm.cmd run local
```

Chạy lệnh `cd 26cntn` từ thư mục `mysql_learning`. Giữ cửa sổ chạy ứng dụng và mở [http://127.0.0.1:3000](http://127.0.0.1:3000).

Lần đầu, lệnh `local` khởi tạo MySQL riêng ở cổng `33306`, tạo 8 bảng và nạp dữ liệu mẫu. Dữ liệu lưu trong `26cntn/.local/mysql` và được dùng lại sau khi khởi động lại. Nhấn `Ctrl+C` để dừng MySQL và ứng dụng. Có thể đổi `APP_PORT` hoặc `MYSQL_PORT` trong `.local/app.env` khi ứng dụng đã dừng.

Khi mở CSDL cũ bằng `npm.cmd run local`, ứng dụng tự cập nhật khóa chính và đổi cột `truong` thành `khoa` trước khi mở trang web. Các lớp CNTN K25 và K26 được điền **Khoa Công nghệ thông tin**. Lớp cũ thiếu thông tin để xác định khoa sẽ hiện **Chưa xác định**. Danh sách, đăng ký và điểm được giữ lại.

### Lấy mật khẩu để đăng nhập

Mở cửa sổ PowerShell thứ hai ở thư mục `26cntn`:

```powershell
npm.cmd run tai-khoan -- giao-vu
npm.cmd run tai-khoan -- 26000001
```

- Chọn **Giáo vụ**, để trống MSSV và nhập mật khẩu lệnh đầu in ra. Giáo vụ có quyền quản lý lớp, duyệt và nhập điểm.
- Chọn **Sinh viên**, nhập MSSV `26000001` và mật khẩu lệnh thứ hai in ra. Thay MSSV trong lệnh để lấy mật khẩu của sinh viên mẫu khác.
- Đăng xuất để chuyển vai trò. Mỗi sinh viên đăng nhập chỉ xem và thao tác trên dữ liệu của mình.

Khi ứng dụng đang chạy, có thể mở một phiên SQL trực tiếp. Dùng giá trị `MYSQL_PASSWORD` trong `.local/app.env` khi MySQL hỏi mật khẩu.

```powershell
mysql --host=127.0.0.1 --port=33306 --user=cntn_app --password --default-character-set=utf8mb4 cntn_k26
```

## Dữ liệu lúc mới khởi tạo

| Dữ liệu | Nội dung |
| --- | --- |
| Lớp và sinh viên | Lớp `26CTT1TN` thuộc Khoa Công nghệ thông tin, khóa tuyển sinh 2026. Có 50 sinh viên với MSSV `26000001` đến `26000050`, email dùng miền mẫu `example.test`. |
| Kỳ 1 năm học 2026–2027 | Vi tích phân 1, Toán rời rạc, Cơ sở lập trình và Nhập môn Công nghệ thông tin. Mỗi môn 4 tín chỉ. Có 200 đăng ký đang học theo kế hoạch. |
| Kỳ 2 năm học 2026–2027 | Vi tích phân 2, Đại số tuyến tính, Cấu trúc dữ liệu và giải thuật, Lý/Hóa/Sinh đại cương, Kỹ năng mềm (CNTN) và Pháp luật đại cương. Đây là kế hoạch, giáo vụ có thể bấm ghi danh khi cần. |
| Điểm | Có điểm LT mẫu của Vi tích phân 1 và Toán rời rạc kỳ 1. Điểm TH và tổng kết để trống. |

Lý/Hóa/Sinh đại cương được lưu như một mục trong kỳ 2. Số tín chỉ và thành phần LT/TH của kỳ 2 là giá trị mẫu có thể sửa ở **Môn học** trước khi chốt kết quả. Dữ liệu ban đầu chỉ có đăng ký học theo kế hoạch. Ứng dụng hỗ trợ yêu cầu học vượt, học lại, cải thiện và môn tự chọn khi sinh viên cần dùng.

Lệnh `npm.cmd run local` nạp điểm mẫu một lần. Điểm chỉ được thêm cho các đăng ký đang học theo kế hoạch của sinh viên mẫu K26 có email `example.test`. Điểm đã nhập được giữ.

## Các màn hình và thao tác

- **Lớp và sinh viên** thêm lớp với tên khoa và khóa tuyển sinh, hoặc thêm sinh viên. Chọn **Sửa** cạnh MSSV để sửa thông tin hoặc đổi **Lớp sinh hoạt**. Nếu lớp đích chưa có, dùng **Thêm lớp** trước. Chuyển lớp giữ các đăng ký và điểm đã có. Với sinh viên chưa có đăng ký, mở **Xóa sinh viên** rồi bấm **Xác nhận xóa**.
- **Môn học** thêm môn, sửa tên, tín chỉ và thành phần LT/TH.
- **Chương trình** xem hoặc thêm môn phải học theo kỳ, hủy môn trong kế hoạch và ghi danh cả lớp. Bấm **Ghi danh theo kế hoạch** ở kỳ 2 để tạo các đăng ký của kỳ đó.
- **Đăng ký** cho sinh viên gửi yêu cầu học hoặc rút môn. Giáo vụ xác nhận môn có mở, duyệt hoặc từ chối. Trang chủ giáo vụ có đường dẫn đến các yêu cầu đang chờ.
- **Dự thi** xem danh sách theo kỳ và môn, cấm thi hoặc gỡ cấm thi. Chọn **Chỉ người được dự thi** để xem danh sách đủ điều kiện.
- **Nhập điểm** lọc môn và kỳ, chọn **Nhập điểm** tại một sinh viên. **Lưu điểm LT/TH** có thể dùng khi mới có một thành phần. Để trống ô thành phần sẽ để điểm đó ở trạng thái chưa nhập. **Chốt kết quả** cần điểm tổng kết và kết luận đạt hoặc chưa đạt. **Xác nhận bỏ môn · 0 điểm** ghi chung một kết quả 0, chưa đạt cho môn phải học đã được xác minh.
- **Bảng điểm** hiển thị điểm kỳ theo trọng số tín chỉ. Xếp loại xuất hiện khi đã xử lý đủ môn và có ngưỡng cấu hình. Tín chỉ tích lũy cộng mỗi môn đã đạt một lần. `XEP_LOAI_KY` trong cấu hình là ngưỡng minh họa. Có thể thay bằng quy định của lớp hoặc để trống.
- **Tên đăng nhập** tra cứu tên tài khoản Portal, Thư viện, Moodle Khoa, Moodle Trường và Microsoft.

## Dùng máy chủ MySQL có sẵn

Có thể chạy cùng mã nguồn với MySQL 8.4 đang chạy trên máy. Từ thư mục `26cntn`, mở MySQL bằng tài khoản có quyền tạo CSDL:

```powershell
mysql --default-character-set=utf8mb4 -u root -p
```

Trong MySQL, chạy các file theo thứ tự và tạo tài khoản ứng dụng. Thay chuỗi `MAT_KHAU_CUA_BAN` bằng mật khẩu bạn chọn.

```sql
source sql/01_schema.sql
source sql/02_seed.sql
source sql/03_diem_mau_ky1.sql
CREATE USER 'cntn_app'@'127.0.0.1' IDENTIFIED BY 'MAT_KHAU_CUA_BAN';
GRANT SELECT, INSERT, UPDATE, DELETE ON cntn_k26.* TO 'cntn_app'@'127.0.0.1';
exit
```

Sao chép mẫu cấu hình, sửa `MYSQL_PASSWORD`, `ADMIN_PASSWORD` và `STUDENT_SECRET`. Cập nhật `MYSQL_PORT` hoặc `MYSQL_BIN` theo máy đã cài.

```powershell
Copy-Item .env.example .env
notepad .env
npm.cmd start
```

Khi dùng `.env`, thêm `--manual` để lấy mật khẩu theo cấu hình đó:

```powershell
npm.cmd run tai-khoan -- 26000001 --manual
```

### Cập nhật CSDL có sẵn

Dừng backend nếu đang chạy. Với MySQL tự quản lý đã có dữ liệu `cntn_k26`, chạy hai lệnh sau trong MySQL bằng tài khoản quản trị, rồi mở lại ứng dụng bằng `npm.cmd start`.

```sql
source sql/04_doi_khoa_chinh.sql
source sql/05_doi_truong_thanh_khoa.sql
```

## Chạy qua Cloudflare Tunnel

Chạy Node.js và MySQL trên máy có `cloudflared`. Tạo một tên miền cho tunnel, ví dụ `sinhvien.example.com`, trỏ đến dịch vụ HTTP `http://127.0.0.1:3000`. Giữ nguyên tên miền trong header `Host` và chuyển truy cập HTTP sang HTTPS ở Cloudflare. [Cách Cloudflare Tunnel định tuyến](https://developers.cloudflare.com/tunnel/concepts/routing/)

Thêm dòng sau vào `.local/app.env` nếu chạy bằng `npm.cmd run local` hoặc vào `.env` nếu chạy bằng `npm.cmd start`. Thay tên miền mẫu bằng địa chỉ của bạn rồi khởi động lại ứng dụng.

```dotenv
APP_PUBLIC_ORIGIN=https://sinhvien.example.com
```

Ứng dụng vẫn phục vụ ở localhost trong khi tunnel chạy. Nếu muốn chuyển hẳn backend sang Cloudflare Workers, cần đổi cách kết nối MySQL vì backend hiện dùng `node:child_process` để chạy MySQL CLI. [Giới hạn Node.js trên Workers](https://developers.cloudflare.com/workers/runtime-apis/nodejs/#non-functional-stub-modules)

## Mã nguồn

| Đường dẫn | Nội dung |
| --- | --- |
| [sql/01_schema.sql](sql/01_schema.sql) và [sql/02_seed.sql](sql/02_seed.sql) | Schema 8 bảng và dữ liệu mẫu. |
| [sql/03_diem_mau_ky1.sql](sql/03_diem_mau_ky1.sql) | Điểm LT mẫu của hai môn kỳ 1. |
| [src/school.mjs](src/school.mjs) | Truy vấn, kiểm tra đăng ký, ghi điểm và báo cáo. |
| [src/server.mjs](src/server.mjs) và [src/db.mjs](src/db.mjs) | Server HTTP, phiên đăng nhập, phân quyền và kết nối qua MySQL CLI. |
| [src/html.mjs](src/html.mjs) và [public/style.css](public/style.css) | Bố cục HTML chung, thành phần dùng lại và kiểu hiển thị. |
| [src/pages.mjs](src/pages.mjs) | Nội dung và biểu mẫu của từng trang. |
| [scripts/local.mjs](scripts/local.mjs) | Khởi động và cấp dữ liệu cho MySQL riêng của ứng dụng. |

Schema giữ 8 bảng theo đặc tả. Cột `dang_ky.yeu_cau_rut` lưu yêu cầu rút đang chờ để giáo vụ có thể duyệt ngay trên giao diện. Điểm thành phần và tổng kết nằm ở hai bảng tương ứng. Backend truyền tham số truy vấn qua `PREPARE` và `EXECUTE USING` của MySQL.

Nếu MySQL riêng chưa khởi động, kiểm tra cổng `33306` và `.local/mysql.log`. Nếu `mysql` hoặc `mysqld` chưa có trong PATH, có thể chỉ định đường dẫn trong phiên PowerShell:

```powershell
$env:CNTN_MYSQL_BIN = 'D:\MySQL\MySQL Server 8.4\bin\mysql.exe'
$env:CNTN_MYSQLD_BIN = 'D:\MySQL\MySQL Server 8.4\bin\mysqld.exe'
npm.cmd run local
```
