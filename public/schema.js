/* Cấu trúc dữ liệu dùng chung cho máy chủ (Node) và giao diện (trình duyệt).
   Thêm trường mới ở đây: máy chủ tự thêm cột, form và bảng tự hiển thị. */
(function (root) {
  const CONTRACT_STATUSES = ['Dự thảo', 'Chờ ký', 'Đã ký', 'Đang thực hiện', 'Tạm dừng', 'Chờ thanh lý', 'Đã thanh lý', 'Đã hủy'];
  const ref = (k, label, res, extra) => Object.assign({ k, label, type: 'ref', ref: res }, extra || {});
  const RESOURCES = {
    partners: {
      title: 'Đối tác', prefix: 'DT', labelKey: 'name', unique: 'name',
      fields: [
        { k: 'code', label: 'Mã đối tác', help: 'Để trống để hệ thống tự sinh mã.' },
        { k: 'name', label: 'Tên đối tác', req: true, span: 2, help: 'Tên công ty / đơn vị đầy đủ. Không trùng với đối tác khác.' },
        { k: 'kind', label: 'Loại đối tác', type: 'select', opts: ['Khách hàng', 'Nhà cung cấp', 'Nhà thầu phụ', 'Khác'] },
        { k: 'tax_code', label: 'Mã số thuế' },
        { k: 'contact_name', label: 'Người liên hệ' },
        { k: 'phone', label: 'Điện thoại' },
        { k: 'email', label: 'Email' },
        { k: 'bank_account', label: 'Tài khoản ngân hàng' },
        { k: 'address', label: 'Địa chỉ', span: 2 },
        { k: 'status', label: 'Trạng thái', type: 'select', opts: ['Đang hợp tác', 'Ngừng hợp tác'], def: 'Đang hợp tác' },
        { k: 'notes', label: 'Ghi chú', type: 'textarea', span: 3 },
      ],
    },
    contracts: {
      title: 'Hợp đồng', prefix: 'HD', labelKey: 'title', unique: 'contract_no',
      fields: [
        { k: 'code', label: 'Mã hợp đồng', help: 'Mã quản lý nội bộ. Để trống để tự sinh (vd: HD2026-0001).' },
        { k: 'contract_no', label: 'Số hợp đồng', req: true, help: 'Số trên văn bản hợp đồng. Không trùng với hợp đồng khác.' },
        { k: 'title', label: 'Tên hợp đồng', req: true, help: 'Nội dung chính của hợp đồng.' },
        { k: 'type', label: 'Loại hợp đồng', type: 'catalog', cat: 'Loại hợp đồng', req: true },
        ref('partner_id', 'Đối tác', 'partners', { req: true, help: 'Chọn đối tác đã khai báo tại Danh mục → Đối tác.' }),
        { k: 'project', label: 'Dự án / Công trình', help: 'Vd: Giàn MSP-9, Lô B – Ô Môn.' },
        { k: 'department', label: 'Bộ phận', type: 'catalog', cat: 'Bộ phận' },
        { k: 'owner_id', label: 'Người phụ trách', type: 'user', req: true },
        { k: 'sign_date', label: 'Ngày ký', type: 'date' },
        { k: 'start_date', label: 'Ngày bắt đầu', type: 'date', req: true },
        { k: 'end_date', label: 'Ngày hết hạn', type: 'date', req: true, help: 'Dùng để tính số ngày còn lại và cảnh báo sắp hết hạn.' },
        { k: 'value', label: 'Giá trị hợp đồng', type: 'money', num: true, req: true, help: 'Giá trị gốc. Phụ lục đã ký sẽ tự điều chỉnh giá trị hiệu lực.' },
        { k: 'currency', label: 'Tiền tệ', type: 'select', opts: ['VND', 'USD', 'EUR'], def: 'VND' },
        { k: 'status', label: 'Trạng thái hợp đồng', type: 'select', opts: CONTRACT_STATUSES, def: 'Dự thảo', help: 'Hệ thống tự cảnh báo Sắp hết hạn / Đã hết hạn theo ngày hết hạn.' },
        { k: 'doc_status', label: 'Tình trạng hồ sơ', type: 'catalog', cat: 'Tình trạng hồ sơ' },
        { k: 'progress', label: 'Tiến độ thủ công (%)', type: 'num', num: true, help: 'Nếu có mốc tiến độ, hệ thống tự tính theo mốc.' },
        { k: 'notes', label: 'Ghi chú', type: 'textarea', span: 3 },
      ],
    },
    milestones: {
      title: 'Tiến độ', labelKey: 'title',
      fields: [ref('contract_id', 'Hợp đồng', 'contracts', { req: true }),
        { k: 'title', label: 'Hạng mục / công việc', req: true, span: 2, help: 'Vd: Giao hàng đợt 1, Thi công, Nghiệm thu.' },
        { k: 'owner_id', label: 'Người phụ trách', type: 'user' },
        { k: 'start_date', label: 'Bắt đầu (kế hoạch)', type: 'date' },
        { k: 'due_date', label: 'Hoàn thành (kế hoạch)', type: 'date', help: 'Quá ngày này mà chưa xong sẽ báo trễ hạn.' },
        { k: 'percent', label: '% hoàn thành', type: 'num', num: true, help: 'Từ 0 đến 100. Nhập 100 là hạng mục đã xong.' },
        { k: 'done_at', label: 'Ngày hoàn thành thực tế', type: 'date', help: 'Có ngày này thì hạng mục được tính là đã xong.' },
        { k: 'weight', label: 'Tỷ trọng', type: 'num', num: true, help: 'Không bắt buộc. Hạng mục tỷ trọng lớn ảnh hưởng nhiều hơn đến tiến độ chung. Để trống = 1.' },
        { k: 'done', label: 'Đã xong', type: 'num', num: true },
        { k: 'notes', label: 'Ghi chú', type: 'textarea', span: 3 }],
    },
    appendices: {
      title: 'Phụ lục', prefix: 'PL', labelKey: 'title',
      fields: [
        { k: 'code', label: 'Mã phụ lục', help: 'Để trống để tự sinh.' },
        ref('contract_id', 'Hợp đồng', 'contracts', { req: true }),
        { k: 'appendix_no', label: 'Số phụ lục' },
        { k: 'title', label: 'Tên / nội dung phụ lục', req: true, span: 2 },
        { k: 'sign_date', label: 'Ngày ký phụ lục', type: 'date' },
        { k: 'value_increase', label: 'Giá trị tăng', type: 'money', num: true },
        { k: 'value_decrease', label: 'Giá trị giảm', type: 'money', num: true },
        { k: 'new_end_date', label: 'Gia hạn đến ngày', type: 'date', help: 'Nếu phụ lục gia hạn hợp đồng.' },
        { k: 'status', label: 'Trạng thái phụ lục', type: 'select', opts: ['Dự thảo', 'Đã ký', 'Đã hủy'], def: 'Dự thảo', help: 'Chỉ phụ lục "Đã ký" mới điều chỉnh giá trị và thời hạn.' },
        { k: 'notes', label: 'Ghi chú', type: 'textarea', span: 3 },
      ],
    },
    acceptances: {
      title: 'Nghiệm thu', prefix: 'NT', labelKey: 'title',
      fields: [
        { k: 'code', label: 'Mã nghiệm thu', help: 'Để trống để tự sinh.' },
        ref('contract_id', 'Hợp đồng', 'contracts', { req: true }),
        { k: 'title', label: 'Nội dung nghiệm thu', req: true },
        { k: 'accept_date', label: 'Ngày nghiệm thu', type: 'date', req: true },
        { k: 'value', label: 'Giá trị nghiệm thu', type: 'money', num: true },
        { k: 'result', label: 'Kết quả', type: 'select', opts: ['Đạt', 'Đạt có điều kiện', 'Không đạt'], def: 'Đạt' },
        { k: 'status', label: 'Trạng thái', type: 'select', opts: ['Chờ nghiệm thu', 'Đã nghiệm thu', 'Từ chối'], def: 'Chờ nghiệm thu' },
        { k: 'notes', label: 'Ghi chú', type: 'textarea', span: 3 },
      ],
    },
    payment_plans: {
      title: 'Kế hoạch thanh toán', prefix: 'KH', labelKey: 'phase',
      fields: [
        { k: 'code', label: 'Mã kế hoạch', help: 'Để trống để tự sinh.' },
        ref('contract_id', 'Hợp đồng', 'contracts', { req: true, help: 'Chọn hợp đồng gốc để liên kết công nợ và hồ sơ.' }),
        { k: 'phase', label: 'Đợt thanh toán', req: true, help: 'Vd: Đợt 1 – Tạm ứng 30%.' },
        { k: 'content', label: 'Nội dung thanh toán', type: 'textarea', span: 3 },
        { k: 'amount', label: 'Số tiền phải thanh toán', type: 'money', num: true, req: true, help: 'Số tiền của đợt này, không phải tổng giá trị hợp đồng.' },
        { k: 'due_date', label: 'Ngày dự kiến thanh toán', type: 'date', req: true, help: 'Quá ngày này mà chưa thu đủ sẽ báo quá hạn.' },
        { k: 'notes', label: 'Ghi chú', type: 'textarea', span: 3 },
      ],
    },
    payments: {
      title: 'Thanh toán', prefix: 'TT', labelKey: 'reference',
      fields: [
        { k: 'code', label: 'Mã thanh toán', help: 'Để trống để tự sinh.' },
        ref('contract_id', 'Hợp đồng', 'contracts', { req: true }),
        ref('plan_id', 'Thuộc đợt (kế hoạch)', 'payment_plans', { help: 'Chọn đợt trong kế hoạch để trừ công nợ đúng đợt.' }),
        { k: 'pay_date', label: 'Ngày thanh toán', type: 'date', req: true },
        { k: 'amount', label: 'Số tiền đã thanh toán', type: 'money', num: true, req: true },
        { k: 'method', label: 'Phương thức', type: 'catalog', cat: 'Phương thức thanh toán' },
        { k: 'reference', label: 'Số chứng từ / UNC' },
        { k: 'notes', label: 'Ghi chú', type: 'textarea', span: 3 },
      ],
    },
    invoices: {
      title: 'Hóa đơn', prefix: 'HDN', labelKey: 'invoice_no',
      fields: [
        { k: 'code', label: 'Mã hóa đơn', help: 'Để trống để tự sinh.' },
        ref('contract_id', 'Hợp đồng', 'contracts', { req: true }),
        { k: 'invoice_no', label: 'Số hóa đơn', req: true },
        { k: 'invoice_date', label: 'Ngày hóa đơn', type: 'date', req: true },
        { k: 'amount', label: 'Tiền trước thuế', type: 'money', num: true, req: true },
        { k: 'vat_rate', label: 'Thuế GTGT (%)', type: 'num', num: true, def: 8 },
        { k: 'status', label: 'Trạng thái', type: 'select', opts: ['Chưa thanh toán', 'Đã thanh toán', 'Đã hủy'], def: 'Chưa thanh toán' },
        { k: 'notes', label: 'Ghi chú', type: 'textarea', span: 3 },
      ],
    },
    catalogs: {
      title: 'Danh mục', labelKey: 'value', adminWrite: true,
      fields: [
        { k: 'grp', label: 'Nhóm danh mục', type: 'select', opts: ['Loại hợp đồng', 'Bộ phận', 'Loại tài liệu', 'Phương thức thanh toán', 'Tình trạng hồ sơ'], req: true },
        { k: 'value', label: 'Giá trị', req: true },
        { k: 'sort', label: 'Thứ tự', type: 'num', num: true },
        { k: 'active', label: 'Sử dụng', type: 'select', opts: ['Có', 'Không'], def: 'Có' },
      ],
    },
  };
  const DEFAULT_CATALOGS = {
    'Loại hợp đồng': ['Vật tư', 'Dịch vụ', 'Nhân công', 'Thuê thiết bị', 'Tổng hợp'],
    'Bộ phận': ['Ban Giám đốc', 'Phòng Thương mại', 'Phòng Dự án', 'Phòng Kỹ thuật', 'Phòng Kế toán', 'Phòng HSE'],
    'Loại tài liệu': ['Hợp đồng bản scan', 'Phụ lục', 'Hồ sơ thầu / Báo giá', 'Biên bản nghiệm thu', 'Đề nghị thanh toán', 'Hóa đơn', 'Chứng từ thanh toán', 'Chứng chỉ / MTC / CO-CQ', 'Hồ sơ thanh lý', 'Thư từ', 'Khác'],
    'Phương thức thanh toán': ['Chuyển khoản', 'Tiền mặt', 'L/C', 'Bù trừ công nợ'],
    'Tình trạng hồ sơ': ['Đầy đủ', 'Thiếu bản gốc', 'Thiếu phụ lục', 'Đang bổ sung'],
  };
  const DEFAULT_SETTINGS = { company_name: 'NextGen', expiring_days: 30, payment_warning_days: 7 };
  const out = { RESOURCES, DEFAULT_CATALOGS, DEFAULT_SETTINGS, CONTRACT_STATUSES };
  if (typeof module !== 'undefined' && module.exports) module.exports = out; else root.NG_SCHEMA = out;
})(this);
