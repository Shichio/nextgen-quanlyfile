/* NextGen – phần lõi giao diện: API, tiện ích, biểu tượng, bảng dữ liệu, form, biểu đồ, xuất Excel/PDF */
'use strict';
const { RESOURCES, CONTRACT_STATUSES } = window.NG_SCHEMA;
const MOCK = window.NG_MOCK;

// ---------- API ----------
async function api(method, url, body) {
  if (MOCK) return MOCK.request(method, url, body);
  const opt = { method, headers: {} };
  if (body instanceof FormData) opt.body = body;
  else if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  const r = await fetch(url, opt);
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(data.error || 'Có lỗi xảy ra'); e.status = r.status; throw e; }
  return data;
}
const fileUrl = (id, inline) => (MOCK ? MOCK.fileUrl(id) : `/api/files/${id}/download${inline ? '?inline=1' : ''}`);

// ---------- Tiện ích ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const localISO = (d = new Date()) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const today = () => localISO();
const addDays = (iso, n) => localISO(new Date(new Date(iso + 'T00:00:00').getTime() + n * 864e5));
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
const fmtDate = (d) => (d ? String(d).slice(0, 10).split('-').reverse().join('/') : '');
const fmtDT = (d) => (d ? fmtDate(d) + ' ' + String(d).slice(11, 16) : '');
const fmtNum = (v) => Number(v || 0).toLocaleString('vi-VN');
const fmtMoney = (v, cur) => (v === null || v === undefined || v === '' ? '' : fmtNum(Math.round(v)) + (cur && cur !== 'VND' ? ' ' + cur : ' đ'));
const fmtShort = (v) => {
  const a = Math.abs(v || 0);
  if (a >= 1e9) return (v / 1e9).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + ' tỷ';
  if (a >= 1e6) return (v / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tr';
  return fmtNum(v);
};
const fmtSize = (b) => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round((b || 0) / 1024)) + ' KB');
const sum = (arr, f) => arr.reduce((s, x) => s + (Number(typeof f === 'function' ? f(x) : f === undefined ? x : x[f]) || 0), 0);
const groupBy = (arr, f) => arr.reduce((m, x) => { const k = f(x); (m[k] = m[k] || []).push(x); return m; }, {});
const initials = (n) => String(n || '?').trim().split(/\s+/).slice(-2).map((w) => w[0]).join('').toUpperCase();
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
function toast(t, bad) {
  const d = document.createElement('div'); d.className = 'toast' + (bad ? ' bad' : ''); d.textContent = t;
  document.body.appendChild(d); setTimeout(() => d.remove(), 3000);
}

function undoToast(t, fn, ms = 10000) {
  const d = document.createElement('div'); d.className = 'toast undo';
  d.innerHTML = '<span></span><button type="button">Hoàn tác</button>'; d.firstChild.textContent = t;
  const tm = setTimeout(() => d.remove(), ms);
  d.querySelector('button').onclick = () => { clearTimeout(tm); d.remove(); fn(); };
  document.body.appendChild(d);
}

// ---------- Biểu tượng (SVG nét mảnh) ----------
const ICONS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  file: 'M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M9 13h6M9 17h6',
  wallet: 'M3 7h17a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM3 7l13-4v4M16 13.5h2',
  folder: 'M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21a2 2 0 0 0 4 0',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  clip: 'M20 11.5 12 19.5a5 5 0 0 1-7-7L13.5 4a3.5 3.5 0 0 1 5 5L10 17.5a2 2 0 0 1-3-3L15 6.5',
  download: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  plus: 'M12 5v14M5 12h14',
  sheet: 'M4 3h16v18H4zM4 9h16M4 15h16M10 3v18',
  printer: 'M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z',
  refresh: 'M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11',
  x: 'M6 6l12 12M18 6 6 18',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5',
  calendar: 'M4 6h16v15H4zM4 10h16M8 3v4M16 3v4',
  alert: 'M12 3 22 20H2zM12 10v4M12 17v.5',
  check: 'M5 12l5 5 9-10',
  chev: 'M9 6l6 6-6 6',
  chevDown: 'M6 9l6 6 6-6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 3',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3',
  building: 'M4 21V5l8-3v19M12 9h8v12M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2M2 21h20',
  chart: 'M4 20V11M10 20V5M16 20v-6M2 20h20',
  book: 'M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2zM4 20a2 2 0 0 0 2 1h13',
  list: 'M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01',
  back: 'M19 12H5M11 6l-6 6 6 6',
  save: 'M5 3h11l3 3v15H5zM8 3v5h7M8 14h8v7H8z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  play: 'M8 5v14l11-7z',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3',
  check2: 'M9 11l3 3 8-8M20 12v7a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h11',
  restore: 'M4 12a8 8 0 1 0 2.3-5.6M4 4v5h5',
  dollar: 'M12 3v18M17 7H10a3 3 0 0 0 0 6h4a3 3 0 0 1 0 6H6',
  percent: 'M19 5 5 19M7 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1',
  external: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6',
  layers: 'M12 3 2 8l10 5 10-5zM2 13l10 5 10-5M2 18l10 5 10-5',
  key: 'M15 7a4 4 0 1 1-3.9 5H3v4h3v-2h3v-2h2.1A4 4 0 0 1 15 7z',
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[n] || ''}"/></svg>`;

// ---------- Trạng thái → màu ----------
const TONE = {
  'Dự thảo': 'gray', 'Chờ ký': 'amber', 'Đã ký': 'green', 'Đang thực hiện': 'blue', 'Tạm dừng': 'gray', 'Chờ thanh lý': 'violet',
  'Đã thanh lý': 'teal', 'Đã hủy': 'red', 'Sắp hết hạn': 'orange', 'Đã hết hạn': 'red',
  'Đã thanh toán': 'green', 'Thanh toán một phần': 'amber', 'Chưa đến hạn': 'gray', 'Sắp đến hạn': 'orange', 'Quá hạn': 'red',
  'Chưa thanh toán': 'amber', 'Đạt': 'green', 'Đạt có điều kiện': 'amber', 'Không đạt': 'red',
  'Chờ nghiệm thu': 'amber', 'Đã nghiệm thu': 'green', 'Từ chối': 'red', 'Đang hợp tác': 'green', 'Ngừng hợp tác': 'gray',
  'Hoạt động': 'green', 'Chờ duyệt': 'amber', 'Đã khóa': 'red', 'Có': 'green', 'Không': 'gray',
  'Hoàn thành': 'green', 'Hoàn thành trễ': 'teal', 'Trễ hạn': 'red', 'Đang làm': 'blue', 'Chưa bắt đầu': 'gray',
  'Đầy đủ': 'green', 'Thiếu bản gốc': 'red', 'Thiếu phụ lục': 'amber', 'Đang bổ sung': 'blue',
};
const chip = (s) => (s ? `<span class="chip t-${TONE[s] || 'gray'}">${esc(s)}</span>` : '');
const bar = (p, cls = '') => `<div class="prog ${cls}"><div class="bar"><i style="width:${Math.max(0, Math.min(100, p))}%"></i></div><span>${Math.round(p)}%</span></div>`;

// ---------- Hộp thoại ----------
function modal(html, { wide, cls = '' } = {}) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal ${wide ? 'wide' : ''} ${cls}">${html}</div>`;
  document.body.appendChild(bg);
  const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  bg.addEventListener('mousedown', (e) => { if (e.target === bg) close(); });
  $$('[data-close]', bg).forEach((b) => (b.onclick = close));
  return { el: $('.modal', bg), close };
}
function askConfirm(text, { ok = 'Đồng ý', danger } = {}) {
  return new Promise((resolve) => {
    const m = modal(`<div class="m-head"><h2>Xác nhận</h2></div><p>${esc(text)}</p>
      <div class="m-foot"><button class="btn" data-a="0">Hủy</button><button class="btn ${danger ? 'danger-solid' : 'primary'}" data-a="1">${esc(ok)}</button></div>`, { cls: 'small' });
    $$('[data-a]', m.el).forEach((b) => (b.onclick = () => { m.close(); resolve(b.dataset.a === '1'); }));
  });
}

// ---------- Xuất Excel (.xlsx thật, tự tạo không cần thư viện) ----------
const CRC_TABLE = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u8) => { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zipStore(files) {
  const enc = new TextEncoder(); const parts = []; const central = []; let offset = 0;
  for (const [name, content] of files) {
    const nb = enc.encode(name); const data = enc.encode(content); const crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true);
    parts.push(new Uint8Array(h.buffer), nb, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), nb);
    offset += 30 + nb.length + data.length;
  }
  const csize = central.reduce((s, a) => s + a.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, csize, true); e.setUint32(16, offset, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
function exportXlsx(filename, title, headers, rows) {
  const x = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const col = (i) => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const cell = (v, r, c, style) => (typeof v === 'number' && isFinite(v)
    ? `<c r="${col(c)}${r}" s="${style || 2}"><v>${v}</v></c>`
    : `<c r="${col(c)}${r}" t="inlineStr"${style ? ` s="${style}"` : ''}><is><t xml:space="preserve">${x(v)}</t></is></c>`);
  const all = [[title], [`Xuất lúc ${fmtDT(new Date().toISOString().replace('T', ' '))} – ${rows.length} dòng`], [], headers, ...rows];
  const xmlRows = all.map((r, i) => `<row r="${i + 1}">${r.map((v, j) => cell(v, i + 1, j, i === 0 ? 3 : i === 3 ? 1 : 0)).join('')}</row>`).join('');
  const widths = headers.map((h, j) => Math.min(60, Math.max(10, String(h).length + 2, ...rows.slice(0, 300).map((r) => String(r[j] ?? '').length + 2))));
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${xmlRows}</sheetData><autoFilter ref="A4:${col(headers.length - 1)}${rows.length + 4}"/></worksheet>`;
  const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0E5A73"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf fontId="2" applyFont="1"/></cellXfs></styleSheet>';
  const blob = zipStore([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${x(title.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '))}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${x(title.slice(0, 31).replace(/[\\/?*[\]:]/g, ' '))}'!$A$4:$${col(headers.length - 1)}$${rows.length + 4}</definedName></definedNames></workbook>`],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/worksheets/sheet1.xml', sheet],
    ['xl/styles.xml', styles],
  ]);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename.replace(/[\\/:*?"<>|]/g, '_') + '.xlsx';
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast('Đã xuất file Excel');
}

// ---------- In / Xuất PDF (dùng hộp thoại in của trình duyệt → "Lưu thành PDF") ----------
function printHtml(title, inner) {
  let box = $('#printArea');
  if (!box) { box = document.createElement('div'); box.id = 'printArea'; document.body.appendChild(box); }
  const co = (typeof D !== 'undefined' && D && D.settings && D.settings.company_name) || 'NextGen';
  box.innerHTML = `<div class="p-head"><b>${esc(co)}</b><span>In ngày ${fmtDate(today())}</span></div><h1>${esc(title)}</h1>${inner}`;
  document.body.classList.add('printing');
  const done = () => { document.body.classList.remove('printing'); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  try { window.print(); } catch { /* bị chặn trong bản demo */ }
  setTimeout(done, 1500);
}
const printTable = (headers, rows) => `<table class="ptable"><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((v) => `<td class="${typeof v === 'number' ? 'num' : ''}">${esc(typeof v === 'number' ? fmtNum(v) : v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

// ---------- Bảng dữ liệu: lọc, sắp xếp, chọn nhiều, phân trang, xuất ----------
/* cfg: { id, title, rows, cols:[{k,label,v(row)->value,html(row)?,num?,w?}], key?, filters:[{k,label,opts|optsFn,match(row,val)}], date:{label,v(row)},
          actions:[{icon,title,tone,fn(row),show?(row)}], onDelete(rows), exportName, searchText(row), pageSize, sort:{k,dir}, toolbar? } */
const TABLE_STATE = {};
function mountTable(el, cfg) {
  const st = TABLE_STATE[cfg.id] = Object.assign({ q: '', f: {}, from: '', to: '', sort: cfg.sort || null, page: 1, size: cfg.pageSize || 10, sel: new Set() }, TABLE_STATE[cfg.id] || {}, { sel: new Set() });
  const key = cfg.key || ((r) => r.id);
  const colV = (c, r) => (c.v ? c.v(r) : r[c.k]);
  const filtered = () => {
    const qq = norm(st.q).trim();
    let rows = cfg.rows.filter((r) => {
      if (qq && !norm(cfg.searchText ? cfg.searchText(r) : cfg.cols.map((c) => colV(c, r)).join(' ')).includes(qq)) return false;
      for (const f of cfg.filters || []) { const v = st.f[f.k]; if (v && !(f.match ? f.match(r, v) : String(r[f.k] ?? '') === v)) return false; }
      if (cfg.date && (st.from || st.to)) { const d = String(cfg.date.v(r) || '').slice(0, 10); if (!d || (st.from && d < st.from) || (st.to && d > st.to)) return false; }
      return true;
    });
    if (st.sort) {
      const c = cfg.cols.find((x) => x.k === st.sort.k);
      if (c) rows = rows.slice().sort((a, b) => {
        const x = colV(c, a); const y = colV(c, b);
        const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), 'vi', { numeric: true });
        return st.sort.dir === 'asc' ? r : -r;
      });
    }
    return rows;
  };
  const optList = (f) => (f.optsFn ? f.optsFn() : f.opts).map((o) => (Array.isArray(o) ? o : [o, o]));
  el.innerHTML = `
    <div class="card filter-card">
      <div class="fc-title">${ic('search')} Bộ lọc ${esc(cfg.title ? cfg.title.toLowerCase() : '')}</div>
      <div class="filters">
        <label class="f-search"><span>Tìm kiếm</span><input data-q placeholder="Tìm trong dữ liệu..." value="${esc(st.q)}"></label>
        ${(cfg.filters || []).map((f) => `<label><span>${esc(f.label)}</span><select data-f="${f.k}"><option value="">Tất cả</option>${optList(f).map(([v, t]) => `<option value="${esc(v)}" ${String(st.f[f.k] ?? '') === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`).join('')}
        ${cfg.date ? `<label><span>${esc(cfg.date.label)} từ</span><input type="date" data-from value="${st.from}"></label><label><span>Đến ngày</span><input type="date" data-to value="${st.to}"></label>` : ''}
        <button class="btn ghost f-reset" data-reset>${ic('refresh')} Đặt lại</button>
      </div>
    </div>
    <div class="card table-card">
      <div class="tc-head">
        ${cfg.onDelete ? `<div class="sel-info"><b data-selcount>Đã chọn 0 dòng</b><button class="btn sm danger" data-delsel disabled>${ic('trash')} Xóa đã chọn</button></div>` : '<div></div>'}
        <div class="tc-right"><span class="muted small" data-count></span>
          <label class="inline">Sắp xếp <select data-sortsel><option value="">Mặc định</option>${cfg.cols.filter((c) => c.label).map((c) => `<option value="${c.k}:desc" ${st.sort && st.sort.k === c.k && st.sort.dir === 'desc' ? 'selected' : ''}>${esc(c.label)} ↓</option><option value="${c.k}:asc" ${st.sort && st.sort.k === c.k && st.sort.dir === 'asc' ? 'selected' : ''}>${esc(c.label)} ↑</option>`).join('')}</select></label>
          <label class="inline">Xem <select data-size>${[10, 25, 50, 100].map((n) => `<option ${n === st.size ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
      </div>
      <div class="table-wrap"><table class="dt"><thead></thead><tbody></tbody></table></div>
      <div class="pager"></div>
    </div>`;
  const draw = () => {
    const rows = filtered();
    const pages = Math.max(1, Math.ceil(rows.length / st.size));
    st.page = Math.min(st.page, pages);
    const start = (st.page - 1) * st.size; const view = rows.slice(start, start + st.size);
    const allSel = view.length && view.every((r) => st.sel.has(key(r)));
    $('thead', el).innerHTML = `<tr>${cfg.onDelete ? `<th class="cb"><input type="checkbox" data-all ${allSel ? 'checked' : ''}></th>` : ''}${cfg.actions ? '<th>Thao tác</th>' : ''}${cfg.cols.map((c) => `<th class="${c.num ? 'num' : ''} ${c.label ? 'sortable' : ''}" data-sort="${c.k}" ${c.w ? `style="min-width:${c.w}px"` : ''}>${esc(c.label)}${st.sort && st.sort.k === c.k ? (st.sort.dir === 'asc' ? ' ▲' : ' ▼') : c.label ? ' <i class="si">⇅</i>' : ''}</th>`).join('')}</tr>`;
    $('tbody', el).innerHTML = view.length ? view.map((r, i) => `<tr data-i="${i}" class="${cfg.rowClass ? cfg.rowClass(r) : ''}">
      ${cfg.onDelete ? `<td class="cb"><input type="checkbox" data-sel="${i}" ${st.sel.has(key(r)) ? 'checked' : ''}></td>` : ''}
      ${cfg.actions ? `<td class="acts">${cfg.actions.map((a, j) => (!a.show || a.show(r)) ? `<button class="ib t-${a.tone || 'gray'}" title="${esc(a.title)}" data-act="${j}">${ic(a.icon)}</button>` : '').join('')}</td>` : ''}
      ${cfg.cols.map((c) => `<td class="${c.num ? 'num' : ''} ${c.cls || ''}">${c.html ? c.html(r) : esc(c.num ? fmtNum(colV(c, r)) : colV(c, r) ?? '')}</td>`).join('')}</tr>`).join('')
      : `<tr><td colspan="99" class="empty">${ic('folder', 'big')}<div>${esc(cfg.empty || 'Không có dữ liệu phù hợp')}</div></td></tr>`;
    $('[data-count]', el).textContent = rows.length ? `Hiển thị ${start + 1}–${start + view.length} / ${rows.length} dòng` : '0 dòng';
    const pg = []; for (let p = 1; p <= pages; p++) if (p === 1 || p === pages || Math.abs(p - st.page) <= 1) pg.push(p); else if (pg[pg.length - 1] !== '…') pg.push('…');
    $('.pager', el).innerHTML = `<button class="pg" data-pg="${st.page - 1}" ${st.page === 1 ? 'disabled' : ''}>‹</button>${pg.map((p) => (p === '…' ? '<span class="muted">…</span>' : `<button class="pg ${p === st.page ? 'on' : ''}" data-pg="${p}">${p}</button>`)).join('')}<button class="pg" data-pg="${st.page + 1}" ${st.page === pages ? 'disabled' : ''}>›</button><span class="muted small">Trang ${st.page}/${pages}</span>`;
    if (cfg.onDelete) {
      $('[data-selcount]', el).textContent = `Đã chọn ${st.sel.size} dòng`;
      $('[data-delsel]', el).disabled = !st.sel.size;
    }
    $$('[data-act]', el).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); cfg.actions[b.dataset.act].fn(view[b.closest('tr').dataset.i]); }));
    $$('[data-sel]', el).forEach((b) => (b.onchange = () => { const k = key(view[b.dataset.sel]); b.checked ? st.sel.add(k) : st.sel.delete(k); draw(); }));
    const all = $('[data-all]', el); if (all) all.onchange = () => { view.forEach((r) => (all.checked ? st.sel.add(key(r)) : st.sel.delete(key(r)))); draw(); };
    if (cfg.onRowClick) $$('tbody tr[data-i]', el).forEach((tr) => { tr.classList.add('click'); tr.onclick = (e) => { if (!e.target.closest('input,button,a')) cfg.onRowClick(view[tr.dataset.i]); }; });
    $$('[data-sort]', el).forEach((th) => (th.onclick = () => { if (!th.classList.contains('sortable')) return; const k = th.dataset.sort; st.sort = st.sort && st.sort.k === k ? (st.sort.dir === 'desc' ? { k, dir: 'asc' } : null) : { k, dir: 'desc' }; draw(); }));
    $$('[data-pg]', el).forEach((b) => (b.onclick = () => { st.page = Number(b.dataset.pg); draw(); }));
  };
  const redraw = () => { st.page = 1; draw(); };
  $('[data-q]', el).oninput = debounce((e) => { st.q = e.target.value; redraw(); }, 200);
  $$('[data-f]', el).forEach((s) => (s.onchange = () => { st.f[s.dataset.f] = s.value; redraw(); }));
  if (cfg.date) { $('[data-from]', el).onchange = (e) => { st.from = e.target.value; redraw(); }; $('[data-to]', el).onchange = (e) => { st.to = e.target.value; redraw(); }; }
  $('[data-reset]', el).onclick = () => { Object.assign(st, { q: '', f: {}, from: '', to: '', sort: cfg.sort || null, page: 1 }); mountTable(el, cfg); };
  $('[data-size]', el).onchange = (e) => { st.size = Number(e.target.value); redraw(); };
  $('[data-sortsel]', el).onchange = (e) => { const [k, dir] = e.target.value.split(':'); st.sort = k ? { k, dir } : null; draw(); };
  if (cfg.onDelete) $('[data-delsel]', el).onclick = async () => {
    const rows = cfg.rows.filter((r) => st.sel.has(key(r)));
    if (rows.length && await askConfirm(cfg.deleteText ? cfg.deleteText(rows.length) : `Chuyển ${rows.length} dòng đã chọn vào thùng rác? Có thể khôi phục lại trong Hệ thống → Thùng rác.`, { ok: 'Xóa', danger: true })) cfg.onDelete(rows);
  };
  draw();
  const exportCols = cfg.cols.filter((c) => c.label && c.export !== false);
  const plain = (c, r) => { const v = c.x ? c.x(r) : colV(c, r); return typeof v === 'number' ? v : String(v ?? '').replace(/<[^>]+>/g, ''); };
  return {
    rows: filtered,
    exportExcel: () => exportXlsx(cfg.exportName || cfg.title, cfg.exportName || cfg.title, exportCols.map((c) => c.label), filtered().map((r) => exportCols.map((c) => plain(c, r)))),
    print: () => printHtml(cfg.exportName || cfg.title, printTable(exportCols.map((c) => c.label), filtered().map((r) => exportCols.map((c) => plain(c, r))))),
  };
}

// ---------- Biểu đồ SVG ----------
const PALETTE = ['#2573bb', '#f28c18', '#16a34a', '#7c3aed', '#dc2626', '#0284c7', '#ca8a04', '#db2777', '#64748b', '#059669'];
function chartBars(labels, series, { h = 220, fmt = fmtShort, stacked } = {}) {
  const W = 440; const H = h; const L = 46; const B = 24; const T = 12; const R = 8;
  const totals = labels.map((_, i) => (stacked ? sum(series, (s) => s.data[i]) : Math.max(...series.map((s) => s.data[i] || 0))));
  const max = Math.max(1, ...totals) * 1.1;
  const gw = (W - L - R) / labels.length; const n = stacked ? 1 : series.length; const bw = Math.min(28, (gw * 0.7) / n);
  const y = (v) => T + (H - T - B) * (1 - v / max);
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = (max / 4) * k; g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="ax" text-anchor="end">${fmt(v)}</text>`; }
  labels.forEach((lb, i) => {
    const x0 = L + gw * i + (gw - bw * n) / 2; let acc = 0;
    series.forEach((s, j) => {
      const v = s.data[i] || 0; if (!v) return;
      const x = stacked ? x0 : x0 + j * bw; const y1 = y(acc + v); const y0 = y(acc);
      g += `<rect x="${x}" y="${y1}" width="${bw - 2}" height="${Math.max(0, y0 - y1)}" rx="3" fill="${s.color || PALETTE[j]}"><title>${esc(lb)} – ${esc(s.name)}: ${fmtNum(v)}</title></rect>`;
      if (stacked) acc += v;
    });
    g += `<text x="${L + gw * i + gw / 2}" y="${H - 6}" class="ax" text-anchor="middle">${esc(lb)}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" class="chart">${g}</svg>${series.length > 1 ? legend(series.map((s, j) => [s.name, s.color || PALETTE[j]])) : ''}`;
}
function chartLine(labels, series, { h = 220, fmt = fmtShort, area = true } = {}) {
  const W = 440; const H = h; const L = 46; const B = 24; const T = 12; const R = 12;
  const max = Math.max(1, ...series.flatMap((s) => s.data)) * 1.1;
  const x = (i) => L + ((W - L - R) * i) / Math.max(1, labels.length - 1); const y = (v) => T + (H - T - B) * (1 - v / max);
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = (max / 4) * k; g += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="ax" text-anchor="end">${fmt(v)}</text>`; }
  series.forEach((s, j) => {
    const c = s.color || PALETTE[j]; const pts = s.data.map((v, i) => `${x(i)},${y(v || 0)}`).join(' ');
    if (area) g += `<polygon points="${x(0)},${y(0)} ${pts} ${x(labels.length - 1)},${y(0)}" fill="${c}" opacity=".12"/>`;
    g += `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="2.2"/>`;
    s.data.forEach((v, i) => (g += `<circle cx="${x(i)}" cy="${y(v || 0)}" r="3.2" fill="#fff" stroke="${c}" stroke-width="2"><title>${esc(labels[i])} – ${esc(s.name)}: ${fmtNum(v)}</title></circle>`));
  });
  labels.forEach((lb, i) => (g += `<text x="${x(i)}" y="${H - 6}" class="ax" text-anchor="middle">${esc(lb)}</text>`));
  return `<svg viewBox="0 0 ${W} ${H}" class="chart">${g}</svg>${series.length > 1 ? legend(series.map((s, j) => [s.name, s.color || PALETTE[j]])) : ''}`;
}
function chartDonut(items, { center, sub, fmt = fmtNum } = {}) {
  const total = sum(items, (i) => i[1]); let a = -Math.PI / 2; let g = '';
  const R = 70; const r = 46; const cx = 90; const cy = 90;
  items.forEach(([name, v], j) => {
    if (!v) return; const da = (v / total) * Math.PI * 2 - 0.0001; const c = items[j][2] || PALETTE[j];
    const p = (ang, rad) => `${cx + rad * Math.cos(ang)},${cy + rad * Math.sin(ang)}`; const big = da > Math.PI ? 1 : 0;
    g += `<path d="M${p(a, R)} A${R},${R} 0 ${big} 1 ${p(a + da, R)} L${p(a + da, r)} A${r},${r} 0 ${big} 0 ${p(a, r)}Z" fill="${c}"><title>${esc(name)}: ${fmt(v)} (${Math.round((v / total) * 100)}%)</title></path>`;
    a += da;
  });
  if (!total) g = `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="#e5e9f0" stroke-width="${R - r}"/>`;
  return `<div class="donut"><svg viewBox="0 0 180 180">${g}<text x="90" y="${sub ? 90 : 97}" text-anchor="middle" class="dc">${esc(center ?? fmt(total))}</text>${sub ? `<text x="90" y="110" text-anchor="middle" class="ax">${esc(sub)}</text>` : ''}</svg>
    <ul class="lg">${items.map(([n, v, c], j) => `<li><i style="background:${c || PALETTE[j]}"></i><span>${esc(n)}</span><b>${fmt(v)}</b><em>${total ? Math.round((v / total) * 100) : 0}%</em></li>`).join('')}</ul></div>`;
}
const legend = (items) => `<div class="legend">${items.map(([n, c]) => `<span><i style="background:${c}"></i>${esc(n)}</span>`).join('')}</div>`;
function hbars(items, { fmt = fmtShort, color = '#2573bb', max } = {}) {
  const m = max || Math.max(1, ...items.map((i) => i[1]));
  return items.length ? `<div class="hbars">${items.map(([n, v, c]) => `<div class="hb"><span title="${esc(n)}">${esc(n)}</span><div class="bar"><i style="width:${(100 * v) / m}%;background:${c || color}"></i></div><b>${fmt(v)}</b></div>`).join('')}</div>` : '<div class="empty small">Chưa có dữ liệu</div>';
}
function stackRows(items, parts) {
  return `<div class="hbars">${items.map(([n, vals]) => { const t = sum(vals) || 1; return `<div class="hb"><span>${esc(n)}</span><div class="bar stk">${vals.map((v, j) => `<i style="width:${(100 * v) / t}%;background:${parts[j][1]}" title="${esc(parts[j][0])}: ${fmtNum(v)}"></i>`).join('')}</div><b>${fmtNum(sum(vals))}</b></div>`; }).join('')}</div>${legend(parts)}`;
}
