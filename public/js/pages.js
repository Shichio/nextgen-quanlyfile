/* NextGen – các màn hình */
'use strict';
const PAGES = {};
const MONTHS = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];
const REPORT_TABS = (on) => `<div class="pills">${[['dashboard', 'Dashboard'], ['bao-cao-tong-hop', 'Báo cáo tổng hợp'], ['bao-cao-cong-no', 'Báo cáo công nợ'], ['bao-cao-thanh-toan', 'Báo cáo thanh toán']].map(([k, t]) => `<a href="#/${k}" class="${k === on ? 'on' : ''}">${t}</a>`).join('')}</div>`;
const periodText = () => (G.year ? `Năm ${G.year}` : 'Tất cả các năm');
const monthSeries = (rows, dateF, valF) => { const a = Array(12).fill(0); rows.forEach((r) => { const d = dateF(r); if (d) a[Number(String(d).slice(5, 7)) - 1] += valF(r); }); return a; };
const yearForCharts = () => G.year || String(new Date().getFullYear());

/* Trang danh sách chuẩn cho một phân hệ */
function resourcePage(o) {
  const r = RESOURCES[o.res];
  const editable = can.edit() && (!r.adminWrite || can.admin());
  setMain(head(o.title, o.sub, `${editable && o.add !== false ? btn('add', 'plus', 'Thêm mới', 'primary') : ''}${o.extraBtns || ''}${btn('xls', 'sheet', 'Xuất Excel', 'xl')}${btn('pdf', 'printer', 'Xuất PDF', 'pdfb')}`, o.tabs || '') + (o.top || '') + '<div id="tbl"></div>');
  const actions = [];
  if (o.view) actions.push({ icon: 'eye', title: 'Xem hồ sơ', tone: 'blue', fn: o.view });
  if (editable) actions.push({ icon: 'edit', title: 'Sửa', tone: 'amber', fn: (row) => openRecordForm(o.res, { record: row, hide: o.hide }) });
  if (editable && o.files) actions.push({ icon: 'clip', title: 'Đính kèm tài liệu', tone: 'violet', fn: (row) => openUpload({ contract_id: o.res === 'contracts' ? row.id : row.contract_id, module: o.files.module, ref_id: o.res === 'contracts' ? '' : row.id }) });
  if (editable) actions.push({ icon: 'trash', title: 'Xóa', tone: 'red', fn: async (row) => { if (await askConfirm(`Chuyển "${row.code || row[r.labelKey] || ''}" vào thùng rác?`, { ok: 'Xóa', danger: true })) softDelete(o.res, [row]); } });
  const t = mountTable($('#tbl'), { id: o.res + (o.id || ''), title: o.title, exportName: o.title, rows: o.rows, cols: o.cols, filters: o.filters, date: o.date, actions, onRowClick: o.view, onDelete: editable ? (rows) => softDelete(o.res, rows) : null, sort: o.sort, rowClass: o.rowClass });
  if ($('#add')) $('#add').onclick = () => openRecordForm(o.res, { preset: o.preset, files: o.files, hide: o.hide });
  $('#xls').onclick = t.exportExcel; $('#pdf').onclick = t.print;
  if (o.after) o.after();
}
// Số tiền ở nhóm Tổng quan: mặc định ẩn. Chỉ quản trị viên bấm "Hiện số tiền" mới thấy (trong phiên làm việc hiện tại).
const fmtInt = (v) => (Math.abs(v - Math.round(v)) < 1e-6 ? String(Math.round(v)) : '');
const MV = () => !!(typeof me !== 'undefined' && me && me.role === 'admin' && G.showMoney);
const moneyBtn = () => (me && me.role === 'admin' ? `<button class="btn ${G.showMoney ? 'warnb' : ''}" data-mtg="1" title="Chỉ quản trị viên thấy nút này">${ic(G.showMoney ? 'eye' : 'key')}${G.showMoney ? 'Ẩn số tiền' : 'Hiện số tiền'}</button>` : '');
const moneyNote = () => (MV() ? '' : `<div class="msg money-note">${ic('key')}Số tiền đang được ẩn ở nhóm Tổng quan vì là thông tin nhạy cảm.${me && me.role === 'admin' ? ' Quản trị viên có thể bấm "Hiện số tiền" để xem tạm thời.' : ''}</div>`);
document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-mtg]')) { G.showMoney = !G.showMoney; route(); } });
const cCol = { k: 'contract', label: 'Hợp đồng', v: (r) => (r._c ? r._c.code || r._c.contract_no : ''), html: (r) => cLink(r._c) };
const cTitleCol = { k: 'ctitle', label: 'Tên hợp đồng', v: (r) => (r._c ? r._c.title : ''), w: 180 };
const contractFilter = { k: 'contract_id', label: 'Hợp đồng', optsFn: () => D.contracts.map((c) => [c.id, c.code || c.contract_no]), match: (r, v) => Number(r.contract_id) === Number(v) };
const partnerFilter = { k: 'partner', label: 'Đối tác', optsFn: () => D.partners.map((p) => [p.id, p.name]), match: (r, v) => Number((r._c || r).partner_id) === Number(v) };

// ================= TỔNG QUAN =================
PAGES.dashboard = () => {
  const cs = D.contracts.filter(cYear);
  const plans = D.payment_plans;
  const late = plans.filter((p) => p._state === 'Quá hạn').sort((a, b) => b._late - a._late);
  const recent = D.contracts.slice().sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at))).slice(0, 8);
  const y = yearForCharts();
  const valM = monthSeries(D.contracts.filter((c) => String(c.sign_date || c.start_date || '').startsWith(y)), (c) => c.sign_date || c.start_date, (c) => c._value);
  const T = today(); const expM = Array(12).fill(0); const expL = [];
  for (let i = 0; i < 12; i++) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + i); const k = localISO(d).slice(0, 7); expL.push(`T${d.getMonth() + 1}`); expM[i] = D.contracts.filter((c) => ACTIVE.includes(c.status) && String(c._end).slice(0, 7) === k && c._end >= T).length; }
  const pState = ['Đã thanh toán', 'Thanh toán một phần', 'Chưa đến hạn', 'Sắp đến hạn', 'Quá hạn'];
  const pColors = ['#16a34a', '#0284c7', '#94a3b8', '#f28c18', '#dc2626'];
  const files = D.files.slice().sort((a, b) => String(b.uploaded_at).localeCompare(String(a.uploaded_at))).slice(0, 5);
  setMain(head('Dashboard quản lý hợp đồng', `Tổng quan tình hình hợp đồng, thanh toán và công việc cần xử lý · ${periodText()}`, `${moneyBtn()}${can.edit() ? '<a class="btn primary" href="#/hop-dong/them">' + ic('plus') + 'Tạo hợp đồng</a>' : ''}<button class="btn" onclick="loadData().then(route)">${ic('refresh')}Làm mới</button>`, REPORT_TABS('dashboard')) + moneyNote() + `
    <div class="kpis k6">
      ${kpi('file', 'Tổng số hợp đồng', fmtNum(cs.length), MV() ? `${fmtShort(sum(cs, '_value'))} giá trị` : `${cs.filter((c) => ACTIVE.includes(c.status)).length} đang hiệu lực`, 'teal')}
      ${kpi('play', 'Đang thực hiện', fmtNum(cs.filter((c) => c.status === 'Đang thực hiện').length), `${cs.filter((c) => c.status === 'Đã ký').length} đã ký chờ triển khai`, 'blue')}
      ${kpi('clock', 'Sắp hết hạn', fmtNum(D.contracts.filter((c) => c._state === 'Sắp hết hạn').length), `trong ${D.settings.expiring_days} ngày tới`, 'orange')}
      ${kpi('alert', 'Đã hết hạn', fmtNum(D.contracts.filter((c) => c._state === 'Đã hết hạn').length), 'chưa cập nhật trạng thái', 'red')}
      ${kpi('list', 'Chờ thanh lý', fmtNum(cs.filter((c) => c.status === 'Chờ thanh lý').length), `${cs.filter((c) => c.status === 'Đã thanh lý').length} đã thanh lý`, 'violet')}
      ${MV() ? kpi('wallet', 'Còn phải thanh toán', fmtShort(sum(cs.filter((c) => c.currency !== 'USD' && c.currency !== 'EUR'), '_remain')), late.length ? `<span class="bad">${fmtShort(sum(late, '_remain'))} quá hạn</span>` : 'không có khoản quá hạn', 'green') : kpi('wallet', 'Đợt thanh toán quá hạn', fmtNum(late.length), `${plans.filter((p) => p._state === 'Sắp đến hạn').length} đợt sắp đến hạn`, late.length ? 'red' : 'green')}
    </div>
    <div class="g-main">
      ${card('Danh sách hợp đồng gần đây', 'clock', `<div class="table-wrap"><table class="dt compact"><thead><tr><th>Mã hợp đồng</th><th>Tên hợp đồng</th><th>Đối tác</th><th>Ngày hết hạn</th>${MV() ? '<th class="num">Giá trị</th>' : '<th>Tiến độ</th>'}<th>Trạng thái</th><th>Người phụ trách</th></tr></thead><tbody>
        ${recent.map((c) => `<tr class="click" onclick="location.hash='#/ho-so/${c.id}'"><td>${cLink(c)}</td><td>${esc(c.title)}</td><td>${esc(c._partner)}</td><td>${fmtDate(c._end)}</td>${MV() ? `<td class="num">${fmtMoney(c._value, c.currency)}</td>` : `<td>${bar(c._progress)}</td>`}<td>${chip(c._state)}</td><td>${esc(c._owner)}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">Chưa có hợp đồng</td></tr>'}</tbody></table></div>`, '<a class="btn sm" href="#/hop-dong">Xem tất cả ' + ic('chev') + '</a>')}
      ${card('Cảnh báo cần xử lý', 'bell', `<ul class="alerts">${late.slice(0, 6).map((p) => `<li onclick="location.hash='#/ho-so/${p._c.id}/thanh-toan'"><span class="ai t-red">${ic('alert')}</span><div><b>${esc(p.code || '')}</b><small>${esc(p._c.title)} · ${esc(p.phase)}</small></div><em>Quá hạn ${p._late} ngày<br>${fmtDate(p.due_date)}</em></li>`).join('') || '<li class="empty small">Không có khoản thanh toán quá hạn 👍</li>'}</ul>`, '<a class="btn sm" href="#/thong-bao">Xem tất cả ' + ic('chev') + '</a>')}
    </div>
    <div class="g2">
      ${MV() ? card(`Giá trị hợp đồng theo tháng (${y})`, 'chart', chartBars(MONTHS, [{ name: 'Giá trị', data: valM }])) : card(`Số hợp đồng ký theo tháng (${y})`, 'chart', chartBars(MONTHS, [{ name: 'Số hợp đồng', data: monthSeries(D.contracts.filter((c) => String(c.sign_date || c.start_date || '').startsWith(y)), (c) => c.sign_date || c.start_date, () => 1) }], { fmt: fmtInt }))}
      ${card('Tình trạng thanh toán', 'refresh', chartDonut(pState.map((s, i) => [s, plans.filter((p) => p._state === s).length, pColors[i]]), { sub: 'đợt thanh toán' }))}
      ${card('Hợp đồng sắp hết hạn (12 tháng tới)', 'clock', chartLine(expL, [{ name: 'Số HĐ hết hạn', data: expM, color: '#f28c18' }], { fmt: fmtInt }))}
      ${card('Tiến độ hợp đồng theo trạng thái', 'layers', stackRows(CONTRACT_STATUSES.filter((s) => cs.some((c) => c.status === s)).map((s) => { const g = cs.filter((c) => c.status === s); return [s, [g.filter((c) => c._progress >= 100).length, g.filter((c) => c._progress > 0 && c._progress < 100).length, g.filter((c) => !c._progress).length]]; }), [['Hoàn thành', '#16a34a'], ['Đang làm', '#f28c18'], ['Chưa bắt đầu', '#cbd5e1']]))}
    </div>
    <div class="g2">
      ${card('Tài liệu gần đây', 'folder', `<ul class="docs">${files.map((f) => `<li>${ic('file')}<div><a href="${fileUrl(f.id, true)}" target="_blank">${esc(f.original_name)}</a><small>${fmtDT(f.uploaded_at)} · ${esc(f._by)} · ${cLink(f._c)}</small></div></li>`).join('') || '<li class="empty small">Chưa có tài liệu</li>'}</ul>`, '<a class="btn sm" href="#/tai-lieu">Xem tất cả ' + ic('chev') + '</a>')}
      ${MV() ? card('Top đối tác theo giá trị', 'building', hbars(Object.entries(groupBy(cs, (c) => c._partner || '—')).map(([n, g]) => [n, sum(g, '_value')]).sort((a, b) => b[1] - a[1]).slice(0, 6))) : card('Top đối tác theo số hợp đồng', 'building', hbars(Object.entries(groupBy(cs, (c) => c._partner || '—')).map(([n, g]) => [n, g.length]).sort((a, b) => b[1] - a[1]).slice(0, 6), { fmt: fmtNum }))}
    </div>`);
};

PAGES['bao-cao-tong-hop'] = () => {
  const cs = D.contracts.filter(cYear); const y = yearForCharts();
  const ys = D.contracts.filter((c) => String(c.sign_date || c.start_date || '').startsWith(y));
  const byType = Object.entries(groupBy(cs, (c) => c.type || 'Khác')).map(([k, g]) => [k, g.length]);
  const apps = D.appendices.filter((a) => cYear(a._c)); const accs = D.acceptances.filter((a) => cYear(a._c));
  const paidRatio = sum(cs, '_value') ? (100 * sum(cs, '_paid')) / sum(cs, '_value') : 0;
  setMain(head('Báo cáo tổng hợp', `Tổng hợp hợp đồng, ${MV() ? 'giá trị, ' : 'tiến độ, '}phụ lục và nghiệm thu · ${periodText()}`, moneyBtn() + btn('xls', 'sheet', 'Xuất Excel', 'xl') + btn('pdf', 'printer', 'Xuất PDF', 'pdfb'), REPORT_TABS('bao-cao-tong-hop')) + moneyNote() + `
    <div class="kpis k6">${kpi('file', 'Tổng hợp đồng', fmtNum(cs.length), '', 'teal')}${MV() ? kpi('dollar', 'Tổng giá trị hiệu lực', fmtShort(sum(cs, '_value')), 'đã gồm phụ lục', 'blue') + kpi('check2', 'Đã thanh toán', fmtShort(sum(cs, '_paid')), `${Math.round(paidRatio)}% giá trị`, 'green') + kpi('wallet', 'Còn phải thanh toán', fmtShort(sum(cs, '_remain')), '', 'orange')
      : kpi('play', 'Đang thực hiện', fmtNum(cs.filter((c) => c.status === 'Đang thực hiện').length), '', 'blue') + kpi('refresh', 'Tiến độ trung bình', Math.round(cs.length ? sum(cs, '_progress') / cs.length : 0) + '%', 'các hợp đồng trong kỳ', 'green') + kpi('clock', 'Sắp / đã hết hạn', fmtNum(cs.filter((c) => c._state === 'Sắp hết hạn' || c._state === 'Đã hết hạn').length), '', 'orange')}${kpi('layers', 'Phụ lục', fmtNum(apps.length), `${apps.filter((a) => a.status === 'Đã ký').length} đã ký`, 'violet')}${kpi('shield', 'Nghiệm thu', fmtNum(accs.length), `${accs.filter((a) => a.status === 'Đã nghiệm thu').length} đã nghiệm thu`, 'amber')}</div>
    <div class="g3">
      ${MV() ? card(`Giá trị hợp đồng ký theo tháng (${y})`, 'chart', chartBars(MONTHS, [{ name: 'Giá trị', data: monthSeries(ys, (c) => c.sign_date || c.start_date, (c) => c._value) }])) : card('Tiến độ trung bình theo loại hợp đồng', 'refresh', hbars(Object.entries(groupBy(cs, (c) => c.type || 'Khác')).map(([k, g]) => [k, Math.round(sum(g, '_progress') / g.length)]).sort((a, b) => b[1] - a[1]), { fmt: (v) => v + '%', max: 100 }))}
      ${card('Cơ cấu loại hợp đồng', 'grid', chartDonut(byType, { sub: 'hợp đồng' }))}
      ${card('Trạng thái hợp đồng', 'list', hbars(CONTRACT_STATUSES.map((s) => [s, cs.filter((c) => c.status === s).length]).filter((x) => x[1]), { fmt: fmtNum }))}
      ${card(`Số hợp đồng mới theo tháng (${y})`, 'chart', chartLine(MONTHS, [{ name: 'Số HĐ', data: monthSeries(ys, (c) => c.sign_date || c.start_date, () => 1) }], { fmt: fmtInt }))}
      ${MV() ? card('Top đối tác theo giá trị', 'building', hbars(Object.entries(groupBy(cs, (c) => c._partner || '—')).map(([n, g]) => [n, sum(g, '_value')]).sort((a, b) => b[1] - a[1]).slice(0, 7))) : card('Top đối tác theo số hợp đồng', 'building', hbars(Object.entries(groupBy(cs, (c) => c._partner || '—')).map(([n, g]) => [n, g.length]).sort((a, b) => b[1] - a[1]).slice(0, 7), { fmt: fmtNum }))}
      ${MV() ? card('Tỷ lệ đã thanh toán', 'percent', chartDonut([['Đã thanh toán', sum(cs, '_paid'), '#16a34a'], ['Còn lại', sum(cs, '_remain'), '#e2e8f0']], { center: Math.round(paidRatio) + '%', sub: 'đã thu', fmt: fmtShort })) : card('Tình trạng tiến độ', 'percent', chartDonut([['Hoàn thành', cs.filter((c) => c._progress >= 100).length, '#16a34a'], ['Đang làm', cs.filter((c) => c._progress > 0 && c._progress < 100).length, '#f28c18'], ['Chưa bắt đầu', cs.filter((c) => !c._progress).length, '#cbd5e1']], { sub: 'hợp đồng' }))}
    </div><div id="tbl"></div>`);
  const t = mountTable($('#tbl'), { id: 'rpt-sum', title: 'Báo cáo tổng hợp hợp đồng', rows: cs, onRowClick: (c) => (location.hash = '#/ho-so/' + c.id), cols: [
    { k: 'code', label: 'Mã HĐ', html: (c) => cLink(c) }, { k: 'title', label: 'Tên hợp đồng', w: 180 }, { k: '_partner', label: 'Đối tác' }, { k: 'type', label: 'Loại' }, { k: 'department', label: 'Bộ phận' },
    { k: 'sign_date', label: 'Ngày ký', html: (c) => fmtDate(c.sign_date), x: (c) => fmtDate(c.sign_date) }, ...(MV() ? [{ k: '_value', label: 'Giá trị hiệu lực', num: true }, { k: '_paid', label: 'Đã thanh toán', num: true }, { k: '_remain', label: 'Còn lại', num: true }] : [{ k: '_end', label: 'Ngày hết hạn', html: (c) => fmtDate(c._end), x: (c) => fmtDate(c._end) }]),
    { k: '_progress', label: 'Tiến độ', v: (c) => Math.round(c._progress), html: (c) => bar(c._progress) }, { k: '_state', label: 'Trạng thái', html: (c) => chip(c._state) }],
    filters: [{ k: 'type', label: 'Loại hợp đồng', optsFn: () => catVals('Loại hợp đồng') }, { k: 'department', label: 'Bộ phận', optsFn: () => catVals('Bộ phận') }, { k: '_state', label: 'Trạng thái', opts: [...CONTRACT_STATUSES, 'Sắp hết hạn', 'Đã hết hạn'] }] });
  $('#xls').onclick = t.exportExcel; $('#pdf').onclick = t.print;
};

PAGES['bao-cao-cong-no'] = () => {
  const cs = D.contracts.filter((c) => cYear(c) && !['Dự thảo', 'Đã hủy'].includes(c.status));
  const owing = cs.filter((c) => c._remain > 0);
  const oPlans = D.payment_plans.filter((p) => p._state === 'Quá hạn' && cYear(p._c));
  setMain(head('Báo cáo công nợ', `Công nợ phải thu theo hợp đồng và đối tác · ${periodText()}`, moneyBtn() + btn('xls', 'sheet', 'Xuất Excel', 'xl') + btn('pdf', 'printer', 'Xuất PDF', 'pdfb'), REPORT_TABS('bao-cao-cong-no')) + moneyNote() + `
    <div class="kpis k5">${MV() ? kpi('dollar', 'Tổng giá trị phải thu', fmtShort(sum(cs, '_value')), '', 'teal') + kpi('check2', 'Đã thu', fmtShort(sum(cs, '_paid')), '', 'green') + kpi('wallet', 'Còn phải thu', fmtShort(sum(cs, '_remain')), '', 'orange') + kpi('alert', 'Nợ quá hạn', fmtShort(sum(cs, '_overdue')), `${cs.filter((c) => c._overdue > 0).length} hợp đồng`, 'red')
      : kpi('file', 'Hợp đồng theo dõi', fmtNum(cs.length), '', 'teal') + kpi('check2', 'Đã thu đủ', fmtNum(cs.filter((c) => c._remain <= 0).length), 'hợp đồng', 'green') + kpi('clock', 'Đợt sắp đến hạn', fmtNum(D.payment_plans.filter((p) => p._state === 'Sắp đến hạn' && cYear(p._c)).length), '', 'orange') + kpi('alert', 'Đợt quá hạn', fmtNum(oPlans.length), `${cs.filter((c) => c._overdue > 0).length} hợp đồng`, 'red')}${kpi('file', 'Hợp đồng còn nợ', fmtNum(owing.length), `/${cs.length} hợp đồng`, 'violet')}</div>
    <div class="g2">
      ${MV() ? card('Công nợ theo đối tác', 'building', stackRows(Object.entries(groupBy(owing, (c) => c._partner || '—')).map(([n, g]) => [n, [sum(g, '_overdue'), sum(g, '_remain') - sum(g, '_overdue')]]).sort((a, b) => sum(b[1]) - sum(a[1])).slice(0, 8), [['Quá hạn', '#dc2626'], ['Trong hạn', '#2573bb']])) : card('Hợp đồng còn nợ theo đối tác', 'building', stackRows(Object.entries(groupBy(owing, (c) => c._partner || '—')).map(([n, g]) => [n, [g.filter((c) => c._overdue > 0).length, g.filter((c) => !(c._overdue > 0)).length]]).sort((a, b) => sum(b[1]) - sum(a[1])).slice(0, 8), [['Có quá hạn', '#dc2626'], ['Trong hạn', '#2573bb']]))}
      ${card('Tuổi nợ quá hạn', 'clock', (() => { const b = [['1–30 ngày', 0, '#f59e0b'], ['31–60 ngày', 0, '#f97316'], ['61–90 ngày', 0, '#ef4444'], ['Trên 90 ngày', 0, '#991b1b']]; oPlans.forEach((p) => { b[p._late <= 30 ? 0 : p._late <= 60 ? 1 : p._late <= 90 ? 2 : 3][1] += MV() ? p._remain : 1; }); return chartDonut(b, MV() ? { fmt: fmtShort, sub: 'nợ quá hạn' } : { sub: 'đợt quá hạn' }); })())}
    </div><div id="tbl"></div>`);
  const t = mountTable($('#tbl'), debtTable('rpt-debt', 'Báo cáo công nợ hợp đồng', cs));
  $('#xls').onclick = t.exportExcel; $('#pdf').onclick = t.print;
};
function debtTable(id, title, rows) {
  return { id, title, rows, onRowClick: (c) => (location.hash = `#/ho-so/${c.id}/thanh-toan`), sort: { k: '_remain', dir: 'desc' }, rowClass: (c) => (c._overdue > 0 ? 'row-bad' : ''), cols: [
    { k: 'code', label: 'Mã HĐ', html: (c) => cLink(c) }, { k: 'title', label: 'Tên hợp đồng', w: 180 }, { k: '_partner', label: 'Đối tác' }, { k: 'currency', label: 'Tiền tệ' },
    ...(MV() || !String(id).startsWith('rpt') ? [{ k: '_value', label: 'Giá trị hiệu lực', num: true }, { k: '_paid', label: 'Đã thanh toán', num: true }, { k: '_remain', label: 'Còn phải thanh toán', num: true },
    { k: '_overdue', label: 'Quá hạn', num: true, html: (c) => (c._overdue ? `<b class="bad">${fmtNum(c._overdue)}</b>` : '0') }]
      : [{ k: 'ovd', label: 'Đợt quá hạn', v: (c) => D.payment_plans.filter((p) => p._c === c && p._state === 'Quá hạn').length, html: (c) => { const n = D.payment_plans.filter((p) => p._c === c && p._state === 'Quá hạn').length; return n ? `<b class="bad">${n}</b>` : '0'; } }]),
    { k: 'pct', label: '% đã thu', v: (c) => (c._value ? Math.round((100 * c._paid) / c._value) : 0), html: (c) => bar(c._value ? (100 * c._paid) / c._value : 0) },
    { k: 'next', label: 'Đợt kế tiếp', w: 200, v: (c) => { const p = D.payment_plans.filter((x) => x._c === c && x._remain > 0).sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))[0]; return p ? `${p.phase} – ${fmtDate(p.due_date)}` : ''; } }],
    filters: [partnerFilter, { k: 'debt', label: 'Tình trạng', opts: ['Còn nợ', 'Có quá hạn', 'Đã thu đủ'], match: (c, v) => (v === 'Còn nợ' ? c._remain > 0 : v === 'Có quá hạn' ? c._overdue > 0 : c._remain <= 0) }] };
}

PAGES['bao-cao-thanh-toan'] = () => {
  const y = yearForCharts();
  const plans = D.payment_plans.filter((p) => inYear(p.due_date)); const pays = D.payments.filter((p) => inYear(p.pay_date));
  const ratio = sum(plans, 'amount') ? (100 * sum(plans, '_paid')) / sum(plans, 'amount') : 0;
  const planM = monthSeries(D.payment_plans.filter((p) => String(p.due_date).startsWith(y)), (p) => p.due_date, (p) => p.amount || 0);
  const payM = monthSeries(D.payments.filter((p) => String(p.pay_date).startsWith(y)), (p) => p.pay_date, (p) => p.amount || 0);
  let acc = 0; const cum = payM.map((v) => (acc += v));
  const pState = ['Đã thanh toán', 'Thanh toán một phần', 'Chưa đến hạn', 'Sắp đến hạn', 'Quá hạn']; const pColors = ['#16a34a', '#0284c7', '#94a3b8', '#f28c18', '#dc2626'];
  const cnt = (arr, s) => arr.filter((p) => p._state === s).length;
  const planC = monthSeries(D.payment_plans.filter((p) => String(p.due_date).startsWith(y)), (p) => p.due_date, () => 1);
  const payC = monthSeries(D.payments.filter((p) => String(p.pay_date).startsWith(y)), (p) => p.pay_date, () => 1);
  let accC = 0; const cumC = payC.map((v) => (accC += v));
  setMain(head('Báo cáo thanh toán', `Kế hoạch và thực tế thanh toán · ${periodText()}`, moneyBtn() + btn('xls', 'sheet', 'Xuất Excel', 'xl') + btn('pdf', 'printer', 'Xuất PDF', 'pdfb'), REPORT_TABS('bao-cao-thanh-toan')) + moneyNote() + `
    <div class="kpis k6">${MV() ? kpi('calendar', 'Kế hoạch thanh toán', fmtShort(sum(plans, 'amount')), `${plans.length} đợt`, 'teal') + kpi('check2', 'Đã thanh toán (theo đợt)', fmtShort(sum(plans, '_paid')), '', 'green') + kpi('wallet', 'Còn phải thanh toán', fmtShort(sum(plans, '_remain')), '', 'orange') + kpi('alert', 'Quá hạn', fmtShort(sum(plans.filter((p) => p._state === 'Quá hạn'), '_remain')), `${plans.filter((p) => p._state === 'Quá hạn').length} đợt`, 'red') + kpi('dollar', 'Thực thu trong kỳ', fmtShort(sum(pays, 'amount')), `${pays.length} lần thanh toán`, 'blue')
      : kpi('calendar', 'Số đợt thanh toán', fmtNum(plans.length), 'trong kỳ', 'teal') + kpi('check2', 'Đã thanh toán đủ', fmtNum(cnt(plans, 'Đã thanh toán')), `${cnt(plans, 'Thanh toán một phần')} trả một phần`, 'green') + kpi('clock', 'Sắp đến hạn', fmtNum(cnt(plans, 'Sắp đến hạn')), `${cnt(plans, 'Chưa đến hạn')} chưa đến hạn`, 'orange') + kpi('alert', 'Quá hạn', fmtNum(cnt(plans, 'Quá hạn')), 'đợt', 'red') + kpi('dollar', 'Lần thanh toán', fmtNum(pays.length), 'trong kỳ', 'blue')}${kpi('percent', 'Tỷ lệ hoàn thành', Math.round(ratio) + '%', '', 'violet')}</div>
    <div class="g3">
      ${MV() ? card(`Kế hoạch và thực tế theo tháng (${y})`, 'chart', chartBars(MONTHS, [{ name: 'Kế hoạch', data: planM, color: '#94a3b8' }, { name: 'Thực thu', data: payM, color: '#2573bb' }])) : card(`Số đợt đến hạn và số lần thanh toán theo tháng (${y})`, 'chart', chartBars(MONTHS, [{ name: 'Đợt đến hạn', data: planC, color: '#94a3b8' }, { name: 'Lần thanh toán', data: payC, color: '#2573bb' }], { fmt: fmtInt }))}
      ${MV() ? card(`Lũy kế thực thu (${y})`, 'chart', chartLine(MONTHS, [{ name: 'Lũy kế', data: cum, color: '#16a34a' }])) : card(`Lũy kế số lần thanh toán (${y})`, 'chart', chartLine(MONTHS, [{ name: 'Lũy kế', data: cumC, color: '#16a34a' }], { fmt: fmtInt }))}
      ${card('Tình trạng các đợt thanh toán', 'refresh', chartDonut(pState.map((s, i) => [s, plans.filter((p) => p._state === s).length, pColors[i]]), { sub: 'đợt' }))}
      ${card('Phương thức thanh toán', 'wallet', hbars(Object.entries(groupBy(pays, (p) => p.method || 'Khác')).map(([k, g]) => [k, MV() ? sum(g, 'amount') : g.length]).sort((a, b) => b[1] - a[1]), MV() ? {} : { fmt: fmtNum }))}
      ${MV() ? card('Kế hoạch vs thực tế theo hợp đồng', 'file', stackRows(Object.values(groupBy(plans, (p) => p._c.id)).map((g) => [g[0]._c.code || g[0]._c.contract_no, [sum(g, '_paid'), sum(g, '_remain')]]).sort((a, b) => sum(b[1]) - sum(a[1])).slice(0, 7), [['Đã trả', '#16a34a'], ['Còn lại', '#f28c18']])) : card('Số đợt theo hợp đồng', 'file', stackRows(Object.values(groupBy(plans, (p) => p._c.id)).map((g) => [g[0]._c.code || g[0]._c.contract_no, [g.filter((p) => p._state === 'Đã thanh toán').length, g.filter((p) => p._state !== 'Đã thanh toán').length]]).sort((a, b) => sum(b[1]) - sum(a[1])).slice(0, 7), [['Đã trả đủ', '#16a34a'], ['Chưa xong', '#f28c18']]))}
      ${MV() ? card('Tỷ lệ hoàn thành', 'percent', chartDonut([['Đã thanh toán', sum(plans, '_paid'), '#16a34a'], ['Còn lại', sum(plans, '_remain'), '#e2e8f0']], { center: Math.round(ratio) + '%', sub: 'hoàn thành', fmt: fmtShort })) : card('Tỷ lệ đợt đã thanh toán đủ', 'percent', chartDonut([['Đã trả đủ', cnt(plans, 'Đã thanh toán'), '#16a34a'], ['Chưa xong', plans.length - cnt(plans, 'Đã thanh toán'), '#e2e8f0']], { center: (plans.length ? Math.round((100 * cnt(plans, 'Đã thanh toán')) / plans.length) : 0) + '%', sub: 'số đợt' }))}
    </div><div id="tbl"></div>`);
  const t = mountTable($('#tbl'), planTableCfg('rpt-pay', 'Danh sách đợt thanh toán', plans));
  $('#xls').onclick = t.exportExcel; $('#pdf').onclick = t.print;
};
function planTableCfg(id, title, rows) {
  return { id, title, rows, sort: { k: 'due_date', dir: 'asc' }, onRowClick: (p) => (location.hash = `#/ho-so/${p._c.id}/thanh-toan`), cols: [
    { k: 'code', label: 'Mã KH', cls: 'code' }, cCol, cTitleCol, { k: 'phase', label: 'Đợt thanh toán' }, { k: 'due_date', label: 'Ngày dự kiến', html: (p) => fmtDate(p.due_date), x: (p) => fmtDate(p.due_date) },
    ...(MV() || !String(id).startsWith('rpt') ? [{ k: 'amount', label: 'Phải thanh toán', num: true }, { k: '_paid', label: 'Đã thanh toán', num: true }, { k: '_remain', label: 'Còn lại', num: true }] : []),
    { k: '_state', label: 'Tình trạng', html: (p) => chip(p._state) + (p._late ? ` <small class="bad">${p._late} ngày</small>` : '') }],
    filters: [contractFilter, { k: '_state', label: 'Tình trạng', opts: ['Đã thanh toán', 'Thanh toán một phần', 'Chưa đến hạn', 'Sắp đến hạn', 'Quá hạn'] }], date: { label: 'Ngày dự kiến', v: (p) => p.due_date } };
}

PAGES['thong-bao'] = () => {
  const list = notifications(); const types = Object.entries(groupBy(list, (n) => n.type));
  const sel = G.noteType || '';
  setMain(head('Thông báo', 'Các việc cần xử lý được hệ thống tự phát hiện từ dữ liệu hợp đồng, thanh toán và tiến độ', moneyBtn()) + `
    <div class="kpis k6">${kpi('bell', 'Tổng thông báo', fmtNum(list.length), '', 'teal')}${['Quá hạn thanh toán', 'Sắp đến hạn thanh toán', 'Hợp đồng sắp hết hạn', 'Hợp đồng hết hạn', 'Mốc tiến độ trễ'].map((t, i) => kpi(['alert', 'clock', 'calendar', 'alert', 'list'][i], t, fmtNum(list.filter((n) => n.type === t).length), '', ['red', 'orange', 'amber', 'red', 'violet'][i])).join('')}</div>
    <div class="g-main">
      <section class="card"><div class="card-h"><h3>${ic('list')}Danh sách thông báo</h3><div class="pills sm"><a data-t="" class="${!sel ? 'on' : ''}">Tất cả (${list.length})</a>${types.map(([t, g]) => `<a data-t="${esc(t)}" class="${sel === t ? 'on' : ''}">${esc(t)} (${g.length})</a>`).join('')}</div></div>
        <ul class="notes">${list.filter((n) => !sel || n.type === sel).map((n) => `<li><span class="ai t-${n.tone}">${ic('bell')}</span><div><b>${esc(n.title)}</b> <span class="chip t-${n.tone}">${esc(n.type)}</span><small>${esc(n.detail)}</small></div><em>${esc(n.when)}</em><a class="btn sm" href="${n.link}">Xử lý ${ic('chev')}</a></li>`).join('') || '<li class="empty">Không có thông báo nào 🎉</li>'}</ul></section>
      ${card('Gợi ý xử lý', 'book', `<ul class="tips"><li><b>Quá hạn thanh toán:</b> liên hệ đối tác, ghi nhận thanh toán ở tab Thanh toán của hồ sơ khi đã nhận tiền.</li><li><b>Hợp đồng hết hạn:</b> chuyển trạng thái sang "Chờ thanh lý" hoặc ký phụ lục gia hạn.</li><li><b>Mốc tiến độ trễ:</b> cập nhật mốc trong hồ sơ hoặc điều chỉnh hạn.</li><li><b>Hồ sơ chưa đầy đủ:</b> tải bổ sung tài liệu và đổi Tình trạng hồ sơ thành "Đầy đủ".</li></ul>`)}
    </div>`);
  $$('[data-t]').forEach((a) => (a.onclick = () => { G.noteType = a.dataset.t; PAGES['thong-bao'](); }));
};

PAGES['huong-dan'] = () => {
  const S = [
    ['Bắt đầu', ['Quản trị viên vào <b>Danh mục → Danh mục dùng chung</b> để chỉnh loại hợp đồng, bộ phận, loại tài liệu cho đúng với công ty.', 'Khai báo khách hàng, nhà cung cấp tại <b>Danh mục → Đối tác</b>.', 'Mời đồng nghiệp tự đăng ký, sau đó duyệt và phân quyền tại <b>Hệ thống → Người dùng</b>.']],
    ['Tạo hợp đồng', ['Vào <b>Hợp đồng → Danh sách hợp đồng → Thêm mới</b>. Có thể nhập nhiều hợp đồng một lúc bằng nút "Thêm 1 bản ghi" / "Thêm 5 bản ghi".', 'Đính kèm bản scan hợp đồng ngay trong form. Bấm <b>Tiếp tục</b> để kiểm tra rồi <b>Lưu dữ liệu</b>.', 'Mã hợp đồng để trống sẽ được tự sinh (vd: HD2026-0001).']],
    ['Theo dõi hồ sơ', ['Bấm vào một hợp đồng để mở <b>Hồ sơ hợp đồng</b>: các tab Tổng quan, Thanh toán, Phụ lục, Nghiệm thu, Hóa đơn, Tài liệu, Lịch sử.', 'Thêm <b>mốc tiến độ</b> trong tab Tổng quan; tiến độ % được tự tính theo số mốc hoàn thành.', 'Phụ lục ở trạng thái <b>Đã ký</b> sẽ tự điều chỉnh giá trị và ngày hết hạn của hợp đồng.']],
    ['Thanh toán & công nợ', ['Lập <b>Kế hoạch thanh toán</b> theo từng đợt (số tiền, ngày dự kiến).', 'Khi nhận tiền, ghi vào <b>Lịch sử thanh toán</b> và chọn đúng đợt. Hệ thống tự tính đã trả, còn lại, quá hạn.', 'Xem tổng quan tại <b>Công nợ hợp đồng</b>, <b>Khoản quá hạn</b> và <b>Báo cáo công nợ</b>.']],
    ['Tìm kiếm, xuất báo cáo', ['Mọi danh sách có ô tìm kiếm (gõ không dấu vẫn được), bộ lọc, sắp xếp khi bấm tiêu đề cột và phân trang.', 'Nút <b>Xuất Excel</b> tạo file .xlsx theo đúng bộ lọc đang chọn. Nút <b>Xuất PDF</b> mở hộp thoại in, chọn "Lưu thành PDF".', 'Ô <b>Xem dữ liệu</b> ở thanh trên cùng chọn năm cho Dashboard và báo cáo.']],
    ['Xóa & khôi phục, sao lưu', ['Dữ liệu bị xóa được chuyển vào <b>Hệ thống → Thùng rác</b>, có thể khôi phục. Chỉ quản trị viên được xóa vĩnh viễn.', 'Mọi thao tác thêm/sửa/xóa được ghi trong <b>Nhật ký thao tác</b>.', 'Website tự sao lưu mỗi ngày; xem và sao lưu ngay tại <b>Hệ thống → Cấu hình hệ thống</b>.']],
  ];
  setMain(head('Hướng dẫn sử dụng', 'Các bước cơ bản để dùng hệ thống quản lý hợp đồng') + `<div class="guide">${S.map(([t, l], i) => `<section class="card"><div class="gnum">${i + 1}</div><h3>${t}</h3><ol>${l.map((x) => `<li>${x}</li>`).join('')}</ol></section>`).join('')}</div>`);
};

// ================= HỢP ĐỒNG =================
const contractCols = [
  { k: 'code', label: 'Mã hợp đồng', html: (c) => cLink(c) }, { k: 'contract_no', label: 'Số hợp đồng' }, { k: 'title', label: 'Tên hợp đồng', w: 180 },
  { k: '_partner', label: 'Tên đối tác', w: 160 }, { k: 'type', label: 'Loại hợp đồng' }, { k: '_owner', label: 'Người phụ trách' },
  { k: '_end', label: 'Ngày hết hạn', html: (c) => `${fmtDate(c._end)}${c._days !== null && ACTIVE.includes(c.status) && c._days <= 60 ? `<small class="${c._days < 0 ? 'bad' : 'warn'}">${c._days < 0 ? `quá ${-c._days} ngày` : `còn ${c._days} ngày`}</small>` : ''}`, x: (c) => fmtDate(c._end) },
  { k: '_value', label: 'Giá trị hợp đồng', num: true, html: (c) => fmtMoney(c._value, c.currency) }, { k: '_remain', label: 'Còn phải thanh toán', num: true, html: (c) => fmtMoney(c._remain, c.currency) },
  { k: '_progress', label: 'Tiến độ', v: (c) => Math.round(c._progress), html: (c) => bar(c._progress) }, { k: '_state', label: 'Trạng thái hợp đồng', html: (c) => chip(c._state) },
];
PAGES['hop-dong'] = (arg) => {
  resourcePage({ res: 'contracts', title: 'Quản lý hợp đồng', sub: 'Danh sách hợp đồng, tìm kiếm, lọc và thao tác nhanh', rows: D.contracts, cols: contractCols,
    view: (c) => (location.hash = '#/ho-so/' + c.id), files: { module: 'Hợp đồng', title: 'Upload hợp đồng scan & tài liệu liên quan', category: 'Hợp đồng bản scan' }, sort: { k: 'code', dir: 'desc' },
    preset: { owner_id: me.id, currency: 'VND', status: 'Dự thảo' },
    filters: [{ k: 'type', label: 'Loại hợp đồng', optsFn: () => catVals('Loại hợp đồng') }, { k: 'partner_id', label: 'Đối tác', optsFn: () => D.partners.map((p) => [p.id, p.name]), match: (c, v) => Number(c.partner_id) === Number(v) },
      { k: 'owner_id', label: 'Người phụ trách', optsFn: () => D.users.filter((u) => u.status === 'active').map((u) => [u.id, u.full_name]), match: (c, v) => Number(c.owner_id) === Number(v) },
      { k: '_state', label: 'Trạng thái', opts: [...CONTRACT_STATUSES, 'Sắp hết hạn', 'Đã hết hạn'] }, { k: 'department', label: 'Bộ phận', optsFn: () => catVals('Bộ phận') }],
    date: { label: 'Ngày ký', v: (c) => c.sign_date },
    extraBtns: can.edit() ? btn('imp', 'upload', 'Nhập Excel', 'soft') : '', after: () => { if ($('#imp')) $('#imp').onclick = importContracts; } });
  if (arg === 'them' && can.edit()) { history.replaceState(null, '', '#/hop-dong'); G.lastHash = '#/hop-dong'; $('#add').click(); }
};

PAGES['ho-so'] = (id, tab) => {
  if (id) return contractProfile(Number(id), tab || 'tong-quan');
  const st = G.hsq || '';
  const draw = () => {
    const qq = norm(G.hsq || '');
    const list = D.contracts.filter((c) => !qq || norm(`${c.code} ${c.contract_no} ${c.title} ${c._partner} ${c.project}`).includes(qq)).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
    $('#hsl').innerHTML = list.map((c) => `<a class="hs card" href="#/ho-so/${c.id}"><div class="hs-h"><span class="code">${esc(c.code || c.contract_no)}</span>${chip(c._state)}</div><b>${esc(c.title)}</b><small>${esc(c._partner)}${c.project ? ' · ' + esc(c.project) : ''}</small>
      <div class="hs-k"><div><span>Giá trị</span><b>${fmtShort(c._value)}</b></div><div><span>Đã thu</span><b>${fmtShort(c._paid)}</b></div><div><span>Hết hạn</span><b>${fmtDate(c._end) || '—'}</b></div></div>${bar(c._progress)}
      <div class="hs-f">${ic('clip')} ${c._files} tài liệu · ${ic('users')} ${esc(c._owner || '—')}</div></a>`).join('') || '<div class="empty card">Không tìm thấy hồ sơ</div>';
  };
  setMain(head('Hồ sơ hợp đồng', 'Chọn một hợp đồng để xem toàn bộ hồ sơ: thông tin, thanh toán, phụ lục, nghiệm thu, hóa đơn, tài liệu và lịch sử') +
    `<div class="card filter-card"><label class="f-search wide"><span>Tìm hồ sơ</span><input id="hsq" placeholder="Nhập mã, số hợp đồng, tên, đối tác, dự án..." value="${esc(st)}"></label></div><div class="hs-grid" id="hsl"></div>`);
  $('#hsq').oninput = debounce((e) => { G.hsq = e.target.value; draw(); }, 150); draw();
};

async function contractProfile(id, tab) {
  const c = M.contract[id];
  if (!c) { setMain('<div class="msg err">Không tìm thấy hợp đồng (có thể đã bị xóa).</div>'); return; }
  const plans = D.payment_plans.filter((p) => p._c === c).sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)));
  const pays = D.payments.filter((p) => p._c === c).sort((a, b) => String(b.pay_date).localeCompare(String(a.pay_date)));
  const apps = D.appendices.filter((a) => a._c === c); const accs = D.acceptances.filter((a) => a._c === c); const invs = D.invoices.filter((a) => a._c === c);
  const files = D.files.filter((f) => f._c === c).sort((a, b) => String(b.uploaded_at).localeCompare(String(a.uploaded_at)));
  const ed = can.edit(); const cur = c.currency;
  const TABS = [['tong-quan', 'Tổng quan'], ['tien-do', `Tiến độ (${c._ms.length})`], ['thanh-toan', `Thanh toán (${plans.length})`], ['phu-luc', `Phụ lục (${apps.length})`], ['nghiem-thu', `Nghiệm thu (${accs.length})`], ['hoa-don', `Hóa đơn (${invs.length})`], ['tai-lieu', `Tài liệu (${files.length})`], ['lich-su', 'Lịch sử']];
  const F = (k) => RESOURCES.contracts.fields.find((f) => f.k === k);
  const mini = (rows, cols, res, preset, actions = true) => `<div class="table-wrap"><table class="dt"><thead><tr>${actions && ed ? '<th>Thao tác</th>' : ''}${cols.map((x) => `<th class="${x[2] ? 'num' : ''}">${x[0]}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${actions && ed ? `<td class="acts"><button class="ib t-amber" data-ed="${res}:${r.id}" title="Sửa">${ic('edit')}</button><button class="ib t-violet" data-at="${res}:${r.id}" title="Đính kèm">${ic('clip')}</button><button class="ib t-red" data-del="${res}:${r.id}" title="Xóa">${ic('trash')}</button></td>` : ''}${cols.map((x) => `<td class="${x[2] ? 'num' : ''}">${x[1](r)}</td>`).join('')}</tr>`).join('') || `<tr><td colspan="99" class="empty">Chưa có dữ liệu</td></tr>`}</tbody></table></div>`;
  let body = '';
  if (tab === 'tong-quan') {
    const info = [['Mã hợp đồng', c.code], ['Số hợp đồng', c.contract_no], ['Tên hợp đồng', c.title], ['Loại hợp đồng', c.type], ['Đối tác', c._partner], ['Dự án / Công trình', c.project], ['Bộ phận', c.department], ['Người phụ trách', c._owner],
      ['Ngày ký', fmtDate(c.sign_date)], ['Ngày bắt đầu', fmtDate(c.start_date)], ['Ngày hết hạn gốc', fmtDate(c.end_date)], ['Ngày hết hạn hiệu lực', fmtDate(c._end)], ['Giá trị gốc', fmtMoney(c.value, cur)], ['Giá trị hiệu lực', fmtMoney(c._value, cur)], ['Tình trạng hồ sơ', chip(c.doc_status)], ['Ghi chú', esc(c.notes || '')]];
    body = `<div class="g-main">
      ${card('Thông tin chung', 'file', `<dl class="kv">${info.map(([k, v], i) => `<dt>${k}</dt><dd>${i === 14 || i === 15 ? v || '—' : esc(v || '—')}</dd>`).join('')}</dl>`)}
      <div class="stack">
        ${card('Thông tin thanh toán', 'wallet', `<div class="pay-sum"><div><span>Giá trị</span><b>${fmtMoney(c._value, cur)}</b></div><div><span>Đã thanh toán</span><b class="good">${fmtMoney(c._paid, cur)}</b></div><div><span>Còn lại</span><b class="warn">${fmtMoney(c._remain, cur)}</b></div></div>${bar(c._value ? (100 * c._paid) / c._value : 0, 'big')}<p class="muted small">Tỷ lệ đã thanh toán${c._overdue ? ` · <b class="bad">quá hạn ${fmtMoney(c._overdue, cur)}</b>` : ''}</p>`, `<a class="btn sm" href="#/ho-so/${id}/thanh-toan">Xem chi tiết ${ic('chev')}</a>`)}
        ${card(`Mốc tiến độ (${c._ms.filter((m) => m._done).length}/${c._ms.length})`, 'list', `<ul class="ms">${c._ms.sort((a, b) => String(a.due_date || '9').localeCompare(String(b.due_date || '9'))).map((m) => `<li class="${m._done ? 'done' : ''}"><input type="checkbox" data-ms="${m.id}" ${m._done ? 'checked' : ''} ${ed ? '' : 'disabled'}><div>${esc(m.title)}<small class="${m._late ? 'bad' : 'muted'}">${m.due_date ? 'Hạn ' + fmtDate(m.due_date) : ''}${m._done && m.done_at ? ' · xong ' + fmtDate(m.done_at) : !m._done && m._pct ? ' · ' + Math.round(m._pct) + '%' : ''}</small></div>${ed ? `<button class="ib" data-delms="${m.id}" title="Xóa mốc">${ic('x')}</button>` : ''}</li>`).join('') || '<li class="empty small">Chưa có mốc. Vd: Ký HĐ, Giao hàng đợt 1, Nghiệm thu, Thanh lý...</li>'}</ul>
          ${ed ? `<form id="msf" class="ms-add"><input name="title" placeholder="Tên mốc mới" required><input name="due_date" type="date"><button class="btn primary sm">${ic('plus')}Thêm</button></form>` : ''}`, `<a class="btn sm" href="#/ho-so/${id}/tien-do">Bảng tiến độ ${ic('chev')}</a>`)}
        ${card('Tài liệu gần đây', 'folder', `<ul class="docs">${files.slice(0, 4).map((f) => `<li>${ic('file')}<div><a href="${fileUrl(f.id, true)}" target="_blank">${esc(f.original_name)}</a><small>${esc(f.category)} · ${fmtDT(f.uploaded_at)}</small></div></li>`).join('') || '<li class="empty small">Chưa có tài liệu</li>'}</ul>`, `<a class="btn sm" href="#/ho-so/${id}/tai-lieu">Xem tất cả ${ic('chev')}</a>`)}
      </div></div>`;
  } else if (tab === 'tien-do') {
    body = progressTab(c, ed);
  } else if (tab === 'thanh-toan') {
    body = card('Kế hoạch thanh toán', 'calendar', mini(plans, [['Mã', (p) => esc(p.code)], ['Đợt', (p) => esc(p.phase)], ['Nội dung', (p) => esc(p.content || '')], ['Ngày dự kiến', (p) => fmtDate(p.due_date)], ['Phải thanh toán', (p) => fmtMoney(p.amount, cur), 1], ['Đã thanh toán', (p) => fmtMoney(p._paid, cur), 1], ['Còn lại', (p) => fmtMoney(p._remain, cur), 1], ['Tình trạng', (p) => chip(p._state) + (p._late ? ` <small class="bad">${p._late} ngày</small>` : '')]], 'payment_plans'), ed ? `<button class="btn primary sm" data-add="payment_plans">${ic('plus')}Thêm đợt</button>` : '')
      + card('Lịch sử thanh toán', 'check2', mini(pays, [['Mã', (p) => esc(p.code)], ['Ngày thanh toán', (p) => fmtDate(p.pay_date)], ['Thuộc đợt', (p) => esc(p._plan ? p._plan.phase : '')], ['Số tiền', (p) => fmtMoney(p.amount, cur), 1], ['Phương thức', (p) => esc(p.method || '')], ['Chứng từ', (p) => esc(p.reference || '')], ['Ghi chú', (p) => esc(p.notes || '')]], 'payments'), ed ? `<button class="btn primary sm" data-add="payments">${ic('plus')}Ghi nhận thanh toán</button>` : '');
  } else if (tab === 'phu-luc') {
    body = card('Phụ lục hợp đồng', 'layers', mini(apps, [['Mã phụ lục', (a) => esc(a.code)], ['Số phụ lục', (a) => esc(a.appendix_no || '')], ['Tên phụ lục', (a) => esc(a.title)], ['Ngày ký', (a) => fmtDate(a.sign_date)], ['Giá trị tăng', (a) => fmtMoney(a.value_increase || 0, cur), 1], ['Giá trị giảm', (a) => fmtMoney(a.value_decrease || 0, cur), 1], ['Gia hạn đến', (a) => fmtDate(a.new_end_date)], ['Trạng thái', (a) => chip(a.status)]], 'appendices'), ed ? `<button class="btn primary sm" data-add="appendices">${ic('plus')}Thêm phụ lục</button>` : '');
  } else if (tab === 'nghiem-thu') {
    body = card('Nghiệm thu', 'shield', mini(accs, [['Mã', (a) => esc(a.code)], ['Nội dung', (a) => esc(a.title)], ['Ngày nghiệm thu', (a) => fmtDate(a.accept_date)], ['Giá trị', (a) => fmtMoney(a.value || 0, cur), 1], ['Kết quả', (a) => chip(a.result)], ['Trạng thái', (a) => chip(a.status)], ['Ghi chú', (a) => esc(a.notes || '')]], 'acceptances'), ed ? `<button class="btn primary sm" data-add="acceptances">${ic('plus')}Thêm nghiệm thu</button>` : '');
  } else if (tab === 'hoa-don') {
    body = card('Hóa đơn', 'receipt', mini(invs, [['Mã', (a) => esc(a.code)], ['Số hóa đơn', (a) => esc(a.invoice_no)], ['Ngày', (a) => fmtDate(a.invoice_date)], ['Trước thuế', (a) => fmtMoney(a.amount, cur), 1], ['VAT', (a) => (a.vat_rate ?? 0) + '%'], ['Tổng tiền', (a) => fmtMoney(a._total, cur), 1], ['Trạng thái', (a) => chip(a.status)]], 'invoices'), ed ? `<button class="btn primary sm" data-add="invoices">${ic('plus')}Thêm hóa đơn</button>` : '');
  } else if (tab === 'tai-lieu') {
    body = card('Tài liệu hồ sơ', 'folder', `${ed ? `<div class="drop big" id="pdrop">${ic('upload')}<b>Kéo thả file vào đây hoặc bấm để chọn</b><small>Loại tài liệu: <select id="pcat" onclick="event.stopPropagation()">${catVals('Loại tài liệu').map((x) => `<option>${esc(x)}</option>`).join('')}</select> · Phân hệ: <select id="pmod" onclick="event.stopPropagation()">${MODULES.map((x) => `<option>${x}</option>`).join('')}</select></small><input type="file" multiple hidden></div>` : ''}
      <div class="table-wrap"><table class="dt"><thead><tr><th>Thao tác</th><th>Mã</th><th>Tên file</th><th>Phân hệ</th><th>Loại tài liệu</th><th>Dung lượng</th><th>Người tải</th><th>Ngày tải</th><th>Ghi chú</th></tr></thead><tbody>
      ${files.map((f) => `<tr><td class="acts"><a class="ib t-blue" href="${fileUrl(f.id, true)}" target="_blank" title="Xem">${ic('eye')}</a><a class="ib t-green" href="${fileUrl(f.id)}" download="${esc(f.original_name)}" title="Tải về">${ic('download')}</a>${ed ? `<button class="ib t-red" data-delf="${f.id}" title="Xóa">${ic('trash')}</button>` : ''}</td><td class="code">${f._code}</td><td>${esc(f.original_name)}</td><td>${esc(f.module)}</td><td>${esc(f.category)}</td><td>${fmtSize(f.size)}</td><td>${esc(f._by)}</td><td>${fmtDT(f.uploaded_at)}</td><td>${esc(f.note || '')}</td></tr>`).join('') || '<tr><td colspan="9" class="empty">Chưa có tài liệu</td></tr>'}</tbody></table></div>`);
  } else if (tab === 'lich-su') {
    const acts = await api('GET', `/api/activity?contract_id=${id}&limit=200`);
    body = card('Lịch sử thao tác', 'clock', `<ul class="timeline">${acts.map((a) => `<li><i></i><div><b>${esc(a.user_name || '—')}</b> ${esc(a.action)}<small>${fmtDT(a.at)} · ${esc(a.module || '')}</small></div></li>`).join('') || '<li class="empty">Chưa có lịch sử</li>'}</ul>`);
  }
  setMain(`<div class="prof-head card"><div class="ph-l"><span class="pico">${ic('file')}</span><div><h1>Hồ sơ hợp đồng</h1><p>${esc(c.code || '')} — ${esc(c.title)}</p></div></div>
      <div class="ph-r"><a class="btn" href="#/ho-so">${ic('back')}Danh sách hồ sơ</a>${ed ? btn('edc', 'edit', 'Chỉnh sửa', 'soft') : ''}${btn('pdfc', 'printer', 'Xuất PDF', 'pdfb')}</div></div>
    <div class="kpis k6">${kpi('dollar', 'Giá trị hợp đồng', fmtShort(c._value) + (cur !== 'VND' ? ' ' + cur : ''), fmtMoney(c._value, cur) + (c._value !== c.value ? `<br>gốc ${fmtMoney(c.value, cur)}` : ''), 'teal')}${kpi('check2', 'Đã thanh toán', fmtShort(c._paid) + (cur !== 'VND' ? ' ' + cur : ''), fmtMoney(c._paid, cur), 'blue')}${kpi('wallet', 'Còn phải thanh toán', fmtShort(c._remain) + (cur !== 'VND' ? ' ' + cur : ''), fmtMoney(c._remain, cur) + (c._overdue ? `<br><span class="bad">quá hạn ${fmtShort(c._overdue)}</span>` : ''), 'orange')}
      <div class="kpi"><div class="ki t-violet">${ic('refresh')}</div><div><span>Tiến độ</span><b>${Math.round(c._progress)}%</b><div class="bar"><i style="width:${c._progress}%"></i></div></div></div>
      ${kpi('calendar', 'Ngày hết hạn', fmtDate(c._end) || '—', c._days !== null && ACTIVE.includes(c.status) ? (c._days < 0 ? `<span class="bad">quá ${-c._days} ngày</span>` : `còn ${c._days} ngày`) : '', 'red')}
      <div class="kpi"><div class="ki t-green">${ic('shield')}</div><div><span>Trạng thái</span>${ed ? `<select id="qst" class="st-sel">${CONTRACT_STATUSES.map((s) => `<option ${s === c.status ? 'selected' : ''}>${s}</option>`).join('')}</select>` : ''}${chip(c._state)}</div></div></div>
    <div class="pills tabs2">${TABS.map(([k, t]) => `<a href="#/ho-so/${id}/${k}" class="${k === tab ? 'on' : ''}">${t}</a>`).join('')}</div>
    <div class="prof-body">${body}</div>`);
  // sự kiện
  const reload = async () => { await loadData(); route(); };
  if ($('#edc')) $('#edc').onclick = () => openRecordForm('contracts', { record: c });
  if ($('#qst')) $('#qst').onchange = async (e) => { await api('PUT', `/api/r/contracts/${id}`, { status: e.target.value }); toast('Đã cập nhật trạng thái'); reload(); };
  $('#pdfc').onclick = () => printContract(c, plans, pays, apps, accs, invs, files);
  $$('[data-add]').forEach((b) => (b.onclick = () => openRecordForm(b.dataset.add, { preset: { contract_id: id, ...(b.dataset.add === 'invoices' ? { vat_rate: 8 } : {}) }, hide: ['contract_id'], files: { module: { payment_plans: 'Thanh toán', payments: 'Thanh toán', appendices: 'Phụ lục', acceptances: 'Nghiệm thu', invoices: 'Hóa đơn' }[b.dataset.add] } })));
  $$('[data-ed]').forEach((b) => (b.onclick = () => { const [res, rid] = b.dataset.ed.split(':'); openRecordForm(res, { record: D[res].find((x) => x.id === Number(rid)), hide: ['contract_id'] }); }));
  $$('[data-at]').forEach((b) => (b.onclick = () => { const [res, rid] = b.dataset.at.split(':'); openUpload({ contract_id: id, module: { payment_plans: 'Thanh toán', payments: 'Thanh toán', appendices: 'Phụ lục', acceptances: 'Nghiệm thu', invoices: 'Hóa đơn' }[res], ref_id: rid }); }));
  $$('[data-del]').forEach((b) => (b.onclick = async () => { const [res, rid] = b.dataset.del.split(':'); if (await askConfirm('Chuyển bản ghi này vào thùng rác?', { ok: 'Xóa', danger: true })) softDelete(res, [{ id: Number(rid) }]); }));
  $$('[data-ms]').forEach((b) => (b.onchange = async () => { await api('PUT', `/api/r/milestones/${b.dataset.ms}`, { done: b.checked ? 1 : 0, done_at: b.checked ? today() : '', percent: b.checked ? 100 : 0 }); reload(); }));
  if (tab === 'tien-do') bindProgressTab(c, ed, reload);
  $$('[data-delms]').forEach((b) => (b.onclick = async () => { await api('DELETE', '/api/r/milestones', { ids: [Number(b.dataset.delms)] }); reload(); }));
  if ($('#msf')) $('#msf').onsubmit = async (e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); await api('POST', '/api/r/milestones', { ...d, contract_id: id, done: 0 }); reload(); };
  $$('[data-delf]').forEach((b) => (b.onclick = async () => { if (await askConfirm('Chuyển tài liệu này vào thùng rác?', { ok: 'Xóa', danger: true })) { await api('DELETE', '/api/files', { ids: [Number(b.dataset.delf)] }); reload(); } }));
  const pd = $('#pdrop');
  if (pd) {
    const inp = $('input[type=file]', pd);
    const send = async (fl) => { if (!fl.length) return; const fd = new FormData(); fd.append('contract_id', id); fd.append('module', $('#pmod').value); fd.append('category', $('#pcat').value); [...fl].forEach((f) => fd.append('files', f)); $('b', pd).textContent = 'Đang tải lên...'; try { await api('POST', '/api/files', fd); toast(`Đã tải lên ${fl.length} file`); } catch (e) { toast(e.message, true); } reload(); };
    pd.onclick = (e) => { if (e.target.tagName !== 'SELECT' && e.target.tagName !== 'OPTION') inp.click(); }; inp.onchange = () => send(inp.files);
    pd.ondragover = (e) => { e.preventDefault(); pd.classList.add('over'); }; pd.ondragleave = () => pd.classList.remove('over'); pd.ondrop = (e) => { e.preventDefault(); pd.classList.remove('over'); send(e.dataTransfer.files); };
  }
}
function printContract(c, plans, pays, apps, accs, invs, files) {
  const cur = c.currency; const kv = (rows) => `<table class="pkv">${rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v || '—')}</td></tr>`).join('')}</table>`;
  printHtml(`Hồ sơ hợp đồng ${c.code || c.contract_no}`, `
    <h2>Thông tin chung</h2>${kv([['Số hợp đồng', c.contract_no], ['Tên hợp đồng', c.title], ['Đối tác', c._partner], ['Loại hợp đồng', c.type], ['Dự án', c.project], ['Người phụ trách', c._owner], ['Ngày ký', fmtDate(c.sign_date)], ['Thời hạn', `${fmtDate(c.start_date)} → ${fmtDate(c._end)}`], ['Giá trị hiệu lực', fmtMoney(c._value, cur)], ['Đã thanh toán', fmtMoney(c._paid, cur)], ['Còn phải thanh toán', fmtMoney(c._remain, cur)], ['Tiến độ', Math.round(c._progress) + '%'], ['Trạng thái', c._state], ['Ghi chú', c.notes]])}
    <h2>Kế hoạch thanh toán</h2>${printTable(['Đợt', 'Ngày dự kiến', 'Phải TT', 'Đã TT', 'Còn lại', 'Tình trạng'], plans.map((p) => [p.phase, fmtDate(p.due_date), p.amount || 0, p._paid, p._remain, p._state]))}
    <h2>Lịch sử thanh toán</h2>${printTable(['Ngày', 'Đợt', 'Số tiền', 'Phương thức', 'Chứng từ'], pays.map((p) => [fmtDate(p.pay_date), p._plan ? p._plan.phase : '', p.amount || 0, p.method || '', p.reference || '']))}
    ${apps.length ? `<h2>Phụ lục</h2>${printTable(['Số PL', 'Tên phụ lục', 'Ngày ký', 'Tăng', 'Giảm', 'Trạng thái'], apps.map((a) => [a.appendix_no || a.code, a.title, fmtDate(a.sign_date), a.value_increase || 0, a.value_decrease || 0, a.status]))}` : ''}
    ${accs.length ? `<h2>Nghiệm thu</h2>${printTable(['Nội dung', 'Ngày', 'Giá trị', 'Kết quả', 'Trạng thái'], accs.map((a) => [a.title, fmtDate(a.accept_date), a.value || 0, a.result, a.status]))}` : ''}
    ${invs.length ? `<h2>Hóa đơn</h2>${printTable(['Số HĐơn', 'Ngày', 'Trước thuế', 'VAT', 'Tổng'], invs.map((a) => [a.invoice_no, fmtDate(a.invoice_date), a.amount || 0, (a.vat_rate || 0) + '%', a._total]))}` : ''}
    <h2>Mốc tiến độ</h2>${printTable(['Hạng mục', 'Bắt đầu (KH)', 'Hoàn thành (KH)', 'Thực tế', '%', 'Trạng thái'], c._ms.map((m) => [m.title, fmtDate(m.start_date), fmtDate(m.due_date), fmtDate(m.done_at), Math.round(m._pct) + '%', m._state]))}
    <h2>Danh mục tài liệu</h2>${printTable(['Tên file', 'Loại', 'Ngày tải'], files.map((f) => [f.original_name, f.category, fmtDT(f.uploaded_at)]))}`);
}

PAGES['phu-luc'] = () => resourcePage({ res: 'appendices', title: 'Phụ lục hợp đồng', sub: 'Phụ lục điều chỉnh giá trị, thời hạn, phạm vi công việc', rows: D.appendices, files: { module: 'Phụ lục', category: 'Phụ lục' }, preset: { status: 'Dự thảo' },
  view: (a) => (location.hash = `#/ho-so/${a._c.id}/phu-luc`), sort: { k: 'sign_date', dir: 'desc' },
  cols: [{ k: 'code', label: 'Mã phụ lục' }, cCol, cTitleCol, { k: 'appendix_no', label: 'Số phụ lục' }, { k: 'title', label: 'Tên phụ lục', w: 180 }, { k: 'sign_date', label: 'Ngày ký phụ lục', html: (a) => fmtDate(a.sign_date), x: (a) => fmtDate(a.sign_date) },
    { k: 'value_increase', label: 'Giá trị tăng', num: true }, { k: 'value_decrease', label: 'Giá trị giảm', num: true }, { k: 'new_end_date', label: 'Gia hạn đến', html: (a) => fmtDate(a.new_end_date), x: (a) => fmtDate(a.new_end_date) }, { k: 'status', label: 'Trạng thái phụ lục', html: (a) => chip(a.status) }],
  filters: [contractFilter, { k: 'status', label: 'Trạng thái', opts: ['Dự thảo', 'Đã ký', 'Đã hủy'] }], date: { label: 'Ngày ký', v: (a) => a.sign_date } });

PAGES['nghiem-thu'] = () => resourcePage({ res: 'acceptances', title: 'Nghiệm thu', sub: 'Biên bản nghiệm thu khối lượng, chất lượng theo hợp đồng', rows: D.acceptances, files: { module: 'Nghiệm thu', category: 'Biên bản nghiệm thu' }, preset: { result: 'Đạt', status: 'Chờ nghiệm thu' },
  view: (a) => (location.hash = `#/ho-so/${a._c.id}/nghiem-thu`), sort: { k: 'accept_date', dir: 'desc' },
  cols: [{ k: 'code', label: 'Mã nghiệm thu' }, cCol, cTitleCol, { k: 'title', label: 'Nội dung nghiệm thu', w: 180 }, { k: 'accept_date', label: 'Ngày nghiệm thu', html: (a) => fmtDate(a.accept_date), x: (a) => fmtDate(a.accept_date) },
    { k: 'value', label: 'Giá trị', num: true }, { k: 'result', label: 'Kết quả', html: (a) => chip(a.result) }, { k: 'status', label: 'Trạng thái', html: (a) => chip(a.status) }],
  filters: [contractFilter, { k: 'result', label: 'Kết quả', opts: ['Đạt', 'Đạt có điều kiện', 'Không đạt'] }, { k: 'status', label: 'Trạng thái', opts: ['Chờ nghiệm thu', 'Đã nghiệm thu', 'Từ chối'] }], date: { label: 'Ngày nghiệm thu', v: (a) => a.accept_date } });

// ================= THANH TOÁN =================
PAGES['ke-hoach-thanh-toan'] = () => { const c = planTableCfg('plans', 'Kế hoạch thanh toán', D.payment_plans); resourcePage({ res: 'payment_plans', title: 'Kế hoạch thanh toán', sub: 'Các đợt thanh toán dự kiến theo hợp đồng', rows: D.payment_plans, cols: c.cols, filters: c.filters, date: c.date, sort: c.sort, files: { module: 'Thanh toán', category: 'Đề nghị thanh toán' }, view: c.onRowClick, rowClass: (p) => (p._state === 'Quá hạn' ? 'row-bad' : '') }); };
PAGES['lich-su-thanh-toan'] = () => resourcePage({ res: 'payments', title: 'Lịch sử thanh toán', sub: 'Các khoản tiền đã thực nhận / thực trả theo hợp đồng', rows: D.payments, files: { module: 'Thanh toán', category: 'Chứng từ thanh toán' }, preset: { method: 'Chuyển khoản' },
  view: (p) => (location.hash = `#/ho-so/${p._c.id}/thanh-toan`), sort: { k: 'pay_date', dir: 'desc' },
  cols: [{ k: 'code', label: 'Mã thanh toán' }, cCol, cTitleCol, { k: 'plan', label: 'Đợt thanh toán', v: (p) => (p._plan ? p._plan.phase : '') }, { k: 'pay_date', label: 'Ngày thanh toán', html: (p) => fmtDate(p.pay_date), x: (p) => fmtDate(p.pay_date) },
    { k: 'amount', label: 'Số tiền', num: true }, { k: 'method', label: 'Phương thức' }, { k: 'reference', label: 'Số chứng từ' }, { k: 'notes', label: 'Ghi chú' }],
  filters: [contractFilter, { k: 'method', label: 'Phương thức', optsFn: () => catVals('Phương thức thanh toán') }], date: { label: 'Ngày thanh toán', v: (p) => p.pay_date } });
PAGES['cong-no'] = () => {
  const cs = D.contracts.filter((c) => !['Dự thảo', 'Đã hủy'].includes(c.status));
  setMain(head('Công nợ hợp đồng', 'Giá trị, đã thanh toán, còn phải thanh toán và quá hạn của từng hợp đồng', btn('xls', 'sheet', 'Xuất Excel', 'xl') + btn('pdf', 'printer', 'Xuất PDF', 'pdfb')) +
    `<div class="kpis k4">${kpi('dollar', 'Tổng giá trị', fmtShort(sum(cs, '_value')), `${cs.length} hợp đồng`, 'teal')}${kpi('check2', 'Đã thanh toán', fmtShort(sum(cs, '_paid')), '', 'green')}${kpi('wallet', 'Còn phải thanh toán', fmtShort(sum(cs, '_remain')), '', 'orange')}${kpi('alert', 'Quá hạn', fmtShort(sum(cs, '_overdue')), `${cs.filter((c) => c._overdue).length} hợp đồng`, 'red')}</div><div id="tbl"></div>`);
  const t = mountTable($('#tbl'), debtTable('debt', 'Công nợ hợp đồng', cs)); $('#xls').onclick = t.exportExcel; $('#pdf').onclick = t.print;
};
PAGES['qua-han'] = () => {
  const late = D.payment_plans.filter((p) => p._state === 'Quá hạn');
  setMain(head('Khoản quá hạn', 'Các đợt thanh toán đã quá ngày dự kiến nhưng chưa thu đủ', btn('xls', 'sheet', 'Xuất Excel', 'xl') + btn('pdf', 'printer', 'Xuất PDF', 'pdfb')) +
    `<div class="kpis k4">${kpi('alert', 'Số khoản quá hạn', fmtNum(late.length), '', 'red')}${kpi('wallet', 'Tổng tiền quá hạn', fmtShort(sum(late, '_remain')), '', 'orange')}${kpi('clock', 'Quá hạn lâu nhất', (late.length ? Math.max(...late.map((p) => p._late)) : 0) + ' ngày', '', 'violet')}${kpi('building', 'Số đối tác liên quan', fmtNum(new Set(late.map((p) => p._c.partner_id)).size), '', 'teal')}</div><div id="tbl"></div>`);
  const cfg = planTableCfg('late', 'Khoản quá hạn', late);
  cfg.cols.splice(3, 0, { k: 'partner', label: 'Đối tác', v: (p) => p._c._partner }); cfg.cols.push({ k: '_late', label: 'Số ngày quá hạn', num: true, html: (p) => `<b class="bad">${p._late}</b>` }); cfg.sort = { k: '_late', dir: 'desc' }; cfg.filters = [partnerFilter, contractFilter];
  const t = mountTable($('#tbl'), cfg); $('#xls').onclick = t.exportExcel; $('#pdf').onclick = t.print;
};
PAGES['hoa-don'] = () => resourcePage({ res: 'invoices', title: 'Hóa đơn', sub: 'Hóa đơn GTGT phát hành theo hợp đồng', rows: D.invoices, files: { module: 'Hóa đơn', category: 'Hóa đơn' }, preset: { vat_rate: 8, status: 'Chưa thanh toán' },
  view: (i) => (location.hash = `#/ho-so/${i._c.id}/hoa-don`), sort: { k: 'invoice_date', dir: 'desc' },
  top: `<div class="kpis k4">${kpi('receipt', 'Số hóa đơn', fmtNum(D.invoices.length), '', 'teal')}${kpi('dollar', 'Tổng tiền (gồm VAT)', fmtShort(sum(D.invoices.filter((i) => i.status !== 'Đã hủy'), '_total')), '', 'blue')}${kpi('check2', 'Đã thanh toán', fmtShort(sum(D.invoices.filter((i) => i.status === 'Đã thanh toán'), '_total')), '', 'green')}${kpi('wallet', 'Chưa thanh toán', fmtShort(sum(D.invoices.filter((i) => i.status === 'Chưa thanh toán'), '_total')), '', 'orange')}</div>`,
  cols: [{ k: 'code', label: 'Mã' }, cCol, cTitleCol, { k: 'invoice_no', label: 'Số hóa đơn' }, { k: 'invoice_date', label: 'Ngày hóa đơn', html: (i) => fmtDate(i.invoice_date), x: (i) => fmtDate(i.invoice_date) },
    { k: 'amount', label: 'Tiền trước thuế', num: true }, { k: 'vat_rate', label: 'VAT (%)', num: true }, { k: '_total', label: 'Tổng tiền', num: true }, { k: 'status', label: 'Trạng thái', html: (i) => chip(i.status) }],
  filters: [contractFilter, { k: 'status', label: 'Trạng thái', opts: ['Chưa thanh toán', 'Đã thanh toán', 'Đã hủy'] }], date: { label: 'Ngày hóa đơn', v: (i) => i.invoice_date } });

// ================= TÀI LIỆU =================
function filesPage(title, sub, rows, preset) {
  const ed = can.edit();
  setMain(head(title, sub, `${ed ? btn('up', 'upload', 'Upload tài liệu liên quan', 'primary') : ''}${btn('xls', 'sheet', 'Xuất Excel', 'xl')}${btn('pdf', 'printer', 'Xuất PDF', 'pdfb')}`) + '<div id="tbl"></div>');
  const actions = [{ icon: 'eye', title: 'Xem', tone: 'blue', fn: (f) => window.open(fileUrl(f.id, true), '_blank') }, { icon: 'external', title: 'Mở hồ sơ', tone: 'teal', fn: (f) => (location.hash = `#/ho-so/${f._c.id}/tai-lieu`) },
    { icon: 'download', title: 'Tải về', tone: 'green', fn: (f) => { const a = document.createElement('a'); a.href = fileUrl(f.id); a.download = f.original_name; document.body.appendChild(a); a.click(); a.remove(); } }];
  if (ed) actions.push({ icon: 'edit', title: 'Sửa loại / ghi chú', tone: 'amber', fn: (f) => {
    const m = modal(`<div class="m-head"><h2>Sửa thông tin tài liệu</h2><button class="ib" data-close>${ic('x')}</button></div><div class="m-body"><p><b>${esc(f.original_name)}</b></p><div class="field"><label>Loại tài liệu</label><select id="fc">${catVals('Loại tài liệu').map((x) => `<option ${x === f.category ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div><div class="field"><label>Ghi chú</label><input id="fn" value="${esc(f.note || '')}"></div></div><div class="m-foot"><button class="btn" data-close>Hủy</button><button class="btn primary" id="fs">Lưu</button></div>`);
    $('#fs', m.el).onclick = async () => { await api('PUT', '/api/files/' + f.id, { category: $('#fc', m.el).value, note: $('#fn', m.el).value }); m.close(); await loadData(); route(); };
  } }, { icon: 'trash', title: 'Xóa', tone: 'red', fn: async (f) => { if (await askConfirm(`Chuyển "${f.original_name}" vào thùng rác?`, { ok: 'Xóa', danger: true })) { await api('DELETE', '/api/files', { ids: [f.id] }); await loadData(); route(); } } });
  const t = mountTable($('#tbl'), { id: 'files' + title, title, rows, actions, sort: { k: 'uploaded_at', dir: 'desc' },
    onDelete: ed ? async (rs) => { await api('DELETE', '/api/files', { ids: rs.map((r) => r.id) }); toast(`Đã chuyển ${rs.length} tài liệu vào thùng rác`); await loadData(); route(); } : null,
    cols: [{ k: '_code', label: 'Mã tài liệu', cls: 'code' }, { k: 'uploaded_at', label: 'Ngày upload', html: (f) => fmtDT(f.uploaded_at), x: (f) => fmtDT(f.uploaded_at) }, { k: 'module', label: 'Phân hệ liên quan' }, cCol, { k: 'category', label: 'Loại tài liệu' },
      { k: 'original_name', label: 'Tên file', w: 200 }, { k: 'size', label: 'Dung lượng', v: (f) => f.size, html: (f) => fmtSize(f.size), x: (f) => fmtSize(f.size) }, { k: '_by', label: 'Người upload' }, { k: 'note', label: 'Ghi chú' }],
    filters: [{ k: 'category', label: 'Loại tài liệu', optsFn: () => catVals('Loại tài liệu') }, { k: 'module', label: 'Phân hệ', opts: MODULES }, { k: 'uploaded_by', label: 'Người upload', optsFn: () => D.users.map((u) => [u.id, u.full_name]), match: (f, v) => Number(f.uploaded_by) === Number(v) }, contractFilter],
    date: { label: 'Ngày upload', v: (f) => f.uploaded_at } });
  if ($('#up')) $('#up').onclick = () => openUpload(preset); $('#xls').onclick = t.exportExcel; $('#pdf').onclick = t.print;
}
PAGES['tai-lieu'] = () => filesPage('Tài liệu hợp đồng', 'Xem, tải về, sửa thông tin hoặc xóa tài liệu theo hồ sơ hợp đồng', D.files, {});
PAGES['chung-tu'] = () => filesPage('Chứng từ thanh toán', 'Đề nghị thanh toán, UNC, hóa đơn và chứng từ liên quan đến thanh toán', D.files.filter((f) => ['Thanh toán', 'Hóa đơn'].includes(f.module)), { module: 'Thanh toán', category: 'Chứng từ thanh toán' });

// ================= DANH MỤC =================
PAGES['danh-muc'] = () => {
  const groups = RESOURCES.catalogs.fields[0].opts; const g = G.catGrp && groups.includes(G.catGrp) ? G.catGrp : groups[0]; G.catGrp = g;
  const ed = can.admin();
  setMain(head('Danh mục dùng chung', 'Các giá trị dùng trong ô chọn của form (loại hợp đồng, bộ phận, loại tài liệu...)', ed ? btn('add', 'plus', 'Thêm giá trị', 'primary') : '') +
    `<div class="cat-layout"><div class="card cat-list">${groups.map((x) => `<a data-g="${esc(x)}" class="${x === g ? 'on' : ''}">${ic('list')}<span>${esc(x)}</span><em>${D.catalogs.filter((c) => c.grp === x).length}</em></a>`).join('')}</div><div id="tbl"></div></div>${ed ? '' : '<p class="muted small">Chỉ quản trị viên được sửa danh mục.</p>'}`);
  $$('[data-g]').forEach((a) => (a.onclick = () => { G.catGrp = a.dataset.g; route(); }));
  const actions = ed ? [{ icon: 'edit', title: 'Sửa', tone: 'amber', fn: (r) => openRecordForm('catalogs', { record: r }) }, { icon: 'trash', title: 'Xóa', tone: 'red', fn: async (r) => { if (await askConfirm(`Xóa giá trị "${r.value}"? Dữ liệu cũ đã dùng giá trị này vẫn được giữ.`, { ok: 'Xóa', danger: true })) softDelete('catalogs', [r]); } }] : null;
  mountTable($('#tbl'), { id: 'cat-' + g, title: g, rows: D.catalogs.filter((c) => c.grp === g), actions, sort: { k: 'sort', dir: 'asc' }, onDelete: ed ? (rs) => softDelete('catalogs', rs) : null,
    cols: [{ k: 'sort', label: 'STT', num: true }, { k: 'value', label: 'Giá trị', w: 220 }, { k: 'used', label: 'Đang dùng', v: (c) => countUse(g, c.value), num: true }, { k: 'active', label: 'Sử dụng', html: (c) => chip(c.active || 'Có') }] });
  if ($('#add')) $('#add').onclick = () => openRecordForm('catalogs', { preset: { grp: g, active: 'Có', sort: D.catalogs.filter((c) => c.grp === g).length + 1 } });
};
function countUse(g, v) {
  if (g === 'Loại hợp đồng') return D.contracts.filter((c) => c.type === v).length;
  if (g === 'Bộ phận') return D.contracts.filter((c) => c.department === v).length;
  if (g === 'Tình trạng hồ sơ') return D.contracts.filter((c) => c.doc_status === v).length;
  if (g === 'Loại tài liệu') return D.files.filter((f) => f.category === v).length;
  if (g === 'Phương thức thanh toán') return D.payments.filter((p) => p.method === v).length;
  return 0;
}
PAGES['doi-tac'] = () => resourcePage({ res: 'partners', title: 'Đối tác', sub: 'Khách hàng, nhà cung cấp, nhà thầu phụ', rows: D.partners, preset: { kind: 'Khách hàng', status: 'Đang hợp tác' }, sort: { k: 'code', dir: 'asc' },
  cols: [{ k: 'code', label: 'Mã đối tác', cls: 'code' }, { k: 'name', label: 'Tên đối tác', w: 200 }, { k: 'kind', label: 'Loại' }, { k: 'tax_code', label: 'Mã số thuế' }, { k: 'contact_name', label: 'Người liên hệ' }, { k: 'phone', label: 'Điện thoại' }, { k: 'email', label: 'Email' },
    { k: 'nc', label: 'Số HĐ', num: true, v: (p) => D.contracts.filter((c) => Number(c.partner_id) === p.id).length }, { k: 'val', label: 'Tổng giá trị', num: true, v: (p) => sum(D.contracts.filter((c) => Number(c.partner_id) === p.id), '_value') }, { k: 'status', label: 'Trạng thái', html: (p) => chip(p.status) }],
  filters: [{ k: 'kind', label: 'Loại đối tác', opts: ['Khách hàng', 'Nhà cung cấp', 'Nhà thầu phụ', 'Khác'] }, { k: 'status', label: 'Trạng thái', opts: ['Đang hợp tác', 'Ngừng hợp tác'] }] });

// ================= HỆ THỐNG =================
const ROLES = { admin: 'Quản trị', member: 'Thành viên', viewer: 'Chỉ xem' };
const USTATUS = { active: 'Hoạt động', pending: 'Chờ duyệt', disabled: 'Đã khóa' };
PAGES['nguoi-dung'] = () => {
  if (!can.admin()) return setMain('<div class="msg err">Chỉ quản trị viên được xem trang này.</div>');
  const userForm = (u) => {
    const m = modal(`<div class="m-head"><div><h2>${u ? 'Cập nhật người dùng' : 'Thêm người dùng'}</h2><p class="muted small">${u ? 'Sửa thông tin, quyền hoặc đặt lại mật khẩu.' : 'Tạo tài khoản đã kích hoạt sẵn cho đồng nghiệp.'}</p></div><button class="ib" data-close>${ic('x')}</button></div>
      <div class="m-body"><div class="form-grid">
        <div class="field"><label>Họ và tên <b class="req">*</b></label><input name="full_name" value="${esc(u ? u.full_name : '')}"></div>
        <div class="field"><label>Tên đăng nhập <b class="req">*</b></label><input name="username" value="${esc(u ? u.username : '')}" ${u ? 'disabled' : ''}></div>
        <div class="field"><label>Quyền</label><select name="role" ${u && u.id === me.id ? 'disabled' : ''}>${Object.entries(ROLES).map(([k, t]) => `<option value="${k}" ${(u ? u.role : 'member') === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
        <div class="field"><label>Email</label><input name="email" value="${esc(u ? u.email || '' : '')}"></div>
        <div class="field"><label>Điện thoại</label><input name="phone" value="${esc(u ? u.phone || '' : '')}"></div>
        <div class="field"><label>Phòng ban</label><select name="department"><option value="">—</option>${catVals('Bộ phận').map((x) => `<option ${u && u.department === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
        <div class="field span2"><label>${u ? 'Mật khẩu mới (để trống nếu không đổi)' : 'Mật khẩu <b class="req">*</b> (tối thiểu 8 ký tự)'}</label><input name="${u ? 'new_password' : 'password'}" type="text"></div>
      </div></div><div class="m-foot"><button class="btn" data-close>Hủy</button><button class="btn primary" id="us">${ic('save')}Lưu</button></div>`, { wide: true });
    $('#us', m.el).onclick = async () => {
      const d = {}; $$('[name]', m.el).forEach((i) => { if (!i.disabled) d[i.name] = i.value; });
      if (u && !d.new_password) delete d.new_password;
      try { u ? await api('PATCH', '/api/users/' + u.id, d) : await api('POST', '/api/users', d); m.close(); toast('Đã lưu'); await loadData(); route(); } catch (e) { toast(e.message, true); }
    };
  };
  setMain(head('Người dùng', 'Tài khoản đăng nhập, phân quyền và duyệt đăng ký mới', btn('add', 'plus', 'Thêm mới', 'primary') + btn('xls', 'sheet', 'Xuất Excel', 'xl')) +
    `<div class="kpis k4">${kpi('users', 'Tổng tài khoản', fmtNum(D.users.length), '', 'teal')}${kpi('check2', 'Đang hoạt động', fmtNum(D.users.filter((u) => u.status === 'active').length), '', 'green')}${kpi('clock', 'Chờ duyệt', fmtNum(D.users.filter((u) => u.status === 'pending').length), 'người dùng tự đăng ký', 'orange')}${kpi('shield', 'Quản trị viên', fmtNum(D.users.filter((u) => u.role === 'admin').length), '', 'violet')}</div><div id="tbl"></div>`);
  const t = mountTable($('#tbl'), { id: 'users', title: 'Người dùng', rows: D.users, sort: { k: 'status', dir: 'desc' },
    actions: [{ icon: 'edit', title: 'Sửa / đặt lại mật khẩu', tone: 'amber', fn: userForm },
      { icon: 'check', title: 'Duyệt / mở khóa', tone: 'green', show: (u) => u.status !== 'active', fn: async (u) => { await api('PATCH', '/api/users/' + u.id, { status: 'active' }); toast('Đã kích hoạt tài khoản'); await loadData(); route(); } },
      { icon: 'key', title: 'Khóa tài khoản', tone: 'gray', show: (u) => u.status === 'active' && u.id !== me.id, fn: async (u) => { if (await askConfirm(`Khóa tài khoản ${u.full_name}?`)) { await api('PATCH', '/api/users/' + u.id, { status: 'disabled' }); await loadData(); route(); } } },
      { icon: 'trash', title: 'Xóa', tone: 'red', show: (u) => u.id !== me.id, fn: async (u) => { if (await askConfirm(`Xóa vĩnh viễn tài khoản ${u.full_name}? Dữ liệu người này đã nhập vẫn được giữ.`, { ok: 'Xóa', danger: true })) { await api('DELETE', '/api/users/' + u.id); await loadData(); route(); } } }],
    cols: [{ k: 'username', label: 'Tên đăng nhập', cls: 'code' }, { k: 'full_name', label: 'Họ và tên', w: 160 }, { k: 'department', label: 'Phòng ban' }, { k: 'email', label: 'Email' }, { k: 'phone', label: 'Điện thoại' },
      { k: 'role', label: 'Quyền', v: (u) => ROLES[u.role] }, { k: 'status', label: 'Trạng thái', v: (u) => USTATUS[u.status], html: (u) => chip(USTATUS[u.status]) }, { k: 'created_at', label: 'Ngày tạo', html: (u) => fmtDate(u.created_at), x: (u) => fmtDate(u.created_at) }],
    filters: [{ k: 'role', label: 'Quyền', opts: Object.entries(ROLES) }, { k: 'status', label: 'Trạng thái', opts: Object.entries(USTATUS) }, { k: 'department', label: 'Phòng ban', optsFn: () => catVals('Bộ phận') }] });
  $('#add').onclick = () => userForm(null); $('#xls').onclick = t.exportExcel;
};
PAGES['nhat-ky'] = async () => {
  const rows = await api('GET', '/api/activity?limit=5000');
  setMain(head('Nhật ký thao tác', 'Ai đã làm gì, lúc nào: thêm, sửa, xóa, tải tài liệu, đăng nhập', btn('xls', 'sheet', 'Xuất Excel', 'xl') + btn('pdf', 'printer', 'Xuất PDF', 'pdfb')) + '<div id="tbl"></div>');
  const t = mountTable($('#tbl'), { id: 'log', title: 'Nhật ký thao tác', rows, pageSize: 25, sort: { k: 'at', dir: 'desc' },
    cols: [{ k: 'at', label: 'Thời gian', html: (a) => fmtDT(a.at), x: (a) => fmtDT(a.at) }, { k: 'user_name', label: 'Người thực hiện' }, { k: 'module', label: 'Phân hệ' }, { k: 'record', label: 'Bản ghi', cls: 'code' }, { k: 'action', label: 'Nội dung thao tác', w: 320 },
      { k: 'contract', label: 'Hợp đồng', v: (a) => (M.contract[a.contract_id] ? M.contract[a.contract_id].code : ''), html: (a) => cLink(M.contract[a.contract_id]) }],
    filters: [{ k: 'user_id', label: 'Người thực hiện', optsFn: () => D.users.map((u) => [u.id, u.full_name]), match: (a, v) => Number(a.user_id) === Number(v) }, { k: 'module', label: 'Phân hệ', optsFn: () => [...new Set(rows.map((r) => r.module).filter(Boolean))] }],
    date: { label: 'Thời gian', v: (a) => a.at } });
  $('#xls').onclick = t.exportExcel; $('#pdf').onclick = t.print;
};
PAGES['thung-rac'] = async () => {
  const rows = await api('GET', '/api/trash');
  const key = (r) => r.res + ':' + r.id;
  setMain(head('Thùng rác', 'Dữ liệu đã xóa. Có thể khôi phục; quản trị viên có thể xóa vĩnh viễn.', `${can.edit() ? btn('rs', 'restore', 'Khôi phục đã chọn', 'primary') : ''}${can.admin() ? btn('wipe', 'trash', 'Xóa vĩnh viễn đã chọn', 'danger') : ''}`) + '<div id="tbl"></div>');
  const st = () => TABLE_STATE.trash.sel; const items = () => rows.filter((r) => st().has(key(r))).map((r) => ({ res: r.res, id: r.id }));
  mountTable($('#tbl'), { id: 'trash', title: 'Thùng rác', rows, key, sort: { k: 'deleted_at', dir: 'desc' }, onDelete: can.admin() ? async (rs) => { await api('DELETE', '/api/trash', { items: rs.map((r) => ({ res: r.res, id: r.id })) }); toast('Đã xóa vĩnh viễn'); await loadData(); route(); } : null,
    deleteText: (n) => `Xóa VĨNH VIỄN ${n} bản ghi? Không thể khôi phục lại.`,
    actions: can.edit() ? [{ icon: 'restore', title: 'Khôi phục', tone: 'green', fn: async (r) => { await api('POST', '/api/trash/restore', { items: [{ res: r.res, id: r.id }] }); toast('Đã khôi phục'); await loadData(); route(); } }] : null,
    cols: [{ k: 'deleted_at', label: 'Thời gian xóa', html: (r) => fmtDT(r.deleted_at), x: (r) => fmtDT(r.deleted_at) }, { k: 'module', label: 'Phân hệ' }, { k: 'label', label: 'Bản ghi', cls: 'code' }, { k: 'detail', label: 'Mô tả', w: 260 }],
    filters: [{ k: 'module', label: 'Phân hệ', optsFn: () => [...new Set(rows.map((r) => r.module))] }] });
  if ($('#rs')) $('#rs').onclick = async () => { if (!items().length) return toast('Chưa chọn dòng nào', true); await api('POST', '/api/trash/restore', { items: items() }); toast('Đã khôi phục'); await loadData(); route(); };
  if ($('#wipe')) $('#wipe').onclick = () => $('[data-delsel]').click();
};
PAGES['cau-hinh'] = async () => {
  if (!can.admin()) return setMain('<div class="msg err">Chỉ quản trị viên được xem trang này.</div>');
  const b = await api('GET', '/api/backup'); const S = D.settings;
  setMain(head('Cấu hình hệ thống', 'Thông tin công ty, ngưỡng cảnh báo và sao lưu dữ liệu') + `<div class="g2">
    ${card('Cấu hình chung', 'gear', `<form id="sf"><div class="field"><label>Tên công ty (hiển thị trên menu và bản in)</label><input name="company_name" value="${esc(S.company_name || '')}"></div>
      <div class="field"><label>Cảnh báo hợp đồng sắp hết hạn trước (ngày)</label><input name="expiring_days" type="number" min="1" value="${esc(S.expiring_days)}"></div>
      <div class="field"><label>Cảnh báo đợt thanh toán sắp đến hạn trước (ngày)</label><input name="payment_warning_days" type="number" min="0" value="${esc(S.payment_warning_days)}"></div>
      <button class="btn primary">${ic('save')}Lưu cấu hình</button></form>`)}
    ${card('Sao lưu dữ liệu', 'shield', `${b.today_done ? `<div class="msg ok">${ic('check')} Hôm nay đã có bản sao lưu.</div>` : `<div class="msg warn">Hôm nay chưa sao lưu. Hệ thống tự sao lưu sau ${b.hour}h, hoặc bấm "Sao lưu ngay".</div>`}
      ${b.state && b.state.lastError ? `<div class="msg err">Lỗi gần nhất: ${esc(b.state.lastError.message)}</div>` : ''}
      <dl class="kv"><dt>Thư mục sao lưu</dt><dd class="brk">${esc(b.dir)}</dd><dt>Lịch</dt><dd>Mỗi ngày sau ${b.hour}h (máy tắt thì lần bật sau sao lưu bù)</dd><dt>Giữ lại</dt><dd>${b.keep} bản gần nhất</dd><dt>Đã có</dt><dd>${b.backups.length} bản${b.backups[0] ? ', mới nhất ' + fmtDate(b.backups[0]) : ''}</dd></dl>
      <p class="muted small">Đổi thư mục sao lưu (ổ ngoài, NAS, Google Drive) trong file <b>cau-hinh.json</b> rồi khởi động lại website.</p><button class="btn primary" id="bk">${ic('save')}Sao lưu ngay</button>`)}
  </div>`);
  $('#sf').onsubmit = async (e) => { e.preventDefault(); await api('PUT', '/api/settings', Object.fromEntries(new FormData(e.target))); toast('Đã lưu cấu hình'); await loadData(); route(); };
  $('#bk').onclick = async () => { $('#bk').disabled = true; $('#bk').textContent = 'Đang sao lưu...'; try { const r = await api('POST', '/api/backup'); toast(`Đã sao lưu (${r.copied} file mới)`); } catch (e) { toast(e.message, true); } route(); };
};
PAGES['tai-khoan'] = () => {
  setMain(head('Tài khoản của tôi') + `<div class="g2">${card('Thông tin', 'users', `<dl class="kv"><dt>Họ tên</dt><dd>${esc(me.full_name)}</dd><dt>Tên đăng nhập</dt><dd>${esc(me.username)}</dd><dt>Email</dt><dd>${esc(me.email || '—')}</dd><dt>Phòng ban</dt><dd>${esc(me.department || '—')}</dd><dt>Quyền</dt><dd>${ROLES[me.role]}</dd></dl>`)}
    ${card('Đổi mật khẩu', 'key', `<form id="pwf"><div class="field"><label>Mật khẩu hiện tại</label><input name="old_password" type="password" required></div><div class="field"><label>Mật khẩu mới (tối thiểu 8 ký tự)</label><input name="new_password" type="password" required minlength="8"></div><button class="btn primary">Đổi mật khẩu</button></form>`)}</div>`);
  $('#pwf').onsubmit = async (e) => { e.preventDefault(); try { await api('PUT', '/api/auth/password', Object.fromEntries(new FormData(e.target))); e.target.reset(); toast('Đã đổi mật khẩu'); } catch (err) { toast(err.message, true); } };
};

// ---------- Tab Tiến độ: bảng dạng Excel (sửa trực tiếp trong ô) + biểu đồ thời gian ----------
const PG_COLS = [
  { k: 'title', label: 'Hạng mục / công việc', type: 'text', w: 280 },
  { k: 'owner_id', label: 'Người phụ trách', type: 'user', w: 140 },
  { k: 'start_date', label: 'Bắt đầu (KH)', type: 'date', w: 128 },
  { k: 'due_date', label: 'Hoàn thành (KH)', type: 'date', w: 128 },
  { k: 'done_at', label: 'Hoàn thành thực tế', type: 'date', w: 128 },
  { k: 'percent', label: '% hoàn thành', type: 'pct', w: 140 },
  { k: '_state', label: 'Trạng thái', type: 'state', w: 150 },
  { k: 'notes', label: 'Ghi chú', type: 'text', w: 280 },
];
const pgSort = (ms) => [...ms].sort((a, b) => String(a.start_date || a.due_date || '9').localeCompare(String(b.start_date || b.due_date || '9')) || String(a.due_date || '9').localeCompare(String(b.due_date || '9')) || a.id - b.id);
const pgColName = (i) => String.fromCharCode(65 + i);
const PG_W_KEY = 'ng_pg_widths';
const pgWidths = () => { let s = {}; try { s = JSON.parse(localStorage.getItem(PG_W_KEY) || '{}'); } catch {} return Object.fromEntries(PG_COLS.map((c) => [c.k, Number(s[c.k]) || c.w])); };
const pgFit = (t) => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };

function pgCell(col, m, ed) {
  const dis = ed ? '' : 'disabled';
  const id = m ? m.id : 'new';
  const v = m ? m[col.k] : '';
  if (col.type === 'state') return m ? `${chip(m._state)}${m._late ? ` <small class="bad">${m._late} ngày</small>` : ''}` : '';
  if (col.type === 'user') return `<select data-cell="${id}:${col.k}" ${dis}><option value=""></option>${D.users.filter((u) => u.status === 'active' || Number(v) === u.id).map((u) => `<option value="${u.id}" ${Number(v) === u.id ? 'selected' : ''}>${esc(u.full_name)}</option>`).join('')}</select>`;
  if (col.type === 'date') return `<input type="date" data-cell="${id}:${col.k}" value="${esc(v || '')}" ${dis}>`;
  if (col.type === 'pct') return `<div class="xl-pctw"><input type="number" min="0" max="100" step="5" data-cell="${id}:percent" value="${m ? Math.round(m._pct) : ''}" ${dis}><span>%</span>${m ? `<div class="bar"><i style="width:${m._pct}%"></i></div>` : ''}</div>`;
  return `<textarea rows="1" data-cell="${id}:${col.k}" ${dis} ${!m && col.k === 'title' ? 'placeholder="+ Gõ tên hạng mục mới…"' : ''}>${esc(v || '')}</textarea>`;
}

function pgHead(c) {
  const ms = c._ms; const n = (st) => ms.filter((m) => m._state === st).length;
  const late = n('Trễ hạn');
  return `<div class="kpis k5">${kpi('refresh', 'Tiến độ chung', Math.round(c._progress) + '%', bar(c._progress), 'violet')}${kpi('list', 'Tổng hạng mục', fmtNum(ms.length), '', 'teal')}${kpi('check2', 'Đã hoàn thành', fmtNum(ms.filter((m) => m._done).length), n('Hoàn thành trễ') ? `${n('Hoàn thành trễ')} hoàn thành trễ` : '', 'green')}${kpi('clock', 'Đang làm / sắp đến hạn', fmtNum(n('Đang làm') + n('Sắp đến hạn')), `${n('Chưa bắt đầu')} chưa bắt đầu`, 'blue')}${kpi('alert', 'Trễ hạn', fmtNum(late), late ? 'cần xử lý' : 'không có', 'red')}</div>`;
}

function pgGantt(c) {
  const T = today(); const ms = pgSort(c._ms);
  const dates = [c.start_date, c._end, T, ...ms.flatMap((m) => [m.start_date, m.due_date, m.done_at])].filter(Boolean).sort();
  if (!ms.some((m) => m.due_date || m.start_date)) return '<p class="muted">Nhập ngày bắt đầu và ngày hoàn thành kế hoạch cho các hạng mục để xem biểu đồ.</p>';
  const d0 = new Date(dates[0].slice(0, 7) + '-01T00:00:00'); const dl = new Date(dates[dates.length - 1] + 'T00:00:00');
  const d1 = new Date(dl.getFullYear(), dl.getMonth() + 1, 1); const span = d1 - d0 || 1;
  const x = (d) => Math.max(0, Math.min(100, (100 * (new Date(d + 'T00:00:00') - d0)) / span));
  const months = []; for (let d = new Date(d0); d < d1; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(d);
  const step = Math.ceil(months.length / 12);
  const ticks = months.map((d, i) => { const l = (100 * (d - d0)) / span; return `<i class="gt-tick" style="left:${l}%"></i>${i % step ? '' : `<span class="gt-lab" style="left:${l}%">${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getFullYear()).slice(2)}</span>`}`; }).join('');
  const rows = ms.map((m) => {
    const s = m.start_date || m.due_date; const e = m.due_date || m.start_date;
    const name = `<div class="gt-name" title="${esc(m.title)}">${esc(m.title)}<small>${fmtDate(s)} → ${fmtDate(e)}</small></div>`;
    if (!s) return `<div class="gt-row">${name}<div class="gt-track"></div></div>`;
    const a = x(s < e ? s : e), b = x(s < e ? e : s); const w = Math.max(b - a, 1);
    const tone = m._state === 'Trễ hạn' ? 'late' : m._done ? 'done' : 'run';
    return `<div class="gt-row">${name}<div class="gt-track"><div class="gt-bar ${tone}" style="left:${a}%;width:${w}%" title="${esc(m.title)}: ${Math.round(m._pct)}%"><i style="width:${m._pct}%"></i></div><span class="gt-pct" style="left:calc(${a + w}% + 6px)">${Math.round(m._pct)}%</span>${m.done_at ? `<b class="gt-done" style="left:${x(m.done_at)}%" title="Hoàn thành thực tế ${fmtDate(m.done_at)}"></b>` : ''}</div></div>`;
  }).join('');
  return `<div class="gantt"><div class="gt-row gt-head"><div class="gt-name"></div><div class="gt-track">${ticks}<em class="gt-today" style="left:${x(T)}%"><span>Hôm nay</span></em></div></div>${rows.replace(/<div class="gt-track">/g, `<div class="gt-track"><em class="gt-today" style="left:${x(T)}%"></em>`)}</div>
    <div class="gt-legend"><span><i class="gl run"></i>Kế hoạch (phần đậm = đã làm)</span><span><i class="gl done"></i>Hoàn thành</span><span><i class="gl late"></i>Trễ hạn</span><span><i class="gl dot"></i>Ngày hoàn thành thực tế</span><span><i class="gl today"></i>Hôm nay</span></div>`;
}

function progressTab(c, ed) {
  const ms = pgSort(c._ms);
  const W = pgWidths(); const total = 36 + PG_COLS.reduce((s, x) => s + W[x.k], 0) + (ed ? 38 : 0);
  const grid = `<div class="xl-wrap"><table class="xl-grid" style="width:${total}px">
    <colgroup><col style="width:36px">${PG_COLS.map((x) => `<col data-colk="${x.k}" style="width:${W[x.k]}px">`).join('')}${ed ? '<col style="width:38px">' : ''}</colgroup>
    <thead><tr class="xl-letters"><th></th>${PG_COLS.map((x, i) => `<th>${pgColName(i)}<span class="xl-rz" data-rz="${x.k}" title="Kéo để đổi độ rộng cột, bấm đúp để về mặc định"></span></th>`).join('')}${ed ? '<th></th>' : ''}</tr>
    <tr class="xl-labels"><th>1</th>${PG_COLS.map((x) => `<th>${x.label}</th>`).join('')}${ed ? '<th></th>' : ''}</tr></thead>
    <tbody>${ms.map((m, i) => `<tr data-row="${m.id}" class="${m._late ? 'is-late' : m._done ? 'is-done' : ''}"><th>${i + 2}</th>${PG_COLS.map((x) => `<td class="xl-${x.type}" data-col="${x.k}">${pgCell(x, m, ed)}</td>`).join('')}${ed ? `<td class="xl-act"><button class="ib t-red" data-xdel="${m.id}" title="Xóa hạng mục">${ic('trash')}</button></td>` : ''}</tr>`).join('')}
    ${ed ? `<tr class="xl-new"><th>${ms.length + 2}</th>${PG_COLS.map((x) => `<td class="xl-${x.type}">${pgCell(x, null, ed)}</td>`).join('')}<td></td></tr>` : ''}
    ${!ms.length && !ed ? '<tr><td colspan="99" class="empty">Chưa có hạng mục tiến độ</td></tr>' : ''}</tbody>
    <tfoot><tr><th></th><td><b>Tiến độ chung</b></td><td></td><td></td><td></td><td></td><td class="xl-pct" id="pgTotal">${bar(c._progress)}</td><td></td><td></td>${ed ? '<td></td>' : ''}</tr></tfoot>
  </table></div>
  <p class="muted small xl-tip">${ed ? 'Bấm vào ô để sửa trực tiếp như Excel, dùng phím Tab để sang ô kế tiếp, Shift + Enter để xuống dòng trong ô. Kéo mép tiêu đề cột (A, B, C…) để đổi độ rộng. Dữ liệu tự lưu khi rời khỏi ô. Gõ tên vào dòng cuối để thêm hạng mục mới. Nhập 100% hoặc ngày hoàn thành thực tế thì hạng mục được tính là đã xong.' : 'Bạn đang ở quyền chỉ xem.'} Tiến độ chung là trung bình % của các hạng mục (có tính tỷ trọng nếu đã nhập).</p>`;
  return `<div id="pgHead">${pgHead(c)}</div>`
    + card('Bảng tiến độ thực hiện', 'sheet', grid, `${btn('pgfs', 'expand', 'Toàn màn hình', '')}${ed ? btn('pgimp', 'upload', 'Nhập Excel', 'soft') : ''}${btn('pgxl', 'sheet', 'Xuất Excel', 'xl')}${ed ? `<button class="btn sm" id="pgform">${ic('plus')}Thêm bằng biểu mẫu</button>` : ''}${ed && c._ms.length ? btn('pgclr', 'trash', 'Xóa toàn bộ', 'danger') : ''}`)
    + card('Biểu đồ tiến độ theo thời gian', 'calendar', `<div id="pgGantt">${pgGantt(c)}</div>`);
}

function bindProgressTab(c, ed, reload) {
  const id = c.id;
  $('#pgxl').onclick = () => {
    const rows = pgSort(c._ms).map((m, i) => [i + 1, m.title, (M.user[Number(m.owner_id)] || {}).full_name || '', fmtDate(m.start_date), fmtDate(m.due_date), fmtDate(m.done_at), Math.round(m._pct), m._state, m.notes || '']);
    rows.push(['', 'Tiến độ chung', '', '', '', '', Math.round(c._progress), '', '']);
    exportXlsx(`Tien-do-${c.code || c.contract_no}`, `Bảng tiến độ – ${c.code || ''} – ${c.title}`, ['STT', 'Hạng mục / công việc', 'Người phụ trách', 'Bắt đầu (KH)', 'Hoàn thành (KH)', 'Hoàn thành thực tế', '% hoàn thành', 'Trạng thái', 'Ghi chú'], rows);
  };
  // xem toàn bộ chữ: ô tự giãn theo nội dung
  $$('.xl-grid textarea').forEach((t) => { pgFit(t); t.addEventListener('input', () => pgFit(t)); });
  // toàn màn hình
  const cardEl = $('.xl-wrap').closest('.card');
  const setFull = (on) => { G.pgFull = on; cardEl.classList.toggle('xl-full', on); document.body.classList.toggle('no-scroll', on); $('#pgfs').innerHTML = on ? `${ic('x')}Thoát toàn màn hình` : `${ic('expand')}Toàn màn hình`; $$('.xl-grid textarea').forEach(pgFit); };
  $('#pgfs').onclick = () => setFull(!G.pgFull);
  if (G.pgFull) setFull(true);
  if (!G.pgEsc) { G.pgEsc = true; document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && G.pgFull && !document.querySelector('.modal-bg')) { const b = $('#pgfs'); if (b) b.click(); else G.pgFull = false; } }); }
  // kéo đổi độ rộng cột
  const table = $('.xl-grid');
  $$('[data-rz]').forEach((h) => {
    h.onmousedown = (e) => {
      e.preventDefault(); const k = h.dataset.rz; const col = $(`col[data-colk="${k}"]`, table);
      const x0 = e.clientX; const w0 = col.getBoundingClientRect().width || parseFloat(col.style.width); const t0 = table.getBoundingClientRect().width;
      document.body.classList.add('col-resizing');
      const move = (ev) => { const w = Math.max(60, Math.round(w0 + ev.clientX - x0)); col.style.width = w + 'px'; table.style.width = t0 + (w - w0) + 'px'; };
      const up = () => {
        document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); document.body.classList.remove('col-resizing');
        const W = pgWidths(); W[k] = parseFloat(col.style.width); localStorage.setItem(PG_W_KEY, JSON.stringify(W)); $$('.xl-grid textarea').forEach(pgFit);
      };
      document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
    };
    h.ondblclick = () => { const W = pgWidths(); W[h.dataset.rz] = PG_COLS.find((c) => c.k === h.dataset.rz).w; localStorage.setItem(PG_W_KEY, JSON.stringify(W)); route(); };
  });
  if (!ed) return;
  $('#pgimp').onclick = () => importMilestones(c);
  if ($('#pgclr')) $('#pgclr').onclick = async () => {
    const ids = c._ms.map((m) => m.id);
    if (!ids.length) return;
    if (!(await askConfirm(`Xóa toàn bộ ${ids.length} hạng mục tiến độ của hợp đồng ${c.contract_no || ''}? Các hạng mục sẽ được chuyển vào Thùng rác và có thể khôi phục.`, { ok: 'Xóa toàn bộ', danger: true }))) return;
    await api('DELETE', '/api/r/milestones', { ids });
    await reload();
    undoToast(`Đã xóa ${ids.length} hạng mục tiến độ.`, async () => {
      await api('POST', '/api/trash/restore', { items: ids.map((x) => ({ res: 'milestones', id: x })) });
      toast('Đã khôi phục bảng tiến độ.'); await reload();
    });
  };
  if ($('#pgform')) $('#pgform').onclick = () => openRecordForm('milestones', { preset: { contract_id: id, owner_id: c.owner_id }, hide: ['contract_id', 'done'] });
  const refreshSide = () => {
    derive();
    $('#pgHead').innerHTML = pgHead(c); $('#pgGantt').innerHTML = pgGantt(c); $('#pgTotal').innerHTML = bar(c._progress);
    for (const m of c._ms) {
      const tr = $(`tr[data-row="${m.id}"]`); if (!tr) continue;
      tr.className = m._late ? 'is-late' : m._done ? 'is-done' : '';
      tr.querySelector('[data-col="_state"]').innerHTML = pgCell(PG_COLS[6], m, ed);
      const b = tr.querySelector('.xl-pctw .bar i'); if (b) b.style.width = m._pct + '%';
      const p = tr.querySelector('[data-cell$=":percent"]'); if (p && document.activeElement !== p) p.value = Math.round(m._pct);
    }
  };
  $$('[data-cell]').forEach((el) => {
    el.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) { e.preventDefault(); el.blur(); } };
    el.onchange = async () => {
      const [rid, k] = el.dataset.cell.split(':'); let v = el.value;
      if (rid === 'new') {
        if (k !== 'title' || !v.trim()) return;
        const rec = { contract_id: id, done: 0 };
        $$('[data-cell^="new:"]').forEach((x) => { const kk = x.dataset.cell.split(':')[1]; if (x.value !== '') rec[kk] = x.value; });
        if (rec.percent !== undefined) { const p = Math.max(0, Math.min(100, Number(rec.percent) || 0)); rec.percent = p; if (p >= 100) { rec.done = 1; rec.done_at = rec.done_at || today(); } }
        if (rec.done_at) { rec.done = 1; rec.percent = 100; }
        try { await api('POST', '/api/r/milestones', [rec]); } catch (e) { toast(e.message, true); return; }
        await loadData(); route(); setTimeout(() => { const n = $('[data-cell="new:title"]'); if (n) n.focus(); }, 60);
        return;
      }
      const m = D.milestones.find((x) => x.id === Number(rid)); if (!m) return;
      const patch = {};
      if (k === 'percent') {
        const p = Math.max(0, Math.min(100, Number(v) || 0)); el.value = p;
        Object.assign(patch, { percent: p, done: p >= 100 ? 1 : 0, done_at: p >= 100 ? (m.done_at || today()) : '' });
      } else if (k === 'done_at') {
        Object.assign(patch, v ? { done_at: v, done: 1, percent: 100 } : { done_at: '', done: 0, percent: Number(m.percent) >= 100 ? 0 : Number(m.percent) || 0 });
      } else if (k === 'title' && !v.trim()) { el.value = m.title; toast('Tên hạng mục không được để trống', true); return; }
      else patch[k] = v;
      el.closest('td').classList.add('saving');
      try { await api('PUT', `/api/r/milestones/${m.id}`, patch); } catch (e) { toast(e.message, true); el.closest('td').classList.remove('saving'); return; }
      Object.assign(m, patch);
      const tr = el.closest('tr');
      if (patch.done_at !== undefined && k !== 'done_at') { const d = tr.querySelector('[data-cell$=":done_at"]'); if (d) d.value = patch.done_at; }
      if (patch.percent !== undefined && k !== 'percent') { const p = tr.querySelector('[data-cell$=":percent"]'); if (p) p.value = patch.percent; }
      el.closest('td').classList.remove('saving'); el.closest('td').classList.add('saved'); setTimeout(() => el.closest('td') && el.closest('td').classList.remove('saved'), 900);
      refreshSide();
    };
  });
  $$('[data-xdel]').forEach((b) => (b.onclick = async () => {
    const m = D.milestones.find((x) => x.id === Number(b.dataset.xdel));
    if (!(await askConfirm(`Xóa hạng mục "${m ? m.title : ''}"?`, { ok: 'Xóa', danger: true }))) return;
    await api('DELETE', '/api/r/milestones', { ids: [Number(b.dataset.xdel)] }); reload();
  }));
}
