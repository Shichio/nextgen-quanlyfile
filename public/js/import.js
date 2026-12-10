// ================= NHẬP DỮ LIỆU TỪ FILE EXCEL (.xlsx) =================
// Đọc file .xlsx ngay trong trình duyệt, không cần thư viện ngoài.

async function unzipEntries(buf) {
  const dv = new DataView(buf); const u8 = new Uint8Array(buf);
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('File không phải định dạng .xlsx. Nếu là file .xls cũ, hãy mở bằng Excel và lưu lại thành .xlsx.');
  const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder(); const out = {};
  for (let n = 0; n < count; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true); const csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true); const xlen = dv.getUint16(p + 30, true); const clen = dv.getUint16(p + 32, true);
    const loc = dv.getUint32(p + 42, true); const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
    out[name] = { method, csize, loc };
    p += 46 + nlen + xlen + clen;
  }
  const read = async (name) => {
    const e = out[name]; if (!e) return null;
    const start = e.loc + 30 + dv.getUint16(e.loc + 26, true) + dv.getUint16(e.loc + 28, true);
    const data = u8.subarray(start, start + e.csize);
    if (e.method === 0) return dec.decode(data);
    if (e.method !== 8) throw new Error('File Excel dùng kiểu nén không hỗ trợ');
    if (typeof DecompressionStream === 'undefined') throw new Error('Trình duyệt quá cũ, hãy dùng Chrome, Edge hoặc Firefox bản mới');
    const ds = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return await new Response(ds).text();
  };
  return { names: Object.keys(out), read };
}

// Trả về mảng các dòng; mỗi dòng là mảng ô (số hoặc chữ)
async function readXlsx(file) {
  const z = await unzipEntries(await file.arrayBuffer());
  const xml = (s) => new DOMParser().parseFromString(s, 'application/xml');
  const tags = (el, t) => Array.from(el.getElementsByTagName(t));
  const shared = [];
  const ss = await z.read('xl/sharedStrings.xml');
  if (ss) for (const si of tags(xml(ss), 'si')) shared.push(tags(si, 't').map((t) => t.textContent).join(''));
  let sheetPath = 'xl/worksheets/sheet1.xml';
  const wb = await z.read('xl/workbook.xml'); const rels = await z.read('xl/_rels/workbook.xml.rels');
  if (wb && rels) {
    const first = tags(xml(wb), 'sheet')[0];
    const rid = first && (first.getAttribute('r:id') || first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
    const rel = tags(xml(rels), 'Relationship').find((r) => r.getAttribute('Id') === rid);
    if (rel) { const t = rel.getAttribute('Target').replace(/^\//, ''); sheetPath = t.startsWith('xl/') ? t : 'xl/' + t; }
  }
  const sx = await z.read(sheetPath);
  if (!sx) throw new Error('Không đọc được trang tính đầu tiên trong file');
  const colIdx = (ref) => { const m = /^([A-Z]+)/.exec(ref || ''); let n = 0; for (const ch of m ? m[1] : 'A') n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  const rows = [];
  for (const row of tags(xml(sx), 'row')) {
    const r = Number(row.getAttribute('r')) - 1; const arr = [];
    for (const c of tags(row, 'c')) {
      const t = c.getAttribute('t'); const v = tags(c, 'v')[0]; let val = '';
      if (t === 's') val = shared[Number(v && v.textContent)] ?? '';
      else if (t === 'inlineStr') val = tags(c, 't').map((x) => x.textContent).join('');
      else if (t === 'str' || t === 'e') val = v ? v.textContent : '';
      else if (t === 'b') val = v && v.textContent === '1' ? 'TRUE' : 'FALSE';
      else if (v && v.textContent !== '') val = Number(v.textContent);
      arr[colIdx(c.getAttribute('r'))] = val;
    }
    rows[r >= 0 ? r : rows.length] = arr;
  }
  return Array.from(rows, (r) => Array.from(r || [], (v) => (v === undefined ? '' : v)));
}

// ---------- Chuyển đổi giá trị ô ----------
const IMP = {
  key: (s) => norm(String(s).replace(/\*/g, '')).replace(/\(kh\)/g, '(ke hoach)').replace(/\s+/g, ' ').trim(),
  date(v) {
    if (v === '' || v === null || v === undefined) return { v: '' };
    if (typeof v === 'number') { if (v < 1 || v > 80000) return { err: 'ngày không hợp lệ' }; return { v: new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5).toISOString().slice(0, 10) }; }
    const s = String(v).trim(); let m;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) return IMP.ymd(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/.exec(s))) return IMP.ymd(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
    return { err: `"${s}" không phải ngày (ghi dạng dd/mm/yyyy)` };
  },
  ymd(y, mo, d) {
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return { err: `ngày ${d}/${mo}/${y} không tồn tại` };
    return { v: dt.toISOString().slice(0, 10) };
  },
  num(v, money) {
    if (v === '' || v === null || v === undefined) return { v: '' };
    if (typeof v === 'number') return { v };
    let s = String(v).trim().replace(/\s|đ|VND|USD|EUR|%/gi, '');
    if (money) s = s.replace(/[.,](?=\d{3}(\D|$))/g, '');
    else if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(',', '.');
    const n = Number(s);
    return isFinite(n) && s !== '' ? { v: n } : { err: `"${v}" không phải số` };
  },
};

// fields: [{ k, label, aliases, type: 'text'|'date'|'num'|'money'|'pct'|'user'|'partner'|'choice', choices, req }]
function parseImport(rows, fields) {
  const alias = {};
  for (const f of fields) for (const a of [f.label, ...(f.aliases || [])]) alias[IMP.key(a)] = f;
  let hi = -1; let map = [];
  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const m = (rows[i] || []).map((h) => alias[IMP.key(h)] || null);
    if (m.filter(Boolean).length >= 2) { hi = i; map = m; break; }
  }
  if (hi < 0) throw new Error(`Không tìm thấy dòng tiêu đề cột. Dòng tiêu đề cần có các cột như: ${fields.slice(0, 4).map((f) => f.label).join(', ')}... Bạn nên tải file mẫu về để điền.`);
  const used = fields.filter((f) => map.includes(f));
  const missing = fields.filter((f) => f.reqCol && !map.includes(f));
  if (missing.length) throw new Error(`File thiếu cột bắt buộc: ${missing.map((f) => f.label).join(', ')}`);
  const out = [];
  for (let i = hi + 1; i < rows.length; i++) {
    const row = rows[i] || [];
    if (!row.some((v) => String(v).trim() !== '')) continue;
    const raw = {}; map.forEach((f, j) => { if (f && raw[f.k] === undefined) raw[f.k] = row[j] ?? ''; });
    out.push({ line: i + 1, raw });
  }
  // cột % ghi dạng 0,7 (định dạng phần trăm của Excel) thì đổi thành 70
  for (const f of used.filter((x) => x.type === 'pct')) {
    const nums = out.map((r) => r.raw[f.k]).filter((v) => typeof v === 'number');
    if (nums.length && nums.every((v) => v >= 0 && v <= 1) && nums.some((v) => v > 0)) out.forEach((r) => { if (typeof r.raw[f.k] === 'number') r.raw[f.k] *= 100; });
  }
  for (const r of out) {
    r.rec = {}; r.errs = []; r.notes = [];
    for (const f of used) {
      const v = r.raw[f.k]; const s = String(v ?? '').trim(); let res = { v: s };
      if (f.type === 'date') res = IMP.date(v);
      else if (f.type === 'num' || f.type === 'money' || f.type === 'pct') res = IMP.num(v, f.type === 'money');
      else if (f.type === 'user' && s) {
        const u = D.users.find((x) => norm(x.full_name) === norm(s) || norm(x.username) === norm(s));
        res = u ? { v: u.id } : { v: '', note: `không có người dùng "${s}" trên website, để trống người phụ trách` };
      } else if (f.type === 'partner' && s) {
        const p = D.partners.find((x) => norm(x.name) === norm(s) || (x.code && norm(x.code) === norm(s)));
        res = p ? { v: p.id } : { v: s, newPartner: true };
      } else if (f.type === 'choice' && s) {
        const ch = f.choices().find((c) => norm(c) === norm(s));
        res = ch ? { v: ch } : { err: `"${s}" không có trong danh sách (${f.choices().join(', ')})` };
      }
      if (f.type === 'pct' && res.v !== '' && res.v !== undefined && (res.v < 0 || res.v > 100)) res = { err: 'phải từ 0 đến 100' };
      if (res.note) r.notes.push(res.note);
      if (res.err) r.errs.push(`${f.label}: ${res.err}`);
      else if (res.v !== '' && res.v !== undefined) r.rec[f.k] = res.v;
      if (res.newPartner) r.newPartner = s;
    }
  }
  return { rows: out, cols: used };
}

// Hộp thoại nhập: chọn file → xem trước → lưu
function openImport(cfg) {
  const m = modal(`<div class="m-head"><h2>${ic('upload')} ${esc(cfg.title)}</h2><button class="ib" data-close style="margin-left:auto">${ic('x')}</button></div>
    <div class="m-body imp-body">
      <div class="imp-steps"><b>1.</b> Tải file mẫu, điền dữ liệu (hoặc dùng file đã xuất từ nút Xuất Excel). <b>2.</b> Chọn file để xem trước. <b>3.</b> Kiểm tra rồi bấm Nhập.</div>
      <div class="imp-pick"><button class="btn" id="impTpl">${ic('download')}Tải file mẫu</button>
        <label class="drop" id="impDrop">${ic('sheet')}<b>Kéo thả file .xlsx vào đây hoặc bấm để chọn</b><small>${esc(cfg.hint || '')}</small><input type="file" accept=".xlsx" hidden></label></div>
      <div id="impPrev"></div>
    </div>
    <div class="m-foot"><button class="btn" data-close>Hủy</button><button class="btn primary" id="impGo" disabled>Nhập dữ liệu</button></div>`, { wide: true, cls: 'imp' });
  const el = m.el; const input = $('input[type=file]', el); const drop = $('#impDrop', el);
  $('#impTpl', el).onclick = () => exportXlsx(cfg.templateName, cfg.templateTitle, cfg.fields.filter((f) => !f.noTemplate).map((f) => f.label + (f.req ? ' *' : '')), cfg.sample || []);
  let plan = null;
  const handle = async (file) => {
    if (!file) return;
    const prev = $('#impPrev', el); prev.innerHTML = '<p class="muted">Đang đọc file…</p>'; $('#impGo', el).disabled = true; plan = null;
    try {
      const rows = await readXlsx(file);
      const p = parseImport(rows, cfg.fields);
      for (const r of p.rows) cfg.check(r);
      plan = p;
      const ok = p.rows.filter((r) => !r.errs.length && r.act !== 'skip');
      const nNew = ok.filter((r) => r.act === 'new').length; const nUpd = ok.filter((r) => r.act === 'update').length;
      const nErr = p.rows.filter((r) => r.errs.length).length; const nSkip = p.rows.filter((r) => !r.errs.length && r.act === 'skip').length;
      const newPartners = [...new Set(ok.map((r) => r.newPartner).filter(Boolean))];
      const tag = (r) => (r.errs.length ? '<span class="chip t-red">Lỗi</span>' : r.act === 'new' ? '<span class="chip t-green">Thêm mới</span>' : r.act === 'update' ? '<span class="chip t-blue">Cập nhật</span>' : '<span class="chip t-gray">Bỏ qua</span>');
      const show = (f, r) => { const v = r.rec[f.k]; if (v === undefined) return r.raw[f.k] !== undefined && r.raw[f.k] !== '' ? `<s class="muted">${esc(r.raw[f.k])}</s>` : ''; if (f.type === 'date') return fmtDate(v); if (f.type === 'user') return esc((M.user[v] || {}).full_name || ''); if (f.type === 'partner') return esc(typeof v === 'number' ? (M.partner[v] || {}).name : v + ' (mới)'); if (f.type === 'money') return fmtNum(v); if (f.type === 'pct') return Math.round(v) + '%'; return esc(v); };
      prev.innerHTML = `<div class="imp-sum"><span>File <b>${esc(file.name)}</b>: ${p.rows.length} dòng dữ liệu</span>${nNew ? `<span class="chip t-green">${nNew} thêm mới</span>` : ''}${nUpd ? `<span class="chip t-blue">${nUpd} cập nhật</span>` : ''}${nSkip ? `<span class="chip t-gray">${nSkip} bỏ qua</span>` : ''}${nErr ? `<span class="chip t-red">${nErr} dòng lỗi (sẽ không nhập)</span>` : ''}</div>
        ${newPartners.length ? `<p class="small">Sẽ tạo thêm ${newPartners.length} đối tác mới: <b>${newPartners.map(esc).join(', ')}</b></p>` : ''}
        <div class="table-wrap imp-tbl"><table class="dt"><thead><tr><th>Dòng</th><th>Kết quả</th><th>Ghi chú kiểm tra</th>${p.cols.map((f) => `<th>${esc(f.label)}</th>`).join('')}</tr></thead><tbody>
        ${p.rows.slice(0, 300).map((r) => `<tr class="${r.errs.length ? 'imp-err' : ''}"><td>${r.line}</td><td>${tag(r)}</td><td class="${r.errs.length ? 'bad' : 'muted'} small imp-note">${esc([...r.errs, ...r.notes].join('; '))}</td>${p.cols.map((f) => `<td>${show(f, r)}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="99" class="empty">File không có dòng dữ liệu nào bên dưới dòng tiêu đề</td></tr>'}
        </tbody></table></div>${p.rows.length > 300 ? `<p class="muted small">Chỉ hiển thị 300 dòng đầu.</p>` : ''}`;
      $('#impGo', el).disabled = !ok.length;
      $('#impGo', el).textContent = ok.length ? `Nhập ${ok.length} dòng` : 'Không có dòng hợp lệ';
    } catch (e) { prev.innerHTML = `<div class="msg err">${esc(e.message)}</div>`; }
  };
  input.onchange = () => handle(input.files[0]);
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove('over'); handle(e.dataTransfer.files[0]); };
  $('#impGo', el).onclick = async () => {
    if (!plan) return;
    const ok = plan.rows.filter((r) => !r.errs.length && r.act !== 'skip');
    const b = $('#impGo', el); b.disabled = true; b.textContent = 'Đang nhập…';
    try {
      const n = await cfg.save(ok);
      m.close(); toast(`Đã nhập ${n} dòng từ Excel`); await loadData(); route();
    } catch (e) { toast(e.message, true); b.disabled = false; b.textContent = `Nhập ${ok.length} dòng`; }
  };
}

// ---------- Nhập bảng tiến độ của một hợp đồng ----------
function importMilestones(c) {
  const fields = [
    { k: 'title', label: 'Hạng mục / công việc', aliases: ['Hạng mục', 'Công việc', 'Tên mốc', 'Tên hạng mục', 'Nội dung'], type: 'text', req: true, reqCol: true },
    { k: 'owner_id', label: 'Người phụ trách', aliases: ['Phụ trách'], type: 'user' },
    { k: 'start_date', label: 'Bắt đầu (KH)', aliases: ['Bắt đầu (kế hoạch)', 'Bắt đầu', 'Ngày bắt đầu', 'Từ ngày'], type: 'date' },
    { k: 'due_date', label: 'Hoàn thành (KH)', aliases: ['Hoàn thành (kế hoạch)', 'Hạn hoàn thành', 'Hạn', 'Kết thúc', 'Ngày kết thúc', 'Đến ngày'], type: 'date' },
    { k: 'done_at', label: 'Hoàn thành thực tế', aliases: ['Ngày hoàn thành thực tế', 'Ngày hoàn thành', 'Thực tế'], type: 'date' },
    { k: 'percent', label: '% hoàn thành', aliases: ['%', 'Tiến độ', 'Tiến độ (%)', 'Phần trăm', 'Hoàn thành (%)'], type: 'pct' },
    { k: 'weight', label: 'Tỷ trọng', type: 'num' },
    { k: 'notes', label: 'Ghi chú', type: 'text' },
  ];
  const existing = D.milestones.filter((x) => x._c === c);
  const seen = new Set();
  openImport({
    title: `Nhập bảng tiến độ từ Excel – ${c.code || c.contract_no}`, fields,
    hint: 'Nhận file mẫu hoặc file xuất từ nút Xuất Excel của bảng tiến độ. Hạng mục trùng tên sẽ được cập nhật.',
    templateName: 'Mau-nhap-tien-do', templateTitle: 'MẪU NHẬP BẢNG TIẾN ĐỘ – điền từ dòng 5, cột có dấu * là bắt buộc, ngày ghi dạng dd/mm/yyyy, % ghi số từ 0 đến 100',
    sample: [['Ký hợp đồng', '', '01/01/2027', '05/01/2027', '', 0, '', ''], ['Giao hàng đợt 1', '', '06/01/2027', '28/02/2027', '', 0, '', '']],
    check(r) {
      const t = r.rec.title;
      if (!t) { r.errs.push('Thiếu tên hạng mục'); return; }
      if (norm(t) === 'tien do chung') { r.act = 'skip'; r.notes.push('dòng tổng, bỏ qua'); return; }
      if (seen.has(norm(t))) { r.act = 'skip'; r.notes.push('trùng tên với dòng phía trên'); return; }
      seen.add(norm(t));
      if (r.rec.start_date && r.rec.due_date && r.rec.start_date > r.rec.due_date) r.errs.push('Ngày bắt đầu sau ngày hoàn thành kế hoạch');
      const old = existing.find((x) => norm(x.title) === norm(t));
      r.act = old ? 'update' : 'new'; r.old = old;
      const rec = r.rec;
      if (rec.done_at) { rec.done = 1; rec.percent = 100; }
      else if (rec.percent !== undefined) { rec.percent = Math.round(rec.percent); rec.done = rec.percent >= 100 ? 1 : 0; if (rec.done) rec.done_at = today(); else if (old && old.done_at) rec.done_at = ''; }
    },
    async save(rows) {
      const add = rows.filter((r) => r.act === 'new').map((r) => ({ contract_id: c.id, done: 0, ...r.rec }));
      if (add.length) await api('POST', '/api/r/milestones', add);
      for (const r of rows.filter((x) => x.act === 'update')) await api('PUT', `/api/r/milestones/${r.old.id}`, r.rec);
      return rows.length;
    },
  });
}

// ---------- Nhập danh sách hợp đồng ----------
function importContracts() {
  const F = (k) => RESOURCES.contracts.fields.find((f) => f.k === k);
  const fields = [
    { k: 'code', label: 'Mã hợp đồng', type: 'text' },
    { k: 'contract_no', label: 'Số hợp đồng', type: 'text', req: true, reqCol: true },
    { k: 'title', label: 'Tên hợp đồng', type: 'text', req: true, reqCol: true },
    { k: 'type', label: 'Loại hợp đồng', type: 'choice', choices: () => catVals('Loại hợp đồng'), req: true },
    { k: 'partner_id', label: 'Đối tác', aliases: ['Tên đối tác', 'Khách hàng', 'Mã đối tác'], type: 'partner', req: true },
    { k: 'project', label: 'Dự án / Công trình', aliases: ['Dự án', 'Công trình'], type: 'text' },
    { k: 'department', label: 'Bộ phận', type: 'choice', choices: () => catVals('Bộ phận') },
    { k: 'owner_id', label: 'Người phụ trách', type: 'user' },
    { k: 'sign_date', label: 'Ngày ký', type: 'date' },
    { k: 'start_date', label: 'Ngày bắt đầu', type: 'date', req: true },
    { k: 'end_date', label: 'Ngày hết hạn', aliases: ['Ngày kết thúc', 'Ngày hết hạn gốc'], type: 'date', req: true },
    { k: 'value', label: 'Giá trị hợp đồng', aliases: ['Giá trị', 'Giá trị gốc'], type: 'money', req: true },
    { k: 'currency', label: 'Tiền tệ', type: 'choice', choices: () => F('currency').opts },
    { k: 'status', label: 'Trạng thái hợp đồng', aliases: ['Trạng thái'], type: 'choice', choices: () => CONTRACT_STATUSES },
    { k: 'doc_status', label: 'Tình trạng hồ sơ', type: 'choice', choices: () => catVals('Tình trạng hồ sơ') },
    { k: 'notes', label: 'Ghi chú', type: 'text' },
  ];
  // File xuất từ danh sách có cột "Trạng thái" dạng Sắp hết hạn/Đã hết hạn: không phải trạng thái gốc nên bỏ qua
  const stF = fields.find((f) => f.k === 'status'); const choices = stF.choices;
  stF.choices = () => [...choices(), 'Sắp hết hạn', 'Đã hết hạn'];
  const seen = new Set();
  openImport({
    title: 'Nhập danh sách hợp đồng từ Excel', fields,
    hint: 'Số hợp đồng đã có trên hệ thống sẽ được bỏ qua. Đối tác chưa có sẽ được tạo mới.',
    templateName: 'Mau-nhap-hop-dong', templateTitle: 'MẪU NHẬP HỢP ĐỒNG – điền từ dòng 5, cột có dấu * là bắt buộc, ngày ghi dạng dd/mm/yyyy, giá trị ghi số',
    sample: [['', '001/2027/HĐ-NG', 'Cung cấp vật tư mẫu', catVals('Loại hợp đồng')[0] || 'Vật tư', 'Công ty mẫu', '', '', me.full_name, '02/01/2027', '05/01/2027', '30/06/2027', 1000000000, 'VND', 'Dự thảo', '', 'Dòng ví dụ, xóa trước khi nhập']],
    check(r) {
      const rec = r.rec;
      if (rec.status === 'Sắp hết hạn' || rec.status === 'Đã hết hạn') { delete rec.status; r.notes.push('trạng thái tự tính, không nhập'); }
      if (!rec.owner_id && !r.errs.some((e) => e.startsWith('Người phụ trách'))) rec.owner_id = me.id;
      if (!rec.currency) rec.currency = 'VND';
      if (!rec.status) rec.status = 'Dự thảo';
      if (rec.contract_no && D.contracts.some((x) => norm(x.contract_no) === norm(rec.contract_no))) { r.act = 'skip'; r.notes.push('số hợp đồng đã có'); r.errs = []; return; }
      if (rec.contract_no && seen.has(norm(rec.contract_no))) { r.act = 'skip'; r.notes.push('trùng số hợp đồng với dòng phía trên'); return; }
      if (rec.contract_no) seen.add(norm(rec.contract_no));
      for (const f of fields) if (f.req && (rec[f.k] === undefined || rec[f.k] === '') && !r.errs.some((e) => e.startsWith(f.label))) r.errs.push(`Thiếu ${f.label}`);
      if (rec.start_date && rec.end_date && rec.start_date > rec.end_date) r.errs.push('Ngày bắt đầu sau ngày hết hạn');
      if (rec.code && D.contracts.some((x) => x.code && norm(x.code) === norm(rec.code))) { r.notes.push(`mã ${rec.code} đã dùng, sẽ tự sinh mã mới`); delete rec.code; }
      r.act = 'new';
    },
    async save(rows) {
      const names = [...new Set(rows.map((r) => r.newPartner).filter(Boolean))];
      const pid = {};
      if (names.length) {
        const res = await api('POST', '/api/r/partners', names.map((name) => ({ name, kind: 'Khách hàng', status: 'Đang hợp tác' })));
        names.forEach((n, i) => (pid[n] = res.ids[i]));
      }
      const recs = rows.map((r) => ({ ...r.rec, partner_id: r.newPartner ? pid[r.newPartner] : r.rec.partner_id }));
      await api('POST', '/api/r/contracts', recs);
      return recs.length;
    },
  });
}
