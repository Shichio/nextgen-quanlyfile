# NextGen – Website nội bộ quản lý hồ sơ hợp đồng

Website chạy trong mạng nội bộ công ty, dành cho khoảng 10 người dùng.

## Tính năng (phiên bản 2)

Giao diện chia theo menu bên trái, giống cách tổ chức của các phần mềm quản lý hợp đồng chuyên nghiệp:

- **Tổng quan:** Dashboard (số liệu chính, biểu đồ giá trị theo tháng, cơ cấu trạng thái, top đối tác, hợp đồng gần đây), Báo cáo tổng hợp, Báo cáo công nợ, Báo cáo thanh toán, Thông báo (hợp đồng sắp/đã hết hạn, khoản sắp đến hạn và quá hạn), Hướng dẫn sử dụng.
- **Hợp đồng:** Danh sách hợp đồng, Hồ sơ hợp đồng (mỗi hợp đồng có các tab Tổng quan, Tiến độ, Thanh toán, Phụ lục, Nghiệm thu, Hóa đơn, Tài liệu, Lịch sử), Phụ lục, Nghiệm thu. Tab **Tiến độ** là bảng dạng Excel, sửa trực tiếp trong ô (hạng mục, người phụ trách, ngày kế hoạch, ngày thực tế, % hoàn thành, ghi chú), tự báo trễ hạn, có biểu đồ thời gian và xuất được ra Excel. % tiến độ hợp đồng tự tính.
- **Thanh toán:** Kế hoạch thanh toán, Lịch sử thanh toán, Công nợ, Khoản quá hạn, Hóa đơn. Số đã thu, còn lại, số ngày quá hạn được tính tự động; giá trị hợp đồng tự cộng thêm các phụ lục đã ký.
- **Tài liệu:** Tài liệu hợp đồng và Chứng từ thanh toán, tải nhiều file một lúc, xem trực tiếp hoặc tải về.
- **Danh mục:** Danh mục dùng chung (loại hợp đồng, bộ phận, loại tài liệu, phương thức thanh toán...) và Đối tác.
- **Hệ thống:** Người dùng (quản trị duyệt, khóa, đổi quyền, tạo tài khoản), Nhật ký hoạt động, Thùng rác (xóa mềm, khôi phục được), Cấu hình (tên công ty, số ngày cảnh báo, sao lưu).
- **Nhập liệu 2 bước:** thêm nhiều bản ghi cùng lúc (Bước 1 nhập, Bước 2 xem lại rồi lưu), mỗi bản ghi đính kèm file riêng. Mã tự sinh dạng `HD2026-0001`.
- **Nhập từ Excel (.xlsx):** danh sách hợp đồng và bảng tiến độ. Có file mẫu để tải về, bước xem trước báo lỗi từng dòng trước khi lưu, nhận cả file xuất từ nút Xuất Excel (hạng mục tiến độ trùng tên thì cập nhật, số hợp đồng đã có thì bỏ qua, đối tác chưa có thì tự tạo).
- **Mọi bảng dữ liệu** đều có tìm kiếm (không phân biệt dấu), lọc, lọc theo khoảng ngày, sắp xếp, phân trang, chọn nhiều dòng để xóa, **xuất Excel** và **in/xuất PDF**.
- **Tài khoản riêng:** tự đăng ký, quản trị viên duyệt. Người đăng ký đầu tiên là Quản trị viên. 3 quyền: Quản trị, Thành viên, Chỉ xem.
- **Nâng cấp từ bản 1:** dữ liệu cũ được chuyển sang tự động khi chạy bản mới (khách hàng thành Đối tác, trạng thái cũ được quy đổi).

## Cài đặt trên máy chủ nội bộ

Bạn cần một máy luôn bật trong văn phòng (PC hoặc máy chủ, chạy Windows hoặc Linux).

1. Cài **Node.js phiên bản 22 LTS hoặc mới hơn** (bản 22.13 trở lên) từ https://nodejs.org
2. Giải nén thư mục `nextgen-hopdong` vào máy đó, ví dụ `D:\nextgen-hopdong`.
3. **Trên Windows:** bấm đúp vào `start-windows.bat`. Lần đầu chạy, file này sẽ tự cài các thư viện cần thiết (cần có Internet).
   **Trên Linux:** mở terminal trong thư mục rồi chạy `npm install --omit=dev`, sau đó chạy `npm start`.
4. Mở trình duyệt tại `http://localhost:3000` và **đăng ký tài khoản đầu tiên**. Tài khoản này sẽ là Quản trị viên.
5. Các máy khác trong công ty truy cập qua `http://<IP-máy-chủ>:3000`, ví dụ `http://192.168.1.10:3000`. Xem IP bằng lệnh `ipconfig` (Windows) hoặc `ip a` (Linux).
   Trên Windows, bạn cần mở cổng 3000 trong Windows Firewall: Windows Defender Firewall → Advanced settings → Inbound Rules → New Rule → Port → TCP 3000 → Allow.

### Cấu hình (tùy chọn)

| Biến môi trường | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | 3000 | Cổng chạy website |
| `DATA_DIR` | `./data` | Nơi lưu cơ sở dữ liệu và file tải lên |
| `MAX_FILE_MB` | 50 | Dung lượng tối đa mỗi file |

Các giá trị này cũng chỉnh được trong `cau-hinh.json` (xem phần Sao lưu). Biến môi trường được ưu tiên hơn file cấu hình.

### Tự khởi động cùng máy

- **Windows:** dùng [NSSM](https://nssm.cc) để chạy dưới dạng dịch vụ. Lệnh: `nssm install NextGenHopDong "C:\Program Files\nodejs\node.exe" "D:\nextgen-hopdong\server.js"`, sau đó đặt thư mục làm việc (AppDirectory) là `D:\nextgen-hopdong`.
- **Linux:** dùng `pm2` (`npm i -g pm2 && pm2 start server.js --name nextgen && pm2 save && pm2 startup`) hoặc tạo dịch vụ systemd.

## Sao lưu dữ liệu (tự động hằng ngày)

Website tự sao lưu mỗi ngày, không cần cài thêm gì. Mỗi ngày sau giờ hẹn (mặc định 12h trưa), hệ thống tạo một bản sao lưu. Nếu hôm đó máy tắt, lần bật kế tiếp sẽ sao lưu bù. Hệ thống giữ lại 30 bản gần nhất và tự xóa bản cũ hơn.

Mọi thứ cài đặt trong file `cau-hinh.json`:

```json
{
  "cong": 3000,
  "thu_muc_sao_luu": "E:/SaoLuu/NextGen",
  "so_ban_giu_lai": 30,
  "gio_sao_luu": 12,
  "dung_luong_file_toi_da_mb": 50
}
```

- `thu_muc_sao_luu`: nơi lưu bản sao. Nên chọn **ổ khác** với ổ đang chạy website, ví dụ ổ cứng gắn ngoài, ổ mạng NAS, hoặc thư mục Google Drive/OneDrive trên máy để bản sao tự lên mây. Viết đường dẫn bằng dấu `/`, ví dụ `E:/SaoLuu/NextGen`. Nếu dùng dấu `\` thì phải gõ hai lần, ví dụ `E:\\SaoLuu\\NextGen`.
- Sửa xong thì tắt website rồi bật lại để áp dụng.

Trong thư mục sao lưu sẽ có:
- Mỗi ngày một thư mục, ví dụ `2026-12-10/nextgen.db`, là toàn bộ thông tin hợp đồng, tài khoản và tiến độ của ngày đó.
- Thư mục `uploads/` chứa tất cả file đính kèm. Mỗi ngày chỉ chép thêm file mới, và không bao giờ xóa file ở đây, để tiết kiệm dung lượng và an toàn.

Quản trị viên xem tình trạng và bấm **Sao lưu ngay** ở mục **Hệ thống → Cấu hình** trên website.

### Khôi phục khi gặp sự cố

1. Tắt website (đóng cửa sổ đen đang chạy).
2. Mở cửa sổ lệnh trong thư mục website, rồi chạy `node khoi-phuc.js` để xem danh sách các ngày có bản sao lưu.
3. Chạy `node khoi-phuc.js 2026-12-10`, thay bằng ngày bạn muốn khôi phục. Dữ liệu hiện tại không bị mất mà được cất sang thư mục `data-truoc-khoi-phuc-...`.
4. Bật lại website.

## Đưa lên Internet

Xem file **HUONG-DAN-DUA-LEN-INTERNET.md**: thuê VPS, cài Docker, chạy `docker compose up -d --build`. Gói sẵn HTTPS tự động (Caddy), tài khoản quản trị tạo sẵn từ file `.env` và chống dò mật khẩu.

## Bảo mật

- Mật khẩu được mã hóa (scrypt), tối thiểu 8 ký tự. Phiên đăng nhập có hiệu lực 7 ngày. Đăng nhập sai nhiều lần sẽ bị tạm khóa 15 phút.
- Khi chạy trong mạng nội bộ, **đừng mở thẳng cổng 3000 ra Internet**. Muốn truy cập từ xa thì dùng cách đóng gói Docker có HTTPS ở phần trên.

## Bản demo

`demo/demo.html` là bản xem thử chạy hoàn toàn trên trình duyệt, có sẵn dữ liệu mẫu (đăng nhập `admin` / `123456`). Bản này không cần máy chủ, nhưng dữ liệu chỉ lưu trên trình duyệt đang dùng. Muốn tạo lại bản demo, chạy `npm run demo`.

## Cấu trúc mã nguồn

```
server.js          Máy chủ (Express + SQLite có sẵn trong Node.js)
public/            Giao diện: index.html, schema.js (định nghĩa dữ liệu), js/core.js, js/pages.js, js/main.js, style.css
demo/              Bản demo (máy chủ giả lập trong trình duyệt)
start-windows.bat  Chạy nhanh trên Windows
cau-hinh.json      Cấu hình: cổng, thư mục sao lưu, số bản giữ lại...
khoi-phuc.js       Khôi phục dữ liệu từ bản sao lưu
```

## Hướng mở rộng

Phân hệ **hồ sơ nhân sự** (chứng chỉ BOSIET/HUET, hạn sức khỏe, hợp đồng lao động...) có thể thêm theo cùng mô hình này, bao gồm cả nhắc hạn chứng chỉ sắp hết hiệu lực.
