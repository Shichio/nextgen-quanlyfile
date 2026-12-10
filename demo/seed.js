/* Dữ liệu mẫu cho bản demo (tên công ty là giả định). Ngày tính tương đối so với hôm nay. */
(function (root) {
  function makeSeed() {
    const day = (n) => { const d = new Date(Date.now() + n * 864e5); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
    const ts = (n, h = '09:00:00') => day(n) + ' ' + h;
    const yr = new Date().getFullYear();
    const users = [
      { id: 1, username: 'admin', full_name: 'Quản trị viên', email: 'admin@nextgen.example', department: 'Ban Giám đốc', role: 'admin', status: 'active', created_at: ts(-200), pw: '123456' },
      { id: 2, username: 'lan.tt', full_name: 'Trần Thị Lan', email: 'lan@nextgen.example', department: 'Phòng Thương mại', role: 'member', status: 'active', created_at: ts(-190), pw: '123456' },
      { id: 3, username: 'hung.nv', full_name: 'Nguyễn Văn Hùng', email: 'hung@nextgen.example', department: 'Phòng Dự án', role: 'member', status: 'active', created_at: ts(-180), pw: '123456' },
      { id: 4, username: 'mai.pt', full_name: 'Phạm Thu Mai', email: 'mai@nextgen.example', department: 'Phòng Kế toán', role: 'member', status: 'active', created_at: ts(-170), pw: '123456' },
      { id: 5, username: 'quan.lm', full_name: 'Lê Minh Quân', email: 'quan@nextgen.example', department: 'Phòng Kỹ thuật', role: 'viewer', status: 'active', created_at: ts(-100), pw: '123456' },
      { id: 6, username: 'minh.pq', full_name: 'Phạm Quang Minh', email: 'minh@nextgen.example', department: 'Phòng HSE', role: 'member', status: 'pending', created_at: ts(-1, '15:20:00'), pw: '123456' },
    ];
    const P = (id, name, kind, tax, contact, phone) => ({ id, code: `DT${yr}-${String(id).padStart(4, '0')}`, name, kind, tax_code: tax, contact_name: contact, phone, email: '', address: 'Bà Rịa – Vũng Tàu', status: 'Đang hợp tác', notes: '', created_at: ts(-200) });
    const partners = [
      P(1, 'Liên doanh Dầu khí Biển Đông', 'Khách hàng', '3500102345', 'Ông Sergei K.', '0254 383 0001'),
      P(2, 'Công ty Khoan Dầu Phương Nam', 'Khách hàng', '0305678912', 'Bà Ngô Thu Hà', '028 3911 2222'),
      P(3, 'Tổng công ty Dịch vụ Kỹ thuật Hàng Hải', 'Khách hàng', '0301234567', 'Ông Đỗ Văn Tài', '0254 381 4444'),
      P(4, 'Nhà máy Lọc dầu Miền Trung', 'Khách hàng', '4300345678', 'Bà Lý Mỹ Duyên', '0255 382 5555'),
      P(5, 'Công ty Khí Đông Nam Bộ', 'Khách hàng', '3500456789', 'Ông Hồ Quốc Bảo', '0254 383 6666'),
      P(6, 'Công ty TNHH Van Công nghiệp Á Châu', 'Nhà cung cấp', '0312345678', 'Ông Trịnh Nam', '028 3812 7777'),
      P(7, 'Công ty CP Ống thép Sao Biển', 'Nhà cung cấp', '0319876543', 'Bà Vũ Lan Anh', '0274 371 8888'),
    ];
    const C = (id, no, title, project, pid, type, dep, owner, sign, start, end, value, cur, status, doc, notes) =>
      ({ id, code: `HD${yr}-${String(id).padStart(4, '0')}`, contract_no: no, title, project, partner_id: pid, type, department: dep, owner_id: owner, sign_date: day(sign), start_date: day(start), end_date: day(end), value, currency: cur, status, doc_status: doc, progress: 0, notes, created_by: 1, created_at: ts(sign), updated_at: ts(Math.min(-1, sign + 20)) });
    // tham số ngày là số ngày so với hôm nay
    const raw = [
      [1, '015/HĐ-NG-BĐ', 'Cung cấp van an toàn và phụ kiện đầu giếng', 'Giàn nhẹ BĐ-9', 1, 'Vật tư', 'Phòng Thương mại', 2, -150, -145, 25, 4850000000, 'VND', 'Đang thực hiện', 'Đầy đủ', 'Giao hàng 2 đợt, kèm MTC và CO/CQ.'],
      [2, '021/HĐ-NG-PN', 'Cung cấp nhân công vận hành giàn khoan (12 người)', 'Giàn khoan tự nâng PN-03', 2, 'Nhân công', 'Phòng Dự án', 3, -230, -220, 140, 185000, 'USD', 'Đang thực hiện', 'Đầy đủ', 'Luân phiên 28/28. Chứng chỉ BOSIET bắt buộc.'],
      [3, '009/HĐ-NG-MT', 'Dịch vụ bảo dưỡng bồn chứa', 'Bảo dưỡng tổng thể nhà máy', 4, 'Dịch vụ', 'Phòng Kỹ thuật', 3, -300, -290, -12, 2100000000, 'VND', 'Đang thực hiện', 'Thiếu phụ lục', ''],
      [4, '030/HĐ-NG-HH', 'Cung cấp ống thép và mặt bích', 'Đường ống Lô B', 3, 'Vật tư', 'Phòng Thương mại', 2, -40, -35, 120, 7300000000, 'VND', 'Đã ký', 'Đầy đủ', ''],
      [5, 'BG-112', 'Dịch vụ kiểm định thiết bị nâng', 'Kho cảng Phú Mỹ', 5, 'Dịch vụ', 'Phòng HSE', 2, -6, 10, 190, 650000000, 'VND', 'Chờ ký', 'Đang bổ sung', 'Chờ khách phản hồi báo giá lần 2.'],
      [6, '004/HĐ-NG-BĐ', 'Cung cấp hóa phẩm khoan', 'Mỏ Rồng Xanh', 1, 'Vật tư', 'Phòng Thương mại', 2, -420, -410, -40, 3200000000, 'VND', 'Đã thanh lý', 'Đầy đủ', ''],
      [7, '017/HĐ-NG-HH', 'Thuê xe cẩu 80 tấn phục vụ lắp đặt', 'Căn cứ dịch vụ Vũng Tàu', 3, 'Thuê thiết bị', 'Phòng Dự án', 3, -120, -115, 18, 960000000, 'VND', 'Đang thực hiện', 'Đầy đủ', ''],
      [8, '024/HĐ-NG-K', 'Bảo trì hệ thống đo đếm khí', 'Trạm phân phối khí Phú Mỹ', 5, 'Dịch vụ', 'Phòng Kỹ thuật', 5, -200, -195, 160, 1450000000, 'VND', 'Đang thực hiện', 'Đầy đủ', ''],
      [9, '011/HĐ-NG-PN', 'Cung cấp thợ hàn chứng chỉ 6G (8 người)', 'Giàn khoan PN-05', 2, 'Nhân công', 'Phòng Dự án', 3, -330, -320, -3, 96000, 'USD', 'Đang thực hiện', 'Đầy đủ', 'Đã hết hạn, chờ xác nhận khối lượng cuối.'],
      [10, '002/HĐ-NG-MT', 'Cung cấp gioăng, bu lông chịu nhiệt', 'Phân xưởng RFCC', 4, 'Vật tư', 'Phòng Thương mại', 2, -380, -375, -60, 820000000, 'VND', 'Chờ thanh lý', 'Thiếu bản gốc', ''],
      [11, '033/HĐ-NG-BĐ', 'Dịch vụ làm sạch két chứa dầu thô', 'Kho nổi FSO-1', 1, 'Dịch vụ', 'Phòng HSE', 4, -20, -10, 75, 2750000000, 'VND', 'Đã ký', 'Đầy đủ', ''],
      [12, '035/HĐ-NG-K', 'Tổng thầu bảo dưỡng định kỳ trạm nén khí', 'Trạm nén khí Đông Nam Bộ', 5, 'Tổng hợp', 'Ban Giám đốc', 1, -3, 15, 380, 12500000000, 'VND', 'Dự thảo', 'Đang bổ sung', 'Đang thương thảo điều khoản thanh toán.'],
      [13, '006/HĐ-NG-HH', 'Cung cấp sơn chống ăn mòn ngoài khơi', 'Chân đế giàn HH-2', 3, 'Vật tư', 'Phòng Thương mại', 2, -260, -255, 30, 1980000000, 'VND', 'Đang thực hiện', 'Đầy đủ', ''],
      [14, '019/HĐ-NG-PN', 'Đào tạo an toàn BOSIET/HUET cho nhân sự', 'Trung tâm đào tạo', 2, 'Dịch vụ', 'Phòng HSE', 4, -90, -85, 45, 380000000, 'VND', 'Đang thực hiện', 'Đầy đủ', ''],
    ];
    const contracts = raw.map((r) => C(...r));
    let mid = 0; const milestones = [];
    // [hạng mục, bắt đầu, hạn hoàn thành, % hoàn thành, ngày xong thực tế (null = chưa), ghi chú]
    const MS = (cid, owner, list) => list.forEach(([title, s, d, pct, doneAt, notes]) => milestones.push({ id: ++mid, contract_id: cid, title, owner_id: owner, start_date: day(s), due_date: day(d), percent: doneAt !== null && doneAt !== undefined ? 100 : pct, done: doneAt !== null && doneAt !== undefined ? 1 : 0, done_at: doneAt !== null && doneAt !== undefined ? day(doneAt) : null, notes: notes || '', created_at: ts(-100) }));
    MS(1, 2, [['Ký hợp đồng', -150, -150, 100, -150], ['Đặt hàng nhà sản xuất', -148, -120, 100, -118, 'Trễ 2 ngày do chờ xác nhận bản vẽ'], ['Giao hàng đợt 1', -110, -60, 100, -61], ['Giao hàng đợt 2', -55, 5, 70, null, 'Hàng đang về cảng'], ['Nghiệm thu & thanh toán', 5, 25, 0, null]]);
    MS(2, 3, [['Huy động nhân sự', -225, -220, 100, -220], ['Vận hành quý 1–2', -220, -40, 100, -40], ['Đánh giá giữa kỳ', -45, -40, 100, -38], ['Vận hành quý 3–4', -40, 140, 45, null], ['Kết thúc hợp đồng', 130, 140, 0, null]]);
    MS(3, 3, [['Khảo sát hiện trường', -290, -285, 100, -285], ['Thi công làm sạch', -285, -120, 100, -110], ['Sơn phủ, kiểm tra NDT', -120, -30, 100, -28], ['Nghiệm thu', -30, -14, 60, null, 'Chờ chủ đầu tư ký biên bản']]);
    MS(4, 2, [['Tạm ứng 30%', -35, -20, 100, -20], ['Sản xuất & kiểm tra tại xưởng', -30, 45, 35, null], ['Giao hàng', 45, 60, 0, null], ['Nghiệm thu', 60, 110, 0, null]]);
    MS(7, 3, [['Huy động thiết bị', -115, -112, 100, -112], ['Lắp đặt kết cấu', -110, -5, 85, null, 'Chậm do thời tiết'], ['Hoàn thành lắp đặt', -5, 10, 0, null]]);
    MS(8, 5, [['Bảo trì quý 1', -195, -150, 100, -150], ['Bảo trì quý 2', -150, -60, 100, -62], ['Bảo trì quý 3', -60, 30, 50, null], ['Bảo trì quý 4', 30, 120, 0, null]]);
    MS(11, 4, [['Huy động', -5, 3, 40, null], ['Làm sạch két', 3, 55, 0, null], ['Bàn giao', 55, 70, 0, null]]);
    MS(12, 1, [['Thương thảo, ký hợp đồng', -3, 10, 60, null], ['Lập kế hoạch bảo dưỡng chi tiết', 10, 40, 0, null], ['Bảo dưỡng máy nén số 1', 40, 120, 0, null], ['Bảo dưỡng máy nén số 2', 120, 200, 0, null], ['Chạy thử & nghiệm thu', 200, 230, 0, null]]);
    MS(13, 2, [['Giao hàng đợt 1', -250, -200, 100, -201], ['Giao hàng đợt 2', -200, -100, 100, -98], ['Giao hàng đợt 3', -100, -5, 80, null, 'Thiếu 2 thùng sơn lót']]);
    MS(14, 4, [['Khóa 1', -85, -60, 100, -60], ['Khóa 2', -45, -20, 100, -20], ['Khóa 3', 15, 30, 0, null]]);
    let pid = 0; const payment_plans = [];
    const PL = (cid, list) => list.forEach(([phase, amount, d]) => { pid++; payment_plans.push({ id: pid, code: `KH${yr}-${String(pid).padStart(4, '0')}`, contract_id: cid, phase, content: '', amount, due_date: day(d), created_at: ts(-100) }); });
    PL(1, [['Đợt 1 – Tạm ứng 30%', 1455000000, -140], ['Đợt 2 – Giao hàng đợt 1', 1940000000, -50], ['Đợt 3 – Nghiệm thu', 1455000000, 30]]);
    PL(2, [['Tháng 1–3', 46250, -130], ['Tháng 4–6', 46250, -40], ['Tháng 7–9', 46250, 50], ['Tháng 10–12', 46250, 140]]);
    PL(3, [['Tạm ứng', 630000000, -280], ['Thanh toán khối lượng', 1050000000, -50], ['Quyết toán', 420000000, -5]]);
    PL(4, [['Tạm ứng 30%', 2190000000, -15], ['Giao hàng 60%', 4380000000, 70], ['Bảo hành 10%', 730000000, 150]]);
    PL(7, [['Tháng 1', 320000000, -85], ['Tháng 2', 320000000, -55], ['Tháng 3', 320000000, -25]]);
    PL(8, [['Quý 1', 362500000, -140], ['Quý 2', 362500000, -50], ['Quý 3', 362500000, 40], ['Quý 4', 362500000, 130]]);
    PL(9, [['Đợt 1', 48000, -200], ['Đợt 2', 48000, -20]]);
    PL(10, [['Thanh toán 100%', 820000000, -90]]);
    PL(11, [['Tạm ứng 20%', 550000000, 4], ['Hoàn thành 80%', 2200000000, 80]]);
    PL(13, [['Đợt 1', 660000000, -190], ['Đợt 2', 660000000, -90], ['Đợt 3', 660000000, 3]]);
    PL(14, [['Khóa 1', 126000000, -50], ['Khóa 2', 127000000, -10], ['Khóa 3', 127000000, 40]]);
    PL(6, [['Thanh toán 100%', 3200000000, -200]]);
    let tid = 0; const payments = [];
    const PAY = (plan, amount, d, method = 'Chuyển khoản') => { const p = payment_plans.find((x) => x.id === plan); tid++; payments.push({ id: tid, code: `TT${yr}-${String(tid).padStart(4, '0')}`, contract_id: p.contract_id, plan_id: plan, pay_date: day(d), amount, method, reference: `UNC-${1000 + tid}`, notes: '', created_at: ts(d) }); };
    PAY(1, 1455000000, -138); PAY(2, 1200000000, -45);
    PAY(4, 46250, -128); PAY(5, 46250, -35);
    PAY(8, 630000000, -275); PAY(9, 700000000, -40);
    PAY(11, 2190000000, -12);
    PAY(14, 320000000, -80); PAY(15, 320000000, -50);
    PAY(17, 362500000, -135); PAY(18, 362500000, -45);
    PAY(21, 48000, -195);
    PAY(22, 500000000, -60, 'Bù trừ công nợ');
    PAY(25, 660000000, -185); PAY(26, 660000000, -85);
    PAY(28, 126000000, -48); PAY(29, 127000000, -8);
    PAY(31, 3200000000, -198);
    const appendices = [
      { id: 1, code: `PL${yr}-0001`, contract_id: 1, appendix_no: 'PL-01', title: 'Bổ sung 20 bộ van cầu DN50', sign_date: day(-70), value_increase: 380000000, value_decrease: 0, new_end_date: null, status: 'Đã ký', notes: '' },
      { id: 2, code: `PL${yr}-0002`, contract_id: 3, appendix_no: 'PL-02', title: 'Gia hạn thời gian thi công', sign_date: day(-30), value_increase: 0, value_decrease: 0, new_end_date: day(20), status: 'Dự thảo', notes: 'Chờ khách hàng ký.' },
      { id: 3, code: `PL${yr}-0003`, contract_id: 7, appendix_no: 'PL-01', title: 'Giảm 5 ngày thuê do hoàn thành sớm', sign_date: day(-20), value_increase: 0, value_decrease: 45000000, new_end_date: null, status: 'Đã ký', notes: '' },
      { id: 4, code: `PL${yr}-0004`, contract_id: 2, appendix_no: 'PL-01', title: 'Bổ sung 2 thợ vận hành cẩu', sign_date: day(-60), value_increase: 24000, value_decrease: 0, new_end_date: null, status: 'Đã ký', notes: '' },
    ];
    const acceptances = [
      { id: 1, code: `NT${yr}-0001`, contract_id: 1, title: 'Nghiệm thu hàng đợt 1', accept_date: day(-55), value: 2400000000, result: 'Đạt', status: 'Đã nghiệm thu', notes: '' },
      { id: 2, code: `NT${yr}-0002`, contract_id: 3, title: 'Nghiệm thu hoàn thành bảo dưỡng', accept_date: day(-8), value: 2100000000, result: 'Đạt có điều kiện', status: 'Chờ nghiệm thu', notes: 'Còn 3 hạng mục sơn hoàn thiện.' },
      { id: 3, code: `NT${yr}-0003`, contract_id: 13, title: 'Nghiệm thu sơn đợt 2', accept_date: day(-95), value: 660000000, result: 'Đạt', status: 'Đã nghiệm thu', notes: '' },
      { id: 4, code: `NT${yr}-0004`, contract_id: 6, title: 'Nghiệm thu thanh lý', accept_date: day(-45), value: 3200000000, result: 'Đạt', status: 'Đã nghiệm thu', notes: '' },
    ];
    const invoices = [
      { id: 1, code: `HDN${yr}-0001`, contract_id: 1, invoice_no: '0001245', invoice_date: day(-140), amount: 1455000000, vat_rate: 8, status: 'Đã thanh toán' },
      { id: 2, code: `HDN${yr}-0002`, contract_id: 1, invoice_no: '0001377', invoice_date: day(-52), amount: 1940000000, vat_rate: 8, status: 'Chưa thanh toán' },
      { id: 3, code: `HDN${yr}-0003`, contract_id: 4, invoice_no: '0001402', invoice_date: day(-15), amount: 2190000000, vat_rate: 8, status: 'Đã thanh toán' },
      { id: 4, code: `HDN${yr}-0004`, contract_id: 3, invoice_no: '0001388', invoice_date: day(-48), amount: 1050000000, vat_rate: 8, status: 'Chưa thanh toán' },
      { id: 5, code: `HDN${yr}-0005`, contract_id: 8, invoice_no: '0001395', invoice_date: day(-50), amount: 362500000, vat_rate: 8, status: 'Đã thanh toán' },
    ];
    const F = (id, cid, module, category, name, size, by, d) => ({ id, contract_id: cid, module, ref_id: null, category, original_name: name, size, mime: name.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream', note: '', uploaded_by: by, uploaded_at: ts(d, '14:30:00') });
    const files = [
      F(1, 1, 'Hợp đồng', 'Hợp đồng bản scan', 'HD-015-BD (ban ky).pdf', 2340000, 2, -148), F(2, 1, 'Hợp đồng', 'Chứng chỉ / MTC / CO-CQ', 'MTC van an toan lo 1.pdf', 880000, 2, -60),
      F(3, 1, 'Nghiệm thu', 'Biên bản nghiệm thu', 'BB nghiem thu dot 1.pdf', 410000, 3, -55), F(4, 2, 'Hợp đồng', 'Hợp đồng bản scan', 'Contract PN-NG manpower.pdf', 1900000, 3, -228),
      F(5, 4, 'Hợp đồng', 'Hồ sơ thầu / Báo giá', 'Bao gia ong thep.xlsx', 96000, 2, -45), F(6, 6, 'Hóa đơn', 'Hóa đơn', 'Hoa don dot cuoi.pdf', 150000, 4, -199),
      F(7, 1, 'Thanh toán', 'Đề nghị thanh toán', 'De nghi thanh toan dot 2.pdf', 220000, 4, -52), F(8, 3, 'Hợp đồng', 'Hợp đồng bản scan', 'HD-009-MT.pdf', 1650000, 3, -298),
      F(9, 8, 'Thanh toán', 'Chứng từ thanh toán', 'UNC quy 2.pdf', 120000, 4, -45), F(10, 13, 'Nghiệm thu', 'Biên bản nghiệm thu', 'BB nghiem thu son dot 2.pdf', 380000, 2, -95),
    ];
    const activity = [];
    let aid = 0; const A = (cid, uid, module, record, action, d, h) => activity.push({ id: ++aid, contract_id: cid, user_id: uid, module, record, action, at: ts(d, h) });
    contracts.forEach((c) => A(c.id, c.owner_id, 'Hợp đồng', c.code, `Thêm hợp đồng ${c.code}`, Math.round((Date.parse(c.sign_date) - Date.now()) / 864e5), '10:00:00'));
    payments.forEach((p) => A(p.contract_id, 4, 'Thanh toán', p.code, `Thêm thanh toán ${p.code}`, Math.round((Date.parse(p.pay_date) - Date.now()) / 864e5), '15:00:00'));
    files.forEach((f) => A(f.contract_id, f.uploaded_by, 'Tài liệu', f.original_name, `Tải lên tài liệu "${f.original_name}" (${f.category})`, Math.round((Date.parse(f.uploaded_at.slice(0, 10)) - Date.now()) / 864e5), '14:30:00'));
    activity.sort((a, b) => a.at.localeCompare(b.at)).forEach((a, i) => (a.id = i + 1));
    return { users, partners, contracts, milestones, payment_plans, payments, appendices, acceptances, invoices, files, activity };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = makeSeed; else root.NG_SEED = makeSeed;
})(this);
