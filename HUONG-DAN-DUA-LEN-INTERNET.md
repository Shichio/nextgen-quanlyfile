# Đưa website NextGen lên Internet

Hướng dẫn này giúp bạn đưa website lên một máy chủ thuê (VPS), có tên miền riêng và HTTPS (ổ khóa xanh), để nhân viên đăng nhập được từ bất cứ đâu. Làm lần đầu mất khoảng 1–2 giờ. Bạn không cần biết lập trình, chỉ cần chép đúng các lệnh bên dưới.

## Cách làm mình khuyên dùng

**Thuê 1 VPS chạy Ubuntu, cài Docker, rồi chạy website bằng một lệnh.** Gói sẵn trong mã nguồn đã có:

- **Caddy** tự xin và tự gia hạn chứng chỉ HTTPS miễn phí.
- **Tài khoản quản trị được tạo sẵn** từ file cấu hình, để người lạ không thể đăng ký trước và chiếm quyền quản trị.
- **Chống dò mật khẩu:** một tài khoản nhập sai 10 lần hoặc một địa chỉ IP sai 20 lần trong 15 phút thì bị tạm khóa 15 phút.
- **Mật khẩu tối thiểu 8 ký tự**, cookie đăng nhập chỉ gửi qua HTTPS.
- **Sao lưu tự động hằng ngày** như bản chạy nội bộ.
- Người đăng ký mới vẫn phải chờ quản trị viên duyệt.

Vì sao chọn VPS thay vì các dịch vụ "đăng web miễn phí": website lưu file hợp đồng trên ổ đĩa và dùng cơ sở dữ liệu SQLite. Các dịch vụ miễn phí thường xóa ổ đĩa mỗi lần khởi động lại, nên sẽ mất dữ liệu. VPS thì dữ liệu nằm cố định trên máy của bạn.

## Chi phí ước tính hằng tháng

| Khoản | Gợi ý | Chi phí ước tính |
|---|---|---|
| VPS | 2 CPU, 2–4 GB RAM, 40–80 GB SSD, Ubuntu 24.04. Nên chọn nhà cung cấp trong nước (Viettel IDC, VNPT, FPT Cloud, BizFly Cloud, Vietnix...) để truy cập nhanh và thanh toán dễ | khoảng 150.000–350.000 đ/tháng |
| Dịch vụ sao lưu (snapshot) của nhà cung cấp VPS | Bật sao lưu tự động hằng ngày hoặc hằng tuần | thường khoảng 20% giá VPS |
| Tên miền | Nếu công ty đã có tên miền thì dùng tên miền con, ví dụ `hopdong.tencongty.vn`, **miễn phí**. Nếu mua mới: `.com` khoảng 300.000 đ/năm, `.vn` khoảng 750.000–1.000.000 đ/năm | 0–80.000 đ/tháng |
| Chứng chỉ HTTPS | Let's Encrypt, tự động | 0 đ |
| **Tổng** | | **khoảng 200.000–500.000 đ/tháng** |

Giá trên chỉ để tham khảo. Bạn kiểm tra lại giá trên trang của nhà cung cấp lúc mua.

## Bước 1. Thuê VPS (bạn tự làm)

1. Đăng ký tài khoản ở nhà cung cấp VPS bạn chọn, chọn gói như bảng trên và hệ điều hành **Ubuntu 24.04**.
2. Nếu có tùy chọn **Backup / Snapshot tự động**, hãy bật lên.
3. Sau khi thanh toán, bạn sẽ nhận được **địa chỉ IP** (ví dụ `103.20.30.40`), tên đăng nhập `root` và mật khẩu. Ghi lại cẩn thận.

## Bước 2. Trỏ tên miền về VPS (bạn tự làm)

Vào trang quản lý tên miền (nơi bạn mua tên miền), mục **Quản lý DNS**, thêm một bản ghi:

| Loại | Tên (Host) | Giá trị | TTL |
|---|---|---|---|
| A | `hopdong` | IP của VPS | mặc định |

Ví dụ tên miền là `tencongty.vn` thì website sẽ ở `https://hopdong.tencongty.vn`. Thường mất từ 5 phút đến vài giờ để bản ghi có hiệu lực.

## Bước 3. Đăng nhập vào VPS

Trên Windows, mở **PowerShell** (bấm phím Windows, gõ PowerShell), rồi gõ (thay bằng IP của bạn):

```
ssh root@103.20.30.40
```

Gõ `yes` khi được hỏi, rồi nhập mật khẩu VPS. Lúc gõ mật khẩu, màn hình không hiện ký tự gì, đó là bình thường.

Đăng nhập xong, đổi mật khẩu root bằng lệnh `passwd`.

## Bước 4. Cài Docker và tường lửa

Chép từng dòng dưới đây vào cửa sổ PowerShell (bấm chuột phải để dán), mỗi dòng bấm Enter:

```
apt update && apt upgrade -y
curl -fsSL https://get.docker.com | sh
apt install -y unzip ufw
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
```

## Bước 5. Chép mã nguồn lên VPS

1. Trên máy tính của bạn, cài **WinSCP** (miễn phí, tải tại https://winscp.net).
2. Mở WinSCP, chọn giao thức **SFTP**, điền IP, `root` và mật khẩu, rồi bấm **Login**.
3. Kéo file `nextgen-hopdong.zip` sang thư mục `/root` ở khung bên phải.
4. Quay lại PowerShell, chạy:

```
cd /root && unzip nextgen-hopdong.zip && cd nextgen-hopdong
cp .env.example .env
nano .env
```

5. Trong cửa sổ `nano`, sửa 3 dòng:
   - `TEN_MIEN=` tên miền ở Bước 2, ví dụ `hopdong.tencongty.vn`
   - `ADMIN_USERNAME=` tên đăng nhập quản trị, ví dụ `quantri`
   - `ADMIN_PASSWORD=` mật khẩu quản trị, **ít nhất 8 ký tự, khó đoán**

   Bấm `Ctrl + O`, Enter để lưu, rồi bấm `Ctrl + X` để thoát.

**Nếu bạn đã nhập dữ liệu ở bản chạy nội bộ** và muốn mang lên: tắt website ở máy nội bộ, rồi dùng WinSCP chép cả thư mục `data` từ máy đó vào `/root/nextgen-hopdong/data` trên VPS **trước khi** làm Bước 6. Khi đó các tài khoản cũ vẫn dùng được, còn tài khoản quản trị trong `.env` sẽ không được tạo thêm.

## Bước 6. Chạy website

```
docker compose up -d --build
```

Lần đầu mất vài phút. Xong thì mở trình duyệt vào `https://hopdong.tencongty.vn` (tên miền của bạn) và đăng nhập bằng tài khoản quản trị ở Bước 5.

Sau khi đăng nhập:
1. Vào **Tài khoản của tôi** để đổi mật khẩu quản trị.
2. Gửi đường link cho nhân viên tự đăng ký, rồi vào **Hệ thống → Người dùng** để duyệt.

Website tự chạy lại khi VPS khởi động lại, bạn không cần làm gì thêm.

## Công việc thường ngày

| Việc | Lệnh (chạy trong thư mục `/root/nextgen-hopdong`) |
|---|---|
| Xem website có đang chạy không | `docker compose ps` |
| Xem nhật ký lỗi | `docker compose logs --tail 50 web` |
| Khởi động lại | `docker compose restart` |
| Cập nhật phiên bản mới | Chép các file mới đè lên bằng WinSCP (giữ nguyên thư mục `data`, `sao-luu` và file `.env`), rồi chạy `docker compose up -d --build` |

### Sao lưu

- Website vẫn tự sao lưu mỗi ngày lúc 12h trưa (giờ Việt Nam) vào thư mục `/root/nextgen-hopdong/sao-luu`.
- Thư mục đó nằm cùng VPS. Nếu VPS hỏng thì cả bản sao lưu cũng mất, vì vậy:
  - Hãy **bật dịch vụ backup/snapshot của nhà cung cấp VPS** (Bước 1).
  - Thỉnh thoảng (ví dụ mỗi tuần), dùng WinSCP tải thư mục `sao-luu` về máy công ty.
- Khôi phục từ bản sao lưu:

```
docker compose stop web
docker compose run --rm web node khoi-phuc.js            # xem danh sách ngày
docker compose run --rm web node khoi-phuc.js 2026-12-10 # khôi phục ngày đó
docker compose start web
```

## Lưu ý bảo mật

- Chỉ gửi đường link cho người trong công ty. Luôn duyệt tài khoản trước khi cho vào, và khóa tài khoản của người đã nghỉ việc.
- Mật khẩu nên dài, không dùng chung với nơi khác.
- Thỉnh thoảng cập nhật hệ điều hành VPS bằng lệnh `apt update && apt upgrade -y`.
- Nếu có bộ phận IT, nên nhờ họ xem lại cấu hình trước khi đưa dữ liệu thật lên.
