/* Bản demo: giả lập máy chủ ngay trong trình duyệt (lưu localStorage). Không dùng cho bản chạy thật. */
(function () {
  const KEY = 'ng_demo_v4';
  const { RESOURCES, DEFAULT_CATALOGS, DEFAULT_SETTINGS } = window.NG_SCHEMA;
  const now = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 19).replace('T', ' '); };
  const blobs = {};
  function fresh() {
    const s = window.NG_SEED();
    const db = Object.assign({ catalogs: [], settings: Object.assign({}, DEFAULT_SETTINGS), session: null, seq: 1000 }, s);
    let cid = 0; for (const [g, list] of Object.entries(DEFAULT_CATALOGS)) list.forEach((v, i) => db.catalogs.push({ id: ++cid, grp: g, value: v, sort: i + 1, active: 'Có' }));
    for (const k of Object.keys(RESOURCES)) (db[k] = db[k] || []).forEach((r) => { r.deleted_at = null; r.updated_at = r.updated_at || r.created_at || now(); });
    db.files.forEach((f) => (f.deleted_at = null));
    return db;
  }
  let db; try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = null; }
  if (!db) db = fresh();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} };
  const err = (status, msg) => { const e = new Error(msg); e.status = status; throw e; };
  const pub = (u) => { const { pw, ...r } = u; return r; };
  const me = () => db.users.find((u) => u.id === db.session && u.status === 'active');
  const log = (module, record, action, cid) => db.activity.push({ id: ++db.seq, contract_id: cid || null, user_id: me().id, module, record, action, at: now() });
  const label = (r, row) => row.code || row[r.labelKey] || '#' + row.id;
  const nextCode = (name, r) => { const pre = `${r.prefix}${new Date().getFullYear()}-`; const n = db[name].filter((x) => String(x.code || '').startsWith(pre)).map((x) => Number(x.code.slice(pre.length))).reduce((a, b) => Math.max(a, b), 0) + 1; return pre + String(n).padStart(4, '0'); };
  const clean = (r, body) => { const o = {}; for (const f of r.fields) { if (!(f.k in body)) continue; let v = body[f.k]; if (v === '' || v === undefined) v = null;
    if (v !== null && f.type === 'money') v = Number(String(v).replace(/[^\d-]/g, '')) || 0; else if (v !== null && f.num) v = Number(String(v).replace(',', '.')) || 0; else if (v !== null && (f.type === 'ref' || f.type === 'user')) v = Number(v) || null; o[f.k] = v; } return o; };

  async function handle(method, url, body) {
    const [path, qs] = url.split('?'); const p = new URLSearchParams(qs || ''); let m;
    if (path === '/api/auth/register') {
      if (!body.username || !body.full_name || !body.password) err(400, 'Vui lòng nhập đủ thông tin');
      if (db.users.some((u) => u.username.toLowerCase() === body.username.toLowerCase())) err(400, 'Tên đăng nhập đã tồn tại');
      db.users.push({ id: ++db.seq, username: body.username, full_name: body.full_name, email: body.email, department: body.department, role: 'member', status: 'pending', created_at: now(), pw: body.password });
      return { ok: true, message: 'Đăng ký thành công. Tài khoản cần quản trị viên duyệt. (Demo: đăng nhập admin để duyệt)' };
    }
    if (path === '/api/auth/login') {
      const u = db.users.find((x) => x.username.toLowerCase() === String(body.username).toLowerCase());
      if (!u || u.pw !== body.password) err(401, 'Sai tên đăng nhập hoặc mật khẩu');
      if (u.status === 'pending') err(403, 'Tài khoản đang chờ quản trị viên duyệt'); if (u.status === 'disabled') err(403, 'Tài khoản đã bị khóa');
      db.session = u.id; return { user: pub(u) };
    }
    if (path === '/api/auth/logout') { db.session = null; return { ok: true }; }
    const u = me(); if (!u) err(401, 'Vui lòng đăng nhập');
    const isAdmin = u.role === 'admin'; const canEdit = u.role !== 'viewer';
    if (path === '/api/auth/me') return { user: pub(u) };
    if (path === '/api/auth/password') { if (body.old_password !== u.pw) err(400, 'Mật khẩu hiện tại không đúng'); u.pw = body.new_password; return { ok: true }; }
    if (path === '/api/data') {
      const out = {}; for (const k of Object.keys(RESOURCES)) out[k] = db[k].filter((r) => !r.deleted_at);
      out.files = db.files.filter((f) => !f.deleted_at); out.users = db.users.filter((x) => isAdmin || x.status !== 'pending').map(pub); out.settings = db.settings; return out;
    }
    if (path === '/api/users' && method === 'POST') { if (db.users.some((x) => x.username === body.username)) err(400, 'Tên đăng nhập đã tồn tại'); db.users.push({ id: ++db.seq, ...body, pw: body.password, status: 'active', created_at: now() }); return { ok: true }; }
    if ((m = path.match(/^\/api\/users\/(\d+)$/))) {
      const t = db.users.find((x) => x.id === Number(m[1]));
      if (method === 'DELETE') { db.users = db.users.filter((x) => x !== t); return { ok: true }; }
      ['role', 'status', 'full_name', 'email', 'department', 'phone'].forEach((k) => { if (body[k] !== undefined) t[k] = body[k]; }); if (body.new_password) t.pw = body.new_password; return pub(t);
    }
    if ((m = path.match(/^\/api\/r\/(\w+)(?:\/(\d+))?$/))) {
      const name = m[1]; const r = RESOURCES[name]; if (!r) err(404, 'Không tìm thấy');
      if (!canEdit || (r.adminWrite && !isAdmin)) err(403, 'Bạn không có quyền thực hiện');
      if (method === 'POST') {
        const ids = []; const list = Array.isArray(body) ? body : [body];
        const prepared = list.map((b, i) => { const c = clean(r, b); const tag = list.length > 1 ? `Bản ghi ${i + 1}: ` : '';
          for (const f of r.fields) if (f.req && (c[f.k] === null || c[f.k] === undefined)) err(400, `${tag}Thiếu thông tin bắt buộc "${f.label}"`);
          if (r.unique && c[r.unique] && db[name].some((x) => !x.deleted_at && x[r.unique] === c[r.unique])) err(400, `${tag}"${c[r.unique]}" đã tồn tại`); return c; });
        for (const c of prepared) { if (r.prefix && !c.code) c.code = nextCode(name, r); const row = { id: ++db.seq, ...c, created_by: u.id, created_at: now(), updated_at: now(), deleted_at: null }; db[name].push(row); ids.push(row.id); log(r.title, label(r, row), `Thêm ${r.title.toLowerCase()} ${label(r, row)}`, name === 'contracts' ? row.id : row.contract_id); }
        return { ok: true, ids, id: ids[0] };
      }
      if (method === 'PUT') { const row = db[name].find((x) => x.id === Number(m[2])); const c = clean(r, body); Object.assign(row, c, { updated_at: now() }); log(r.title, label(r, row), `Cập nhật ${r.title.toLowerCase()} ${label(r, row)}`, name === 'contracts' ? row.id : row.contract_id); return { ok: true }; }
      if (method === 'DELETE') { for (const id of body.ids || []) { const row = db[name].find((x) => x.id === Number(id)); if (row) { row.deleted_at = now(); log(r.title, label(r, row), `Chuyển ${r.title.toLowerCase()} ${label(r, row)} vào thùng rác`, name === 'contracts' ? row.id : row.contract_id); } } return { ok: true }; }
    }
    if (path === '/api/files' && method === 'POST') {
      const cid = Number(body.get('contract_id'));
      for (const f of body.getAll('files')) { const id = ++db.seq; blobs[id] = URL.createObjectURL(f); db.files.push({ id, contract_id: cid, module: body.get('module') || 'Hợp đồng', ref_id: body.get('ref_id') || null, category: body.get('category') || 'Khác', original_name: f.name, size: f.size, mime: f.type, note: body.get('note') || '', uploaded_by: u.id, uploaded_at: now(), deleted_at: null }); log('Tài liệu', f.name, `Tải lên tài liệu "${f.name}"`, cid); }
      return { ok: true };
    }
    if (path === '/api/files' && method === 'DELETE') { for (const id of body.ids || []) { const f = db.files.find((x) => x.id === Number(id)); if (f) { f.deleted_at = now(); log('Tài liệu', f.original_name, `Chuyển tài liệu "${f.original_name}" vào thùng rác`, f.contract_id); } } return { ok: true }; }
    if ((m = path.match(/^\/api\/files\/(\d+)$/))) { const f = db.files.find((x) => x.id === Number(m[1])); if (body.category) f.category = body.category; f.note = body.note; return { ok: true }; }
    if (path === '/api/activity') { const cid = p.get('contract_id'); return db.activity.filter((a) => !cid || Number(a.contract_id) === Number(cid)).slice().reverse().slice(0, Number(p.get('limit')) || 2000).map((a) => ({ ...a, user_name: (db.users.find((x) => x.id === a.user_id) || {}).full_name })); }
    if (path === '/api/trash') {
      if (method === 'GET') { const out = []; for (const [name, r] of Object.entries(RESOURCES)) db[name].filter((x) => x.deleted_at).forEach((row) => out.push({ res: name, id: row.id, module: r.title, label: label(r, row), detail: row[r.labelKey] || '', deleted_at: row.deleted_at }));
        db.files.filter((f) => f.deleted_at).forEach((f) => out.push({ res: 'files', id: f.id, module: 'Tài liệu', label: f.original_name, detail: f.category, deleted_at: f.deleted_at })); return out.sort((a, b) => b.deleted_at.localeCompare(a.deleted_at)); }
      if (method === 'DELETE') { for (const it of body.items || []) db[it.res] = db[it.res].filter((x) => !(x.id === it.id && x.deleted_at)); return { ok: true }; }
    }
    if (path === '/api/trash/restore') { for (const it of body.items || []) { const row = db[it.res].find((x) => x.id === it.id); if (row) row.deleted_at = null; } log('Thùng rác', '', `Khôi phục ${(body.items || []).length} bản ghi`); return { ok: true }; }
    if (path === '/api/settings') { Object.assign(db.settings, body); return { ok: true }; }
    if (path === '/api/backup') {
      const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
      if (!db.backups) db.backups = [day(-3), day(-2), day(-1)];
      if (method === 'POST') { if (!db.backups.includes(day(0))) db.backups.push(day(0)); return { copied: 0 }; }
      return { dir: 'E:/SaoLuu/NextGen (ví dụ)', keep: 30, hour: 12, backups: db.backups.slice().sort().reverse(), state: {}, today_done: db.backups.includes(day(0)) };
    }
    err(404, 'Không tìm thấy');
  }
  window.NG_MOCK = {
    async request(method, url, body) { const r = await handle(method, url, body || {}); save(); return JSON.parse(JSON.stringify(r)); },
    fileUrl: (fid) => blobs[fid] || 'data:text/plain;charset=utf-8,' + encodeURIComponent('Bản demo: file mẫu không có nội dung thật. Ở bản chạy thật, file bạn tải lên sẽ được mở/tải về nguyên vẹn.'),
    banner: () => '<div class="demo-banner">Bản demo xem thử: dữ liệu mẫu (tên công ty là giả định), chỉ lưu trên trình duyệt của bạn. <a href="#" onclick="localStorage.removeItem(\'' + KEY + '\');location.reload();return false">Khôi phục dữ liệu mẫu</a></div>',
  };
})();
