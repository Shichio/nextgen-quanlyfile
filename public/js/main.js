const LOGO_SRC = (typeof window !== 'undefined' && window.NG_LOGO) || 'logo.png';
/* NextGen – trạng thái, tính toán nghiệp vụ, khung giao diện, form nhập liệu, điều hướng */
'use strict';
let me = null;
let D = null;          // toàn bộ dữ liệu
const M = {};          // tra cứu nhanh theo id
const G = { year: (() => { try { return localStorage.getItem('ng_year') || ''; } catch { return ''; } })(), navOpen: {} };
const ACTIVE = ['Chờ ký', 'Đã ký', 'Đang thực hiện', 'Tạm dừng'];
const MODULES = ['Hợp đồng', 'Phụ lục', 'Nghiệm thu', 'Thanh toán', 'Hóa đơn'];
const can = { edit: () => me.role !== 'viewer', admin: () => me.role === 'admin' };

// ---------- Tải dữ liệu & tính toán ----------
async function loadData() { D = await api('GET', '/api/data'); derive(); }
function derive() {
  const T = today();
  const exp = Number(D.settings.expiring_days || 30); const warn = Number(D.settings.payment_warning_days || 7);
  const idx = (arr) => Object.fromEntries(arr.map((x) => [Number(x.id), x]));
  M.partner = idx(D.partners); M.user = idx(D.users); M.contract = idx(D.contracts);
  for (const k of ['milestones', 'appendices', 'acceptances', 'payment_plans', 'payments', 'invoices', 'files']) D[k] = D[k].filter((r) => M.contract[Number(r.contract_id)]);
  const by = (arr) => groupBy(arr, (r) => Number(r.contract_id));
  const ms = by(D.milestones); const ap = by(D.appendices); const pays = by(D.payments); const plans = by(D.payment_plans); const files = by(D.files);
  const paidByPlan = groupBy(D.payments.filter((p) => p.plan_id), (p) => Number(p.plan_id));
  for (const p of D.payment_plans) {
    const c = M.contract[Number(p.contract_id)];
    p._c = c; p._paid = sum(paidByPlan[p.id] || [], 'amount'); p._remain = Math.max(0, (p.amount || 0) - p._paid);
    p._late = p.due_date && p._remain > 0 && p.due_date < T ? daysBetween(p.due_date, T) : 0;
    p._state = p._remain <= 0 ? 'Đã thanh toán' : p._late ? 'Quá hạn' : p._paid > 0 ? 'Thanh toán một phần' : p.due_date && daysBetween(T, p.due_date) <= warn ? 'Sắp đến hạn' : 'Chưa đến hạn';
  }
  for (const c of D.contracts) {
    c.id = Number(c.id);
    const signed = (ap[c.id] || []).filter((a) => a.status === 'Đã ký');
    c._partner = (M.partner[Number(c.partner_id)] || {}).name || c.client || '';
    c._owner = (M.user[Number(c.owner_id)] || {}).full_name || '';
    c._value = (c.value || 0) + sum(signed, 'value_increase') - sum(signed, 'value_decrease');
    c._end = [c.end_date, ...signed.map((a) => a.new_end_date)].filter(Boolean).sort().pop() || '';
    c._paid = sum(pays[c.id] || [], 'amount'); c._remain = Math.max(0, c._value - c._paid);
    c._overdue = sum((plans[c.id] || []).filter((p) => p._state === 'Quá hạn'), '_remain');
    const m = ms[c.id] || []; c._ms = m;
    for (const x of m) {
      x._done = !!(Number(x.done) || x.done_at || Number(x.percent) >= 100);
      x._pct = x._done ? 100 : Math.max(0, Math.min(99, Number(x.percent) || 0));
      x._w = Number(x.weight) > 0 ? Number(x.weight) : 1;
      x._late = !x._done && x.due_date && x.due_date < T ? daysBetween(x.due_date, T) : 0;
      x._state = x._done ? (x.due_date && x.done_at && x.done_at > x.due_date ? 'Hoàn thành trễ' : 'Hoàn thành') : x._late ? 'Trễ hạn'
        : x.due_date && daysBetween(T, x.due_date) <= 7 ? 'Sắp đến hạn' : x._pct > 0 || (x.start_date && x.start_date <= T) ? 'Đang làm' : 'Chưa bắt đầu';
    }
    const W = m.reduce((s, x) => s + x._w, 0);
    c._progress = m.length ? m.reduce((s, x) => s + x._pct * x._w, 0) / W : Number(c.progress) || 0;
    c._days = c._end ? daysBetween(T, c._end) : null;
    c._state = ACTIVE.includes(c.status) && c._days !== null ? (c._days < 0 ? 'Đã hết hạn' : c._days <= exp ? 'Sắp hết hạn' : c.status) : c.status;
    c._files = (files[c.id] || []).length;
    c._label = `${c.code || c.contract_no} – ${c.title}`;
  }
  for (const p of D.payments) { p._c = M.contract[Number(p.contract_id)]; p._plan = D.payment_plans.find((x) => x.id === Number(p.plan_id)); }
  for (const r of [...D.appendices, ...D.acceptances, ...D.invoices, ...D.milestones]) r._c = M.contract[Number(r.contract_id)];
  for (const i of D.invoices) i._total = Math.round((i.amount || 0) * (1 + (Number(i.vat_rate) || 0) / 100));
  for (const f of D.files) { f._c = M.contract[Number(f.contract_id)]; f._by = (M.user[Number(f.uploaded_by)] || {}).full_name || ''; f._code = 'TL' + String(f.id).padStart(4, '0'); }
}
const inYear = (d) => !G.year || String(d || '').startsWith(G.year);
const cYear = (c) => inYear(c.sign_date || c.start_date || c.created_at);
const catVals = (g) => D.catalogs.filter((c) => c.grp === g && c.active !== 'Không').sort((a, b) => (a.sort || 0) - (b.sort || 0)).map((c) => c.value);
const cLink = (c) => (c ? `<a href="#/ho-so/${c.id}" class="code">${esc(c.code || c.contract_no)}</a>` : '');

function notifications() {
  const out = []; const T = today();
  for (const p of D.payment_plans) {
    if (p._state === 'Quá hạn') out.push({ type: 'Quá hạn thanh toán', tone: 'red', title: `${p._c.code || p._c.contract_no} · ${p.phase}`, detail: `${p._c.title}${MV() ? ' – còn ' + fmtMoney(p._remain, p._c.currency) : ''}`, when: `Quá hạn ${p._late} ngày`, date: p.due_date, link: `#/ho-so/${p._c.id}/thanh-toan` });
    if (p._state === 'Sắp đến hạn') out.push({ type: 'Sắp đến hạn thanh toán', tone: 'orange', title: `${p._c.code || p._c.contract_no} · ${p.phase}`, detail: `${p._c.title}${MV() ? ' – ' + fmtMoney(p._remain, p._c.currency) : ''}`, when: `Hạn ${fmtDate(p.due_date)}`, date: p.due_date, link: `#/ho-so/${p._c.id}/thanh-toan` });
  }
  for (const c of D.contracts) {
    if (c._state === 'Đã hết hạn') out.push({ type: 'Hợp đồng hết hạn', tone: 'red', title: c.code || c.contract_no, detail: `${c.title} – hết hạn nhưng trạng thái vẫn "${c.status}"`, when: `${-c._days} ngày trước`, date: c._end, link: `#/ho-so/${c.id}` });
    if (c._state === 'Sắp hết hạn') out.push({ type: 'Hợp đồng sắp hết hạn', tone: 'orange', title: c.code || c.contract_no, detail: c.title, when: `Còn ${c._days} ngày`, date: c._end, link: `#/ho-so/${c.id}` });
    if (ACTIVE.includes(c.status) && c.doc_status && c.doc_status !== 'Đầy đủ') out.push({ type: 'Hồ sơ chưa đầy đủ', tone: 'amber', title: c.code || c.contract_no, detail: `${c.title} – ${c.doc_status}`, when: '', date: c.updated_at, link: `#/ho-so/${c.id}/tai-lieu` });
  }
  for (const m of D.milestones) if (!m._done && m.due_date && m.due_date < T && m._c && ACTIVE.includes(m._c.status)) out.push({ type: 'Mốc tiến độ trễ', tone: 'violet', title: `${m._c.code || m._c.contract_no} · ${m.title}`, detail: m._c.title, when: `Trễ ${daysBetween(m.due_date, T)} ngày`, date: m.due_date, link: `#/ho-so/${m._c.id}` });
  for (const a of D.acceptances) if (a.status === 'Chờ nghiệm thu' && a.accept_date && a.accept_date <= T) out.push({ type: 'Chờ nghiệm thu', tone: 'blue', title: `${a._c.code || a._c.contract_no} · ${a.title}`, detail: a._c.title, when: `Từ ${fmtDate(a.accept_date)}`, date: a.accept_date, link: `#/ho-so/${a._c.id}/nghiem-thu` });
  if (can.admin()) { const n = D.users.filter((u) => u.status === 'pending').length; if (n) out.push({ type: 'Tài khoản chờ duyệt', tone: 'blue', title: `${n} tài khoản mới`, detail: 'Cần quản trị viên duyệt để đăng nhập', when: '', date: T, link: '#/nguoi-dung' }); }
  return out.sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

// ---------- Khung giao diện ----------
const NAV = [
  { g: 'Tổng quan', icon: 'home', items: [['dashboard', 'Dashboard'], ['bao-cao-tong-hop', 'Báo cáo tổng hợp'], ['bao-cao-cong-no', 'Báo cáo công nợ'], ['bao-cao-thanh-toan', 'Báo cáo thanh toán'], ['thong-bao', 'Thông báo'], ['huong-dan', 'Hướng dẫn sử dụng']] },
  { g: 'Hợp đồng', icon: 'file', items: [['hop-dong', 'Danh sách hợp đồng'], ['ho-so', 'Hồ sơ hợp đồng'], ['phu-luc', 'Phụ lục hợp đồng'], ['nghiem-thu', 'Nghiệm thu']] },
  { g: 'Thanh toán', icon: 'wallet', items: [['ke-hoach-thanh-toan', 'Kế hoạch thanh toán'], ['lich-su-thanh-toan', 'Lịch sử thanh toán'], ['cong-no', 'Công nợ hợp đồng'], ['qua-han', 'Khoản quá hạn'], ['hoa-don', 'Hóa đơn']] },
  { g: 'Tài liệu', icon: 'folder', items: [['tai-lieu', 'Tài liệu hợp đồng'], ['chung-tu', 'Chứng từ thanh toán']] },
  { g: 'Danh mục', icon: 'grid', items: [['danh-muc', 'Danh mục dùng chung'], ['doi-tac', 'Đối tác']] },
  { g: 'Hệ thống', icon: 'gear', items: [['nguoi-dung', 'Người dùng', 'admin'], ['nhat-ky', 'Nhật ký thao tác'], ['thung-rac', 'Thùng rác'], ['cau-hinh', 'Cấu hình hệ thống', 'admin']] },
];
function shell(active) {
  const co = D.settings.company_name || 'NextGen';
  const notes = notifications().length;
  const years = [...new Set(D.contracts.map((c) => String(c.sign_date || c.start_date || c.created_at || '').slice(0, 4)).filter(Boolean))].sort().reverse();
  if (!years.includes(String(new Date().getFullYear()))) years.unshift(String(new Date().getFullYear()));
  document.getElementById('root').innerHTML = `
  ${MOCK ? MOCK.banner() : ''}
  <div class="app ${G.collapsed ? 'collapsed' : ''}">
    <aside class="side">
      <a class="brand" href="#/dashboard"><div class="logo"><img src="${LOGO_SRC}" alt="NextGen"></div><div><b>${esc(co)}</b><span>Quản lý hợp đồng</span></div></a>
      <nav class="nav">${NAV.map((grp, gi) => {
        const items = grp.items.filter((i) => i[2] !== 'admin' || can.admin());
        const open = G.navOpen[gi] !== false;
        const hasActive = items.some((i) => i[0] === active);
        return `<div class="ng ${open ? 'open' : ''} ${hasActive ? 'has' : ''}"><button class="ng-h" data-g="${gi}">${ic(grp.icon)}<span>${grp.g}</span>${ic('chevDown', 'chev')}</button>
          <div class="ng-items">${items.map(([k, t]) => `<a href="#/${k}" class="${k === active ? 'on' : ''}">${t}${k === 'thong-bao' && notes ? `<em class="cnt">${notes}</em>` : ''}</a>`).join('')}</div></div>`;
      }).join('')}</nav>
      <div class="side-card">${ic('file', 'big')}<b>Số hóa hồ sơ hợp đồng</b><span>Tập trung · Minh bạch · Đúng hạn</span></div>
    </aside>
    <div class="main-wrap">
      <header class="topbar">
        <button class="ib" id="tgl" title="Thu gọn menu">${ic('menu')}</button>
        <div class="tb-right">
          <label class="period">${ic('calendar')}<span>Xem dữ liệu</span><select id="yr"><option value="">Tất cả các năm</option>${years.map((y) => `<option ${y === G.year ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
          <button class="ib" id="rl" title="Tải lại dữ liệu">${ic('refresh')}</button>
          <a class="ib bell" href="#/thong-bao" title="Thông báo">${ic('bell')}${notes ? `<em>${notes > 99 ? '99+' : notes}</em>` : ''}</a>
          <a class="me" href="#/tai-khoan"><span class="av">${esc(initials(me.full_name))}</span><span><b>${esc(me.full_name)}</b><small>${{ admin: 'Quản trị', member: 'Thành viên', viewer: 'Chỉ xem' }[me.role]}</small></span></a>
          <button class="ib" id="lo" title="Đăng xuất">${ic('logout')}</button>
        </div>
      </header>
      <main id="main"></main>
    </div>
  </div>`;
  $$('.ng-h').forEach((b) => (b.onclick = () => { const gi = b.dataset.g; G.navOpen[gi] = !b.parentElement.classList.contains('open'); b.parentElement.classList.toggle('open'); }));
  $('#tgl').onclick = () => { G.collapsed = !G.collapsed; $('.app').classList.toggle('collapsed'); };
  $('#yr').onchange = (e) => { G.year = e.target.value; try { localStorage.setItem('ng_year', G.year); } catch {} route(); };
  $('#rl').onclick = async () => { await loadData(); route(); toast('Đã tải lại dữ liệu'); };
  $('#lo').onclick = async () => { await api('POST', '/api/auth/logout'); me = null; renderAuth(); };
}
function head(title, sub, actions = '', tabs = '') {
  return `<div class="page-head"><div><h1>${esc(title)}</h1>${sub ? `<p class="muted">${esc(sub)}</p>` : ''}</div>
    <div class="ph-right"><span class="muted small">${new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>${actions}</div></div>${tabs}`;
}
const btn = (id, icon, text, cls = '') => `<button class="btn ${cls}" id="${id}">${ic(icon)}${esc(text)}</button>`;
function kpi(icon, label, value, note, tone = 'teal') {
  return `<div class="kpi"><div class="ki t-${tone}">${ic(icon)}</div><div><span>${esc(label)}</span><b>${value}</b>${note ? `<small>${note}</small>` : ''}</div></div>`;
}
const card = (title, icon, body, extra = '') => `<section class="card"><div class="card-h"><h3>${icon ? ic(icon) : ''}${esc(title)}</h3>${extra}</div>${body}</section>`;
const setMain = (html) => { $('#main').innerHTML = html; window.scrollTo(0, 0); };

// ---------- Form nhập liệu (nhiều bản ghi, 2 bước: Nhập → Kiểm tra) ----------
function refOptions(f, rec) {
  if (f.ref === 'contracts') return D.contracts.slice().sort((a, b) => String(b.code || '').localeCompare(String(a.code || ''))).map((c) => [c.id, c._label]);
  if (f.ref === 'partners') return D.partners.filter((p) => p.status !== 'Ngừng hợp tác' || Number(rec[f.k]) === p.id).map((p) => [p.id, p.name]);
  if (f.ref === 'payment_plans') return D.payment_plans.filter((p) => !rec.contract_id || Number(p.contract_id) === Number(rec.contract_id)).map((p) => [p.id, `${p._c.code || p._c.contract_no} – ${p.phase} (${fmtMoney(p.amount, p._c.currency)})`]);
  return [];
}
function fieldInput(f, rec, i) {
  const v = rec[f.k] ?? (f.def ?? '');
  const name = `${f.k}`;
  let inp;
  if (f.type === 'textarea') inp = `<textarea name="${name}" rows="3">${esc(v)}</textarea>`;
  else if (['select', 'catalog', 'ref', 'user'].includes(f.type)) {
    let opts = f.type === 'select' ? f.opts.map((o) => [o, o]) : f.type === 'catalog' ? catVals(f.cat).map((o) => [o, o])
      : f.type === 'user' ? D.users.filter((u) => u.status === 'active' || Number(v) === u.id).map((u) => [u.id, u.full_name]) : refOptions(f, rec);
    if (v !== '' && v !== null && !opts.some((o) => String(o[0]) === String(v))) opts = [[v, f.type === 'ref' ? `#${v}` : v], ...opts];
    inp = `<select name="${name}"><option value="">Chọn dữ liệu</option>${opts.map(([a, b]) => `<option value="${esc(a)}" ${String(a) === String(v) ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
  } else if (f.type === 'money') inp = `<input name="${name}" inputmode="numeric" data-money value="${v === '' || v === null ? '' : fmtNum(v)}" placeholder="0">`;
  else if (f.type === 'num') inp = `<input name="${name}" type="number" step="any" value="${esc(v)}">`;
  else if (f.type === 'date') inp = `<input name="${name}" type="date" value="${esc(String(v).slice(0, 10))}">`;
  else inp = `<input name="${name}" value="${esc(v)}" ${f.k === 'code' ? 'placeholder="Tự sinh nếu để trống"' : ''}>`;
  return `<div class="field ${f.span ? 'span' + f.span : ''}" data-field="${f.k}"><label>${esc(f.label)}${f.req ? ' <b class="req">*</b>' : ''}${f.help ? ` <i class="hint" title="${esc(f.help)}">?</i>` : ''}</label>${inp}${f.help ? `<small>${esc(f.help)}</small>` : ''}</div>`;
}
const fieldText = (f, v, cur) => {
  if (v === null || v === undefined || v === '') return '';
  if (f.type === 'money') return fmtMoney(v, cur);
  if (f.type === 'date') return fmtDate(v);
  if (f.type === 'user') return (M.user[Number(v)] || {}).full_name || '';
  if (f.type === 'ref') return (refOptions(f, {}).find((o) => String(o[0]) === String(v)) || [, '#' + v])[1];
  return String(v);
};
const readMoney = (s) => String(s || '').replace(/[^\d-]/g, '');

/* opts: { record (sửa), preset (giá trị mặc định khi thêm), title, files:{module} , onSaved(ids) } */
function openRecordForm(resName, opts = {}) {
  const r = RESOURCES[resName]; const editing = !!opts.record;
  const fields = r.fields.filter((f) => !(opts.hide || []).includes(f.k));
  let recs = editing ? [Object.assign({}, opts.record)] : [Object.assign({}, opts.preset || {})];
  const fileSlots = [];
  let step = 1;
  const m = modal(`<div class="m-head"><div><h2>${esc(opts.title || (editing ? 'Cập nhật ' : 'Thêm ') + r.title.toLowerCase())}</h2><p class="muted small">${editing ? 'Sửa thông tin rồi bấm Lưu.' : 'Nhập một hoặc nhiều bản ghi. Dữ liệu sẽ được kiểm tra ở bước tiếp theo.'}</p></div><button class="ib" data-close>${ic('x')}</button></div>
    <div class="m-body"></div><div class="m-foot"></div>`, { wide: true });
  const body = $('.m-body', m.el); const foot = $('.m-foot', m.el);
  const collect = () => {
    $$('.rec', body).forEach((card, i) => {
      $$('[name]', card).forEach((inp) => { if (!inp.closest('.files-box')) recs[i][inp.name] = inp.dataset.money !== undefined ? readMoney(inp.value) : inp.value; });
      const fb = $('.files-box', card);
      if (fb) fileSlots[i] = Object.assign(fileSlots[i] || {}, { category: $('[data-fcat]', fb).value, note: $('[data-fnote]', fb).value });
    });
  };
  const fileBox = (i) => {
    const fs = (fileSlots[i] && fileSlots[i].files) || [];
    const defCat = opts.files.category || catVals('Loại tài liệu')[0];
    return `<div class="files-box"><div class="fb-h">${ic('upload')}<div><b>${opts.files.title || 'Tài liệu đính kèm'}</b><small>PDF, Word, Excel, ảnh, bản vẽ... File được lưu sau khi bản ghi lưu thành công.</small></div></div>
      <div class="fb-grid"><label><span>Loại tài liệu</span><select data-fcat>${catVals('Loại tài liệu').map((c) => `<option ${c === ((fileSlots[i] || {}).category || defCat) ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
      <div class="drop" data-drop="${i}">${ic('upload')}<b>Chọn hoặc kéo thả file</b><small>${fs.length ? fs.map((f) => esc(f.name)).join(', ') : 'Chưa chọn file'}</small><input type="file" multiple hidden></div>
      <label class="span2"><span>Ghi chú file</span><input data-fnote value="${esc((fileSlots[i] || {}).note || '')}"></label></div></div>`;
  };
  const draw1 = () => {
    step = 1;
    body.innerHTML = `${editing ? '' : `<div class="steps"><span class="on">Bước 1/2</span><div><b>Nhập thông tin</b><small>${esc(r.title)}</small></div><span>Bước 2/2</span><div><b>Kiểm tra & lưu</b></div></div>
      <div class="rec-tools"><button class="btn primary sm" data-add="1">${ic('plus')} Thêm 1 bản ghi</button><button class="btn sm" data-add="5">${ic('plus')} Thêm 5 bản ghi</button><button class="btn sm danger" data-clean>${ic('trash')} Xóa bản ghi trống</button><span class="muted small">${recs.length} bản ghi đang nhập</span></div>`}
      ${recs.map((rec, i) => `<div class="rec card"><div class="rec-h"><span class="num">${i + 1}</span><b>Bản ghi ${i + 1}</b><span class="chip t-teal">Đang nhập</span>${recs.length > 1 ? `<button class="ib" data-rm="${i}" title="Bỏ bản ghi này">${ic('x')}</button>` : ''}</div>
        <div class="form-grid">${fields.map((f) => fieldInput(f, rec, i)).join('')}</div>${opts.files && !editing ? fileBox(i) : ''}</div>`).join('')}`;
    foot.innerHTML = `<button class="btn" data-close2>Hủy</button>${editing ? `<button class="btn primary" data-save>${ic('save')} Lưu thay đổi</button>` : `<button class="btn primary" data-next>Tiếp tục ${ic('chev')}</button>`}`;
    $$('[data-money]', body).forEach((inp) => (inp.onblur = () => { const n = readMoney(inp.value); inp.value = n ? fmtNum(Number(n)) : ''; }));
    $$('[data-add]', body).forEach((b) => (b.onclick = () => { collect(); for (let k = 0; k < Number(b.dataset.add); k++) recs.push(Object.assign({}, opts.preset || {})); draw1(); }));
    const cl = $('[data-clean]', body); if (cl) cl.onclick = () => { collect(); const keep = recs.map((x, i) => [x, fileSlots[i]]).filter(([x], i) => fields.some((f) => f.k !== 'currency' && f.k !== 'status' && x[f.k] && String(x[f.k]) !== String(f.def ?? '') && String(x[f.k]) !== String((opts.preset || {})[f.k] ?? ''))); recs = keep.length ? keep.map((k) => k[0]) : [Object.assign({}, opts.preset || {})]; fileSlots.length = 0; keep.forEach((k, i) => (fileSlots[i] = k[1])); draw1(); };
    $$('[data-rm]', body).forEach((b) => (b.onclick = () => { collect(); recs.splice(b.dataset.rm, 1); fileSlots.splice(b.dataset.rm, 1); draw1(); }));
    $$('[name="contract_id"]', body).forEach((s) => (s.onchange = () => { collect(); draw1(); }));
    $$('[data-drop]', body).forEach((d) => {
      const i = Number(d.dataset.drop); const inp = $('input', d);
      const set = (files) => { collect(); fileSlots[i] = Object.assign(fileSlots[i] || {}, { files: [...files] }); draw1(); };
      d.onclick = () => inp.click(); inp.onchange = () => set(inp.files);
      d.ondragover = (e) => { e.preventDefault(); d.classList.add('over'); }; d.ondragleave = () => d.classList.remove('over');
      d.ondrop = (e) => { e.preventDefault(); set(e.dataTransfer.files); };
    });
    $('[data-close2]', foot).onclick = m.close;
    if (editing) $('[data-save]', foot).onclick = save; else $('[data-next]', foot).onclick = () => { collect(); if (validate()) draw2(); };
  };
  const validate = () => {
    let ok = true;
    $$('.field.bad', body).forEach((x) => x.classList.remove('bad'));
    recs.forEach((rec, i) => fields.forEach((f) => {
      if (f.req && (rec[f.k] === undefined || rec[f.k] === null || String(rec[f.k]).trim() === '')) { ok = false; const el = $$('.rec', body)[i] && $(`[data-field="${f.k}"]`, $$('.rec', body)[i]); if (el) el.classList.add('bad'); }
    }));
    if (!ok) { toast('Vui lòng nhập đủ các ô bắt buộc (đánh dấu đỏ)', true); const b = $('.field.bad', body); if (b) b.scrollIntoView({ block: 'center' }); }
    return ok;
  };
  const draw2 = () => {
    step = 2;
    const show = fields.filter((f) => f.req || ['code', 'status', 'value', 'amount'].includes(f.k)).slice(0, 8);
    body.innerHTML = `<div class="steps"><span>Bước 1/2</span><div><b>Nhập thông tin</b></div><span class="on">Bước 2/2</span><div><b>Kiểm tra & lưu</b><small>Xem lại ${recs.length} bản ghi trước khi lưu</small></div></div>
      <div class="table-wrap"><table class="dt"><thead><tr><th>#</th>${show.map((f) => `<th>${esc(f.label)}</th>`).join('')}${opts.files ? '<th>File</th>' : ''}</tr></thead>
      <tbody>${recs.map((rec, i) => `<tr><td>${i + 1}</td>${show.map((f) => `<td>${esc(f.k === 'code' && !rec.code ? '(tự sinh)' : fieldText(f, rec[f.k], rec.currency))}</td>`).join('')}${opts.files ? `<td>${((fileSlots[i] || {}).files || []).length} file</td>` : ''}</tr>`).join('')}</tbody></table></div>
      <div class="msg ok">${ic('check')} Dữ liệu hợp lệ. Bấm "Lưu dữ liệu" để ghi vào hệ thống.</div>`;
    foot.innerHTML = `<button class="btn" data-back>${ic('back')} Quay lại</button><button class="btn primary" data-save>${ic('save')} Lưu dữ liệu</button>`;
    $('[data-back]', foot).onclick = draw1; $('[data-save]', foot).onclick = save;
  };
  async function save() {
    if (editing) { collect(); if (!validate()) return; }
    const b = $('[data-save]', foot); b.disabled = true; b.textContent = 'Đang lưu...';
    try {
      let ids;
      if (editing) { await api('PUT', `/api/r/${resName}/${opts.record.id}`, recs[0]); ids = [opts.record.id]; }
      else ids = (await api('POST', `/api/r/${resName}`, recs)).ids;
      let nf = 0;
      if (opts.files) for (let i = 0; i < ids.length; i++) {
        const slot = fileSlots[i]; if (!slot || !slot.files || !slot.files.length) continue;
        const fd = new FormData();
        fd.append('contract_id', resName === 'contracts' ? ids[i] : recs[i].contract_id);
        fd.append('module', opts.files.module); if (resName !== 'contracts') fd.append('ref_id', ids[i]);
        fd.append('category', slot.category || 'Khác'); fd.append('note', slot.note || '');
        slot.files.forEach((f) => fd.append('files', f)); await api('POST', '/api/files', fd); nf += slot.files.length;
      }
      m.close(); toast(editing ? 'Đã lưu thay đổi' : `Đã lưu ${ids.length} bản ghi${nf ? ` và ${nf} file` : ''}`);
      await loadData(); if (opts.onSaved) opts.onSaved(ids); else route();
    } catch (e) { toast(e.message, true); b.disabled = false; b.innerHTML = `${ic('save')} ${editing ? 'Lưu thay đổi' : 'Lưu dữ liệu'}`; if (step === 2 && !editing) draw1(); }
  }
  draw1();
}
async function softDelete(resName, rows) {
  await api('DELETE', `/api/r/${resName}`, { ids: rows.map((r) => r.id) });
  toast(`Đã chuyển ${rows.length} bản ghi vào thùng rác`); await loadData(); route();
}
function openUpload(preset = {}) {
  if (!D.contracts.length) return toast('Cần tạo hợp đồng trước khi tải tài liệu', true);
  let files = [];
  const m = modal(`<div class="m-head"><div><h2>Tải lên tài liệu</h2><p class="muted small">Tài liệu được gắn với đúng hồ sơ hợp đồng và phân hệ nghiệp vụ.</p></div><button class="ib" data-close>${ic('x')}</button></div>
    <div class="m-body"><div class="form-grid">
      <div class="field span2"><label>Hợp đồng <b class="req">*</b></label><select name="contract_id">${D.contracts.map((c) => `<option value="${c.id}" ${Number(preset.contract_id) === c.id ? 'selected' : ''}>${esc(c._label)}</option>`).join('')}</select></div>
      <div class="field"><label>Thuộc phân hệ</label><select name="module">${MODULES.map((x) => `<option ${x === (preset.module || 'Hợp đồng') ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
      <div class="field"><label>Loại tài liệu</label><select name="category">${catVals('Loại tài liệu').map((x) => `<option ${x === preset.category ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
      <div class="field span2"><label>Ghi chú</label><input name="note"></div>
      <div class="field span3"><div class="drop big">${ic('upload')}<b>Chọn hoặc kéo thả file vào đây</b><small>Có thể chọn nhiều file cùng lúc</small><input type="file" multiple hidden></div></div>
    </div></div><div class="m-foot"><button class="btn" data-close>Hủy</button><button class="btn primary" data-up>${ic('upload')} Tải lên</button></div>`, { wide: true });
  const d = $('.drop', m.el); const inp = $('input[type=file]', d);
  const set = (fl) => { files = [...fl]; $('small', d).textContent = files.map((f) => f.name).join(', ') || 'Chưa chọn file'; };
  d.onclick = () => inp.click(); inp.onchange = () => set(inp.files);
  d.ondragover = (e) => { e.preventDefault(); d.classList.add('over'); }; d.ondragleave = () => d.classList.remove('over');
  d.ondrop = (e) => { e.preventDefault(); d.classList.remove('over'); set(e.dataTransfer.files); };
  $('[data-up]', m.el).onclick = async () => {
    if (!files.length) return toast('Chưa chọn file', true);
    const fd = new FormData(); ['contract_id', 'module', 'category', 'note'].forEach((k) => fd.append(k, $(`[name=${k}]`, m.el).value));
    if (preset.ref_id) fd.append('ref_id', preset.ref_id);
    files.forEach((f) => fd.append('files', f));
    try { await api('POST', '/api/files', fd); m.close(); toast(`Đã tải lên ${files.length} file`); await loadData(); route(); } catch (e) { toast(e.message, true); }
  };
}

// ---------- Đăng nhập / Đăng ký ----------
function renderAuth(mode = 'login', notice) {
  document.getElementById('root').innerHTML = `${MOCK ? MOCK.banner() : ''}
  <div class="auth"><div class="auth-art"><div class="logo xl"><img src="${LOGO_SRC}" alt="NextGen"></div><h1>Quản lý hợp đồng<br>tập trung, đúng hạn</h1><p>Hồ sơ hợp đồng, phụ lục, nghiệm thu, thanh toán và tài liệu ở cùng một nơi cho toàn công ty.</p></div>
  <div class="auth-card">
    <h2>${mode === 'login' ? 'Đăng nhập' : 'Đăng ký tài khoản'}</h2>
    <div class="tabs"><button data-m="login" class="${mode === 'login' ? 'on' : ''}">Đăng nhập</button><button data-m="register" class="${mode === 'register' ? 'on' : ''}">Đăng ký</button></div>
    <div id="authMsg">${notice ? `<div class="msg ok">${esc(notice)}</div>` : ''}</div>
    <form id="f">${mode === 'login' ? `
      <div class="field"><label>Tên đăng nhập</label><input name="username" autocomplete="username" required autofocus></div>
      <div class="field"><label>Mật khẩu</label><input name="password" type="password" autocomplete="current-password" required></div>
      <button class="btn primary block">Đăng nhập</button>${MOCK ? '<p class="muted small">Tài khoản demo: <b>admin</b> / <b>123456</b></p>' : ''}` : `
      <div class="field"><label>Họ và tên *</label><input name="full_name" required></div>
      <div class="field"><label>Tên đăng nhập *</label><input name="username" required placeholder="vd: nguyenvana"></div>
      <div class="field"><label>Email</label><input name="email" type="email"></div>
      <div class="field"><label>Phòng ban</label><input name="department"></div>
      <div class="field"><label>Mật khẩu * (tối thiểu 8 ký tự)</label><input name="password" type="password" required minlength="8"></div>
      <div class="field"><label>Nhập lại mật khẩu *</label><input name="password2" type="password" required></div>
      <button class="btn primary block">Tạo tài khoản</button><p class="muted small">Tài khoản mới cần quản trị viên duyệt trước khi sử dụng.</p>`}
    </form></div></div>`;
  $$('.tabs button').forEach((b) => (b.onclick = () => renderAuth(b.dataset.m)));
  $('#f').onsubmit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    try {
      if (mode === 'login') { me = (await api('POST', '/api/auth/login', d)).user; await loadData(); if (!location.hash || location.hash === '#') location.hash = '#/dashboard'; route(); }
      else { if (d.password !== d.password2) throw new Error('Hai mật khẩu không khớp'); renderAuth('login', (await api('POST', '/api/auth/register', d)).message); }
    } catch (err) { $('#authMsg').innerHTML = `<div class="msg err">${esc(err.message)}</div>`; }
  };
}

// ---------- Điều hướng ----------
async function route() {
  if (!me) return renderAuth();
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  const page = parts[0] || 'dashboard';
  const fn = PAGES[page];
  if (!fn) { location.hash = '#/dashboard'; return; }
  const nav = page === 'tai-khoan' ? '' : page;
  const y = window.scrollY; const same = G.lastHash === location.hash; G.lastHash = location.hash;
  shell(nav);
  try { await fn(parts[1], parts[2]); if (same) window.scrollTo(0, y); } catch (err) {
    if (err.status === 401) { me = null; return renderAuth(); }
    setMain(`<div class="msg err">${esc(err.message)}</div>`);
  }
}
window.addEventListener('hashchange', route);
(async function boot() {
  try { me = (await api('GET', '/api/auth/me')).user; await loadData(); } catch { me = null; }
  route();
})();
