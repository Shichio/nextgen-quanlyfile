// NextGen - Hệ thống quản lý hợp đồng (website nội bộ) - phiên bản 2
// Chạy: npm install && npm start  → mở http://localhost:3000
const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const { RESOURCES, DEFAULT_CATALOGS, DEFAULT_SETTINGS } = require('./public/schema.js');

// ---------- Cấu hình: cau-hinh.json (biến môi trường được ưu tiên hơn) ----------
let CFG = {};
try { CFG = JSON.parse(fs.readFileSync(path.join(__dirname, 'cau-hinh.json'), 'utf8')); } catch (e) {
  if (e.code !== 'ENOENT') console.error('⚠️  Không đọc được cau-hinh.json:', e.message);
}
const PORT = process.env.PORT || CFG.cong || 3000;
const DATA_DIR = path.resolve(__dirname, process.env.DATA_DIR || CFG.thu_muc_du_lieu || 'data');
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const MAX_FILE_MB = Number(process.env.MAX_FILE_MB || CFG.dung_luong_file_toi_da_mb || 50);
const BACKUP_DIR = path.resolve(__dirname, process.env.BACKUP_DIR || CFG.thu_muc_sao_luu || 'sao-luu');
const BACKUP_KEEP = Math.max(1, Number(process.env.BACKUP_KEEP || CFG.so_ban_giu_lai || 30));
const MIN_PW = 8;
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const BACKUP_HOUR = Number(process.env.BACKUP_HOUR ?? CFG.gio_sao_luu ?? 12);
const SESSION_DAYS = 7;
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ---------- Cơ sở dữ liệu ----------
const db = new DatabaseSync(path.join(DATA_DIR, 'nextgen.db'));
db.exec(`
PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL COLLATE NOCASE, full_name TEXT NOT NULL,
  email TEXT, department TEXT, password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'member',
  status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')));
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, contract_id INTEGER, user_id INTEGER,
  action TEXT NOT NULL, at TEXT NOT NULL DEFAULT (datetime('now','localtime')));
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS files (id INTEGER PRIMARY KEY AUTOINCREMENT);
`);
const cols = (t) => db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
const addCol = (t, k, type) => { if (!cols(t).includes(k)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${k} ${type}`); };
addCol('users', 'phone', 'TEXT'); addCol('activity', 'module', 'TEXT'); addCol('activity', 'record', 'TEXT');
for (const k of ['contract_id', 'ref_id', 'size', 'uploaded_by']) addCol('files', k, 'INTEGER');
for (const k of ['module', 'category', 'original_name', 'stored_name', 'mime', 'note', 'uploaded_at', 'deleted_at']) addCol('files', k, 'TEXT');
db.exec("UPDATE files SET module = 'Hợp đồng' WHERE module IS NULL");
// Bảng nghiệp vụ được tạo tự động theo schema.js; cột mới tự thêm khi nâng cấp
for (const [name, r] of Object.entries(RESOURCES)) {
  db.exec(`CREATE TABLE IF NOT EXISTS ${name} (id INTEGER PRIMARY KEY AUTOINCREMENT)`);
  for (const f of r.fields) addCol(name, f.k, f.num ? 'REAL' : f.type === 'ref' || f.type === 'user' ? 'INTEGER' : 'TEXT');
  addCol(name, 'created_by', 'INTEGER');
  for (const k of ['created_at', 'updated_at', 'deleted_at']) addCol(name, k, 'TEXT');
}
// Nâng cấp từ bản 1: tên khách hàng dạng chữ → bảng Đối tác; trạng thái cũ → trạng thái mới
if (cols('contracts').includes('client')) {
  for (const c of db.prepare("SELECT id, client FROM contracts WHERE (partner_id IS NULL OR partner_id = '') AND client IS NOT NULL AND client <> ''").all()) {
    let p = db.prepare('SELECT id FROM partners WHERE name = ?').get(c.client);
    if (!p) p = { id: db.prepare("INSERT INTO partners (name, kind, status, created_at, updated_at) VALUES (?, 'Khách hàng', 'Đang hợp tác', datetime('now','localtime'), datetime('now','localtime'))").run(c.client).lastInsertRowid };
    db.prepare('UPDATE contracts SET partner_id = ? WHERE id = ?').run(Number(p.id), c.id);
  }
  db.exec("UPDATE contracts SET status = 'Dự thảo' WHERE status = 'Đang đàm phán'; UPDATE contracts SET status = 'Đã thanh lý' WHERE status IN ('Thanh lý','Hoàn thành');");
}
if (db.prepare('SELECT COUNT(*) n FROM catalogs').get().n === 0) {
  const ins = db.prepare("INSERT INTO catalogs (grp, value, sort, active, created_at) VALUES (?,?,?,'Có',datetime('now','localtime'))");
  for (const [g, list] of Object.entries(DEFAULT_CATALOGS)) list.forEach((v, i) => ins.run(g, v, i + 1));
}
for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?,?)').run(k, String(v));

const q = (sql) => db.prepare(sql);
const log = (user, module, record, action, contractId) =>
  q('INSERT INTO activity (contract_id, user_id, module, record, action) VALUES (?,?,?,?,?)').run(contractId || null, user.id, module, record || '', action);

// ---------- Mật khẩu & phiên đăng nhập ----------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex');
}
function checkPassword(pw, stored) {
  const [salt, hash] = stored.split(':');
  const a = Buffer.from(hash, 'hex'); const b = crypto.scryptSync(pw, salt, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach((c) => { const i = c.indexOf('='); if (i > 0) out[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); });
  return out;
}
const publicUser = (u) => u && ({ id: u.id, username: u.username, full_name: u.full_name, email: u.email, phone: u.phone,
  department: u.department, role: u.role, status: u.status, created_at: u.created_at });

const app = express();
app.disable('x-powered-by');
// Chạy sau Caddy/Nginx (HTTPS) thì đặt TRUST_PROXY=1 để lấy đúng IP và bật cookie Secure
if (TRUST_PROXY) app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});
const cookieFlags = (req) => `HttpOnly; Path=/; SameSite=Lax${req.secure ? '; Secure' : ''}`;

// Chống dò mật khẩu: một tài khoản sai 10 lần, hoặc một IP sai 20 lần trong 15 phút, thì tạm khóa 15 phút
const FAILS = new Map();
function tooMany(key, limit, windowMs) {
  const now = Date.now(); const a = (FAILS.get(key) || []).filter((t) => now - t < windowMs);
  FAILS.set(key, a); return a.length >= limit;
}
const addFail = (key) => { const a = FAILS.get(key) || []; a.push(Date.now()); FAILS.set(key, a); };
setInterval(() => { const now = Date.now(); for (const [k, a] of FAILS) if (!a.some((t) => now - t < 36e5)) FAILS.delete(k); }, 6e5).unref();

// Tạo sẵn tài khoản quản trị từ biến môi trường (dùng khi đưa lên Internet,
// để không ai khác kịp đăng ký trước và trở thành quản trị viên)
const ENV_ADMIN = process.env.ADMIN_USERNAME, ENV_ADMIN_PW = process.env.ADMIN_PASSWORD;
if (ENV_ADMIN && ENV_ADMIN_PW && q('SELECT COUNT(*) n FROM users').get().n === 0) {
  if (ENV_ADMIN_PW.length < MIN_PW) { console.error(`ADMIN_PASSWORD phải có ít nhất ${MIN_PW} ký tự`); process.exit(1); }
  q("INSERT INTO users (username, full_name, password_hash, role, status) VALUES (?,?,?,'admin','active')")
    .run(ENV_ADMIN, 'Quản trị viên', hashPassword(ENV_ADMIN_PW));
  console.log(`Đã tạo tài khoản quản trị "${ENV_ADMIN}". Hãy đăng nhập và đổi mật khẩu.`);
}
app.use(express.json({ limit: '2mb' }));
app.use((req, res, next) => {
  const token = parseCookies(req).ng_session;
  if (token) {
    const s = q('SELECT * FROM sessions WHERE token = ?').get(token);
    if (s && s.expires_at > Date.now()) {
      const u = q('SELECT * FROM users WHERE id = ?').get(s.user_id);
      if (u && u.status === 'active') req.user = u;
    } else if (s) q('DELETE FROM sessions WHERE token = ?').run(token);
  }
  next();
});
const auth = (req, res, next) => (req.user ? next() : res.status(401).json({ error: 'Vui lòng đăng nhập' }));
const canEdit = (req, res, next) => (req.user.role === 'viewer' ? res.status(403).json({ error: 'Tài khoản chỉ có quyền xem' }) : next());
const adminOnly = (req, res, next) => (req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Chỉ quản trị viên được thực hiện' }));

// ---------- Tài khoản ----------
app.post('/api/auth/register', (req, res) => {
  if (tooMany('reg:' + req.ip, 20, 36e5)) return res.status(429).json({ error: 'Đăng ký quá nhiều lần. Vui lòng thử lại sau 1 giờ.' });
  addFail('reg:' + req.ip);
  const { username, full_name, email, department, phone, password } = req.body || {};
  if (!username || !full_name || !password) return res.status(400).json({ error: 'Vui lòng nhập đủ tên đăng nhập, họ tên và mật khẩu' });
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) return res.status(400).json({ error: 'Tên đăng nhập 3–32 ký tự, chỉ gồm chữ không dấu, số, dấu chấm, gạch' });
  if (password.length < MIN_PW) return res.status(400).json({ error: `Mật khẩu tối thiểu ${MIN_PW} ký tự` });
  if (q('SELECT 1 FROM users WHERE username = ?').get(username)) return res.status(400).json({ error: 'Tên đăng nhập đã tồn tại' });
  const isFirst = q('SELECT COUNT(*) n FROM users').get().n === 0;
  q('INSERT INTO users (username, full_name, email, department, phone, password_hash, role, status) VALUES (?,?,?,?,?,?,?,?)')
    .run(username, full_name, email || null, department || null, phone || null, hashPassword(password), isFirst ? 'admin' : 'member', isFirst ? 'active' : 'pending');
  res.json({ ok: true, message: isFirst ? 'Tạo tài khoản quản trị viên đầu tiên thành công. Bạn có thể đăng nhập ngay.'
    : 'Đăng ký thành công. Tài khoản cần quản trị viên duyệt trước khi đăng nhập.' });
});
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};
  const kIp = 'ip:' + req.ip, kUser = 'u:' + String(username || '').toLowerCase();
  if (tooMany(kIp, 20, 9e5) || tooMany(kUser, 10, 9e5)) return res.status(429).json({ error: 'Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút.' });
  const u = username && q('SELECT * FROM users WHERE username = ?').get(username);
  if (!u || !checkPassword(password || '', u.password_hash)) { addFail(kIp); addFail(kUser); return res.status(401).json({ error: 'Sai tên đăng nhập hoặc mật khẩu' }); }
  if (u.status === 'pending') return res.status(403).json({ error: 'Tài khoản đang chờ quản trị viên duyệt' });
  if (u.status === 'disabled') return res.status(403).json({ error: 'Tài khoản đã bị khóa' });
  const token = crypto.randomBytes(32).toString('hex');
  q('INSERT INTO sessions (token, user_id, expires_at) VALUES (?,?,?)').run(token, u.id, Date.now() + SESSION_DAYS * 864e5);
  res.setHeader('Set-Cookie', `ng_session=${token}; ${cookieFlags(req)}; Max-Age=${SESSION_DAYS * 86400}`);
  log(u, 'Hệ thống', u.username, 'Đăng nhập');
  res.json({ user: publicUser(u) });
});
app.post('/api/auth/logout', (req, res) => {
  const token = parseCookies(req).ng_session;
  if (token) q('DELETE FROM sessions WHERE token = ?').run(token);
  res.setHeader('Set-Cookie', `ng_session=; ${cookieFlags(req)}; Max-Age=0`);
  res.json({ ok: true });
});
app.get('/api/auth/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));
app.put('/api/auth/password', auth, (req, res) => {
  const { old_password, new_password } = req.body || {};
  if (!checkPassword(old_password || '', req.user.password_hash)) return res.status(400).json({ error: 'Mật khẩu hiện tại không đúng' });
  if (!new_password || new_password.length < MIN_PW) return res.status(400).json({ error: `Mật khẩu mới tối thiểu ${MIN_PW} ký tự` });
  q('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(new_password), req.user.id);
  res.json({ ok: true });
});

// ---------- Người dùng ----------
app.post('/api/users', auth, adminOnly, (req, res) => {
  const { username, full_name, email, department, phone, role, password } = req.body || {};
  if (!username || !full_name || !password || password.length < MIN_PW) return res.status(400).json({ error: `Cần tên đăng nhập, họ tên và mật khẩu (tối thiểu ${MIN_PW} ký tự)` });
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) return res.status(400).json({ error: 'Tên đăng nhập chỉ gồm chữ không dấu, số, dấu chấm, gạch' });
  if (q('SELECT 1 FROM users WHERE username = ?').get(username)) return res.status(400).json({ error: 'Tên đăng nhập đã tồn tại' });
  q("INSERT INTO users (username, full_name, email, department, phone, password_hash, role, status) VALUES (?,?,?,?,?,?,?,'active')")
    .run(username, full_name, email || null, department || null, phone || null, hashPassword(password), ['admin', 'member', 'viewer'].includes(role) ? role : 'member');
  log(req.user, 'Người dùng', username, `Tạo tài khoản ${full_name}`);
  res.json({ ok: true });
});
app.patch('/api/users/:id', auth, adminOnly, (req, res) => {
  const u = q('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!u) return res.status(404).json({ error: 'Không tìm thấy người dùng' });
  const { role, status, new_password, full_name, email, department, phone } = req.body || {};
  if (u.id === req.user.id && ((role && role !== u.role) || (status && status !== u.status))) return res.status(400).json({ error: 'Không thể tự đổi quyền hoặc khóa chính mình' });
  if (role && ['admin', 'member', 'viewer'].includes(role)) q('UPDATE users SET role = ? WHERE id = ?').run(role, u.id);
  if (status && ['active', 'disabled', 'pending'].includes(status)) {
    q('UPDATE users SET status = ? WHERE id = ?').run(status, u.id);
    if (status !== 'active') q('DELETE FROM sessions WHERE user_id = ?').run(u.id);
  }
  for (const [k, v] of Object.entries({ full_name, email, department, phone })) if (v !== undefined) q(`UPDATE users SET ${k} = ? WHERE id = ?`).run(v || null, u.id);
  if (new_password) {
    if (new_password.length < MIN_PW) return res.status(400).json({ error: `Mật khẩu tối thiểu ${MIN_PW} ký tự` });
    q('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(new_password), u.id);
  }
  log(req.user, 'Người dùng', u.username, `Cập nhật tài khoản ${u.full_name}`);
  res.json(publicUser(q('SELECT * FROM users WHERE id = ?').get(u.id)));
});
app.delete('/api/users/:id', auth, adminOnly, (req, res) => {
  if (Number(req.params.id) === req.user.id) return res.status(400).json({ error: 'Không thể xóa chính mình' });
  const u = q('SELECT * FROM users WHERE id = ?').get(req.params.id);
  q('DELETE FROM sessions WHERE user_id = ?').run(req.params.id);
  q('DELETE FROM users WHERE id = ?').run(req.params.id);
  if (u) log(req.user, 'Người dùng', u.username, `Xóa tài khoản ${u.full_name}`);
  res.json({ ok: true });
});

// ---------- Toàn bộ dữ liệu (quy mô ~10 người dùng nên tải 1 lần, giao diện tự tính báo cáo) ----------
const FILE_COLS = 'id, contract_id, module, ref_id, category, original_name, size, mime, note, uploaded_by, uploaded_at';
app.get('/api/data', auth, (req, res) => {
  const out = {};
  for (const name of Object.keys(RESOURCES)) out[name] = q(`SELECT * FROM ${name} WHERE deleted_at IS NULL ORDER BY id`).all();
  out.files = q(`SELECT ${FILE_COLS} FROM files WHERE deleted_at IS NULL ORDER BY id`).all();
  out.users = (req.user.role === 'admin' ? q('SELECT * FROM users ORDER BY full_name') : q("SELECT * FROM users WHERE status <> 'pending' ORDER BY full_name")).all().map(publicUser);
  out.settings = Object.fromEntries(q('SELECT key, value FROM settings').all().map((s) => [s.key, s.value]));
  res.json(out);
});

// ---------- CRUD dùng chung cho mọi phân hệ ----------
function getRes(req, res) {
  const r = RESOURCES[req.params.res];
  if (!r) { res.status(404).json({ error: 'Không tìm thấy phân hệ' }); return null; }
  if (r.adminWrite && req.user.role !== 'admin') { res.status(403).json({ error: 'Chỉ quản trị viên được sửa mục này' }); return null; }
  return r;
}
function clean(r, body) {
  const out = {};
  for (const f of r.fields) {
    if (!(f.k in body)) continue;
    let v = body[f.k];
    if (v === '' || v === undefined) v = null;
    if (v !== null && f.type === 'money') v = Number(String(v).replace(/[^\d-]/g, '')) || 0;
    else if (v !== null && f.num) v = Number(String(v).replace(',', '.').replace(/[^\d.-]/g, '')) || 0;
    else if (v !== null && (f.type === 'ref' || f.type === 'user')) v = Math.trunc(Number(v)) || null;
    out[f.k] = v;
  }
  return out;
}
function nextCode(name, r) {
  const prefix = `${r.prefix}${new Date().getFullYear()}-`;
  const last = q(`SELECT code FROM ${name} WHERE code LIKE ? ORDER BY code DESC LIMIT 1`).get(prefix + '%');
  return prefix + String(last ? Number(last.code.slice(prefix.length)) + 1 : 1).padStart(4, '0');
}
const label = (r, row) => row.code || row[r.labelKey] || '#' + row.id;
const contractOf = (name, row) => (name === 'contracts' ? row.id : row.contract_id);

app.post('/api/r/:res', auth, canEdit, (req, res) => {
  const r = getRes(req, res); if (!r) return;
  const name = req.params.res;
  const records = Array.isArray(req.body) ? req.body : [req.body || {}];
  const ids = [];
  try {
    db.exec('BEGIN');
    records.forEach((body, i) => {
      const c = clean(r, body);
      const tag = records.length > 1 ? `Bản ghi ${i + 1}: ` : '';
      for (const f of r.fields) if (f.req && (c[f.k] === null || c[f.k] === undefined)) throw new Error(`${tag}Thiếu thông tin bắt buộc "${f.label}"`);
      if (r.prefix && !c.code) c.code = nextCode(name, r);
      if (r.unique && c[r.unique] && q(`SELECT 1 FROM ${name} WHERE ${r.unique} = ? AND deleted_at IS NULL`).get(c[r.unique]))
        throw new Error(`${tag}${r.fields.find((f) => f.k === r.unique).label} "${c[r.unique]}" đã tồn tại`);
      const keys = Object.keys(c);
      const id = q(`INSERT INTO ${name} (${[...keys, 'created_by', 'created_at', 'updated_at'].join(',')}) VALUES (${[...keys.map(() => '?'), '?'].join(',')}, datetime('now','localtime'), datetime('now','localtime'))`)
        .run(...keys.map((k) => c[k]), req.user.id).lastInsertRowid;
      ids.push(Number(id));
      log(req.user, r.title, label(r, { ...c, id }), `Thêm ${r.title.toLowerCase()} ${label(r, { ...c, id })}`, contractOf(name, { ...c, id }));
    });
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); return res.status(400).json({ error: e.message }); }
  res.json({ ok: true, ids, id: ids[0] });
});

app.put('/api/r/:res/:id', auth, canEdit, (req, res) => {
  const r = getRes(req, res); if (!r) return;
  const name = req.params.res;
  const old = q(`SELECT * FROM ${name} WHERE id = ?`).get(req.params.id);
  if (!old) return res.status(404).json({ error: 'Không tìm thấy bản ghi' });
  const c = clean(r, req.body || {});
  for (const f of r.fields) if (f.req && f.k in c && c[f.k] === null) return res.status(400).json({ error: `Thiếu thông tin bắt buộc "${f.label}"` });
  if (r.unique && c[r.unique] && q(`SELECT 1 FROM ${name} WHERE ${r.unique} = ? AND id <> ? AND deleted_at IS NULL`).get(c[r.unique], old.id))
    return res.status(400).json({ error: `"${c[r.unique]}" đã tồn tại` });
  const keys = Object.keys(c);
  if (keys.length) q(`UPDATE ${name} SET ${keys.map((k) => k + ' = ?').join(', ')}, updated_at = datetime('now','localtime') WHERE id = ?`).run(...keys.map((k) => c[k]), old.id);
  const changes = keys.filter((k) => String(old[k] ?? '') !== String(c[k] ?? '')).map((k) => {
    const f = r.fields.find((x) => x.k === k);
    return f.num || f.type === 'ref' || f.type === 'user' || f.type === 'textarea' ? f.label : `${f.label}: ${old[k] ?? '—'} → ${c[k] ?? '—'}`;
  });
  if (changes.length) log(req.user, r.title, label(r, old), `Cập nhật ${r.title.toLowerCase()} ${label(r, old)} (${changes.join('; ')})`, contractOf(name, old));
  res.json({ ok: true });
});

app.delete('/api/r/:res', auth, canEdit, (req, res) => {
  const r = getRes(req, res); if (!r) return;
  const name = req.params.res;
  for (const id of (req.body && req.body.ids) || []) {
    const row = q(`SELECT * FROM ${name} WHERE id = ? AND deleted_at IS NULL`).get(id);
    if (!row) continue;
    q(`UPDATE ${name} SET deleted_at = datetime('now','localtime') WHERE id = ?`).run(id);
    log(req.user, r.title, label(r, row), `Chuyển ${r.title.toLowerCase()} ${label(r, row)} vào thùng rác`, contractOf(name, row));
  }
  res.json({ ok: true });
});

// ---------- Tài liệu (file đính kèm) ----------
const upload = multer({
  storage: multer.diskStorage({ destination: UPLOAD_DIR, filename: (req, file, cb) => cb(null, Date.now() + '-' + crypto.randomBytes(6).toString('hex')) }),
  limits: { fileSize: MAX_FILE_MB * 1024 * 1024 },
});
app.post('/api/files', auth, canEdit, (req, res) => {
  upload.array('files', 20)(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? `File vượt quá ${MAX_FILE_MB} MB` : err.message });
    const b = req.body || {};
    if (!b.contract_id) { (req.files || []).forEach((f) => fs.rm(f.path, () => {})); return res.status(400).json({ error: 'Cần chọn hợp đồng cho tài liệu' }); }
    for (const f of req.files || []) {
      const name = Buffer.from(f.originalname, 'latin1').toString('utf8');
      q(`INSERT INTO files (contract_id, module, ref_id, category, original_name, stored_name, size, mime, note, uploaded_by, uploaded_at)
        VALUES (?,?,?,?,?,?,?,?,?,?, datetime('now','localtime'))`)
        .run(Number(b.contract_id), b.module || 'Hợp đồng', b.ref_id ? Number(b.ref_id) : null, b.category || 'Khác', name, f.filename, f.size, f.mimetype, b.note || null, req.user.id);
      log(req.user, 'Tài liệu', name, `Tải lên tài liệu "${name}" (${b.category || 'Khác'})`, Number(b.contract_id));
    }
    res.json({ ok: true, count: (req.files || []).length });
  });
});
app.get('/api/files/:id/download', auth, (req, res) => {
  const f = q('SELECT * FROM files WHERE id = ?').get(req.params.id);
  if (!f) return res.status(404).send('Không tìm thấy file');
  const p = path.join(UPLOAD_DIR, f.stored_name);
  if (!fs.existsSync(p)) return res.status(404).send('File không còn trên máy chủ');
  if (req.query.inline) {
    res.setHeader('Content-Type', f.mime || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(f.original_name)}`);
    return res.sendFile(p);
  }
  res.download(p, f.original_name);
});
app.put('/api/files/:id', auth, canEdit, (req, res) => {
  const { category, note } = req.body || {};
  q('UPDATE files SET category = COALESCE(?, category), note = ? WHERE id = ?').run(category || null, note || null, req.params.id);
  res.json({ ok: true });
});
app.delete('/api/files', auth, canEdit, (req, res) => {
  for (const id of (req.body && req.body.ids) || []) {
    const f = q('SELECT * FROM files WHERE id = ? AND deleted_at IS NULL').get(id);
    if (!f) continue;
    q("UPDATE files SET deleted_at = datetime('now','localtime') WHERE id = ?").run(id);
    log(req.user, 'Tài liệu', f.original_name, `Chuyển tài liệu "${f.original_name}" vào thùng rác`, f.contract_id);
  }
  res.json({ ok: true });
});

// ---------- Nhật ký thao tác ----------
app.get('/api/activity', auth, (req, res) => {
  const { contract_id, limit } = req.query;
  const rows = q(`SELECT a.*, u.full_name user_name FROM activity a LEFT JOIN users u ON u.id = a.user_id
    ${contract_id ? 'WHERE a.contract_id = ?' : ''} ORDER BY a.id DESC LIMIT ?`)
    .all(...(contract_id ? [Number(contract_id)] : []), Math.min(Number(limit) || 2000, 10000));
  res.json(rows);
});

// ---------- Thùng rác ----------
app.get('/api/trash', auth, (req, res) => {
  const out = [];
  for (const [name, r] of Object.entries(RESOURCES)) {
    for (const row of q(`SELECT * FROM ${name} WHERE deleted_at IS NOT NULL`).all())
      out.push({ res: name, id: row.id, module: r.title, label: label(r, row), detail: row[r.labelKey] || '', deleted_at: row.deleted_at });
  }
  for (const f of q('SELECT * FROM files WHERE deleted_at IS NOT NULL').all())
    out.push({ res: 'files', id: f.id, module: 'Tài liệu', label: f.original_name, detail: f.category, deleted_at: f.deleted_at });
  res.json(out.sort((a, b) => b.deleted_at.localeCompare(a.deleted_at)));
});
const trashTable = (name) => (name === 'files' ? 'files' : RESOURCES[name] ? name : null);
app.post('/api/trash/restore', auth, canEdit, (req, res) => {
  const items = (req.body && req.body.items) || [];
  for (const it of items) { const t = trashTable(it.res); if (t) q(`UPDATE ${t} SET deleted_at = NULL WHERE id = ?`).run(it.id); }
  log(req.user, 'Thùng rác', '', `Khôi phục ${items.length} bản ghi`);
  res.json({ ok: true });
});
app.delete('/api/trash', auth, adminOnly, (req, res) => {
  const items = (req.body && req.body.items) || [];
  for (const it of items) {
    const t = trashTable(it.res); if (!t) continue;
    if (t === 'files') {
      const f = q('SELECT stored_name FROM files WHERE id = ? AND deleted_at IS NOT NULL').get(it.id);
      if (f) fs.rm(path.join(UPLOAD_DIR, f.stored_name), () => {});
    }
    q(`DELETE FROM ${t} WHERE id = ? AND deleted_at IS NOT NULL`).run(it.id);
  }
  log(req.user, 'Thùng rác', '', `Xóa vĩnh viễn ${items.length} bản ghi`);
  res.json({ ok: true });
});

// ---------- Cấu hình hệ thống ----------
app.put('/api/settings', auth, adminOnly, (req, res) => {
  for (const k of Object.keys(DEFAULT_SETTINGS)) if (k in (req.body || {})) q('INSERT OR REPLACE INTO settings (key, value) VALUES (?,?)').run(k, String(req.body[k]));
  log(req.user, 'Hệ thống', '', 'Cập nhật cấu hình hệ thống');
  res.json({ ok: true });
});

// ---------- Tự động sao lưu ----------
// Mỗi ngày: <thu_muc_sao_luu>/<YYYY-MM-DD>/nextgen.db ; file đính kèm chép vào <thu_muc_sao_luu>/uploads (chỉ chép file mới)
const localDate = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const backupState = { last: null, lastError: null, running: false };
function listBackups() {
  try { return fs.readdirSync(BACKUP_DIR).filter((n) => /^\d{4}-\d{2}-\d{2}$/.test(n) && fs.existsSync(path.join(BACKUP_DIR, n, 'nextgen.db'))).sort().reverse(); }
  catch { return []; }
}
function runBackup(reason) {
  if (backupState.running) throw new Error('Đang sao lưu, vui lòng đợi');
  backupState.running = true;
  try {
    const day = localDate();
    const dayDir = path.join(BACKUP_DIR, day);
    fs.mkdirSync(dayDir, { recursive: true });
    const tmp = path.join(dayDir, 'nextgen.db.tmp');
    fs.rmSync(tmp, { force: true });
    db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
    fs.renameSync(tmp, path.join(dayDir, 'nextgen.db'));
    const upDst = path.join(BACKUP_DIR, 'uploads');
    fs.mkdirSync(upDst, { recursive: true });
    let copied = 0;
    for (const n of fs.readdirSync(UPLOAD_DIR)) {
      const dst = path.join(upDst, n);
      if (!fs.existsSync(dst)) { fs.copyFileSync(path.join(UPLOAD_DIR, n), dst); copied++; }
    }
    const old = listBackups().slice(BACKUP_KEEP);
    old.forEach((n) => fs.rmSync(path.join(BACKUP_DIR, n), { recursive: true, force: true }));
    backupState.last = { day, at: new Date().toISOString(), reason, copied, removed: old.length };
    backupState.lastError = null;
    console.log(`✅ Sao lưu ${day} (${reason}): +${copied} file mới, xóa ${old.length} bản cũ → ${BACKUP_DIR}`);
    return backupState.last;
  } catch (e) {
    backupState.lastError = { at: new Date().toISOString(), message: e.message };
    console.error('❌ Sao lưu thất bại:', e.message);
    throw e;
  } finally { backupState.running = false; }
}
function backupTick() {
  if (new Date().getHours() < BACKUP_HOUR) return;
  if (listBackups()[0] === localDate()) return;
  try { runBackup('tự động'); } catch {}
}
setInterval(backupTick, 10 * 60 * 1000);
setTimeout(backupTick, 5000);
app.get('/api/backup', auth, adminOnly, (req, res) => {
  const list = listBackups();
  res.json({ dir: BACKUP_DIR, keep: BACKUP_KEEP, hour: BACKUP_HOUR, backups: list, state: backupState, today_done: list[0] === localDate() });
});
app.post('/api/backup', auth, adminOnly, (req, res) => {
  try { const r = runBackup('thủ công bởi ' + req.user.full_name); log(req.user, 'Hệ thống', '', 'Sao lưu dữ liệu thủ công'); res.json(r); }
  catch (e) { res.status(500).json({ error: 'Sao lưu thất bại: ' + e.message }); }
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Không tìm thấy' }));
app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => {
  console.log(`NextGen - Quản lý hợp đồng đang chạy tại http://localhost:${PORT}`);
  console.log(`Dữ liệu lưu tại: ${DATA_DIR}`);
  console.log(`Sao lưu tự động mỗi ngày (sau ${BACKUP_HOUR}h) vào: ${BACKUP_DIR}, giữ ${BACKUP_KEEP} bản gần nhất`);
});
