// Khôi phục dữ liệu từ một bản sao lưu.  Cách dùng:  node khoi-phuc.js 2026-12-10
// (Tắt website trước khi chạy. Dữ liệu hiện tại được giữ lại trong data-truoc-khoi-phuc-<giờ>)
const fs = require('fs'); const path = require('path');
let CFG = {}; try { CFG = JSON.parse(fs.readFileSync(path.join(__dirname, 'cau-hinh.json'), 'utf8')); } catch {}
const DATA_DIR = path.resolve(__dirname, process.env.DATA_DIR || CFG.thu_muc_du_lieu || 'data');
const BACKUP_DIR = path.resolve(__dirname, process.env.BACKUP_DIR || CFG.thu_muc_sao_luu || 'sao-luu');
const list = fs.existsSync(BACKUP_DIR) ? fs.readdirSync(BACKUP_DIR).filter((n) => /^\d{4}-\d{2}-\d{2}$/.test(n)).sort().reverse() : [];
const day = process.argv[2];
if (!day || !list.includes(day)) {
  console.log('Cách dùng: node khoi-phuc.js <ngày>\nCác bản sao lưu có sẵn trong ' + BACKUP_DIR + ':\n  ' + (list.join('\n  ') || '(không có)'));
  process.exit(1);
}
if (fs.existsSync(DATA_DIR)) {
  const keep = DATA_DIR + '-truoc-khoi-phuc-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  fs.renameSync(DATA_DIR, keep);
  console.log('Đã cất dữ liệu hiện tại vào: ' + keep);
}
fs.mkdirSync(path.join(DATA_DIR, 'uploads'), { recursive: true });
fs.copyFileSync(path.join(BACKUP_DIR, day, 'nextgen.db'), path.join(DATA_DIR, 'nextgen.db'));
const up = path.join(BACKUP_DIR, 'uploads');
let n = 0; if (fs.existsSync(up)) for (const f of fs.readdirSync(up)) { fs.copyFileSync(path.join(up, f), path.join(DATA_DIR, 'uploads', f)); n++; }
console.log(`✅ Đã khôi phục dữ liệu ngày ${day} (${n} file đính kèm). Bây giờ hãy bật lại website.`);
