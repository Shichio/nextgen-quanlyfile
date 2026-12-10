// Gộp giao diện + máy chủ giả lập thành 1 file HTML để xem thử (node demo/build.js)
const fs = require('fs'); const p = require('path');
const r = (f) => fs.readFileSync(p.join(__dirname, '..', f), 'utf8');
const b64 = (f) => 'data:image/png;base64,' + fs.readFileSync(p.join(__dirname, '..', f)).toString('base64');
const js = `<script>window.NG_LOGO=${JSON.stringify(b64('public/logo.png'))}</script>\n` + ['public/schema.js', 'demo/seed.js', 'demo/mock.js', 'public/js/core.js', 'public/js/pages.js', 'public/js/import.js', 'public/js/main.js'].map((f) => `<script>${r(f)}</script>`).join('\n');
const html = `<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/png" href="${b64('public/favicon.png')}">
<title>NextGen – Quản lý hợp đồng (Demo)</title>
<meta name="claude:search" content="Bản demo website nội bộ quản lý hợp đồng bằng tiếng Việt: dashboard, báo cáo tổng hợp, công nợ, thanh toán, hồ sơ hợp đồng nhiều tab, phụ lục, nghiệm thu, hóa đơn, tài liệu, đối tác, người dùng, nhật ký và thùng rác. Giao diện bảng điều khiển với menu bên trái màu xanh đậm, bảng có lọc, sắp xếp, phân trang và xuất Excel. Còn gọi là hệ thống quản lý hợp đồng, contract management.">
<style>${r('public/style.css')}</style></head>
<body><div id="root"></div>
${js}
</body></html>`;
fs.writeFileSync(p.join(__dirname, 'demo.html'), html);
console.log('demo/demo.html', html.length, 'bytes');
