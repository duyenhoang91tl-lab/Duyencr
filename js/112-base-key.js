/* 🔗 GÁN API BASE (Base.vn Workflow) — chỉ tài khoản duyenht. File NẠP KHI CẦN (module "basekey", xem docs/crm-kb/15): chỉ tải khi bấm mục "🔗 Kết nối Base (API)" ở menu trái → Cài đặt team.
 * Backend: gas_v13.js baseKeyStatus_/baseKeySave_/baseKeyDelete_/baseKeyTest_/baseJobsProbe_ (POST, cần token + role admin + username duyenht). Khoá KHÔNG bao giờ trả về web — chỉ bản che.
 * B2: giữ khoá + thử kết nối + xem mẫu job (chỉ đọc). B3b: nút "👁 Xem trước đơn" (action baseOrdersPreview, chỉ đọc). B3c-2/3: "🧪 Xem trước ghi" + "✅ Ghi vào DT TỔNG" (action baseOrdersImport, hoặc baseOrdersImportAll khi ô mã luồng để trống; chỉ ghi sau khi đã xem trước đúng luồng + số ngày). Test: tools/test-base-key-ui.js
 * Gỡ = xoá file này + thẻ text/lazy trong index.html + act:basekey + stub ở js/29-sidenav.js. */
function baseKeyEsc_(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
var BASE_KEY_OWNER_WEB_ = 'duyenht';
function baseKeyOwnerOk_() { try { return typeof _authAccount !== 'undefined' && !!_authAccount && String(_authAccount.username || '').trim().toLowerCase() === BASE_KEY_OWNER_WEB_; } catch (e) { return false; } }
function baseKeyTok_() { try { return localStorage.getItem('ome_sess_token') || ''; } catch (e) { return ''; } }
async function baseKeyCall_(gs, action, body, fetchFn) {
  if (!gs) return { ok: false, error: 'Chưa kết nối Google Sheets (chưa có link GAS).' };
  try {
    var r = await fetchFn(gs, { method: 'POST', redirect: 'follow', body: JSON.stringify(Object.assign({ action: action, token: baseKeyTok_() }, body || {})) });
    var d = await r.json();
    if (d && d.code === 'AUTH') return { ok: false, error: 'Phiên đăng nhập hết hạn — đăng nhập lại rồi thử lại.' };
    if (d && d.code === 'FORBIDDEN') return { ok: false, error: (d.error && /duyenht/.test(String(d.error))) ? 'Mục Kết nối Base chỉ dành cho tài khoản duyenht.' : 'Chỉ admin mới được cài API Base.' };
    if (d && /unknown action/i.test(String(d.error || ''))) return { ok: false, error: 'Backend GAS chưa lên bản có mục Base — chờ deploy xong (tab Actions) rồi thử lại.' };
    return d || { ok: false, error: 'Không có phản hồi.' };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}
// Câu mô tả kết quả "Thử kết nối" (thuần, test được).
function baseKeyTestText_(r) {
  if (!r || !r.ok) return { ok: false, text: (r && r.error) || 'Không kết nối được.' };
  var t = '✓ Kết nối được ' + (r.host || 'Base');
  if (typeof r.workflows === 'number') {
    t += ' — ' + r.workflows + ' luồng công việc';
    if (r.names && r.names.length) t += ': ' + r.names.slice(0, 8).map(function (x) { return x.name + ' (mã ' + x.id + ')'; }).join(', ') + (r.workflows > 8 ? '…' : '');
  } else if (r.fields && r.fields.length) t += ' (phản hồi có các trường: ' + r.fields.join(', ') + ')';
  return { ok: true, text: t + '. Bấm Lưu để dùng.' };
}
// Gọn kết quả "Xem mẫu job" thành chữ để sao chép gửi Claude: mỗi lệnh gọi 1 khối (đường dẫn trường + mẫu đã che). Thuần, test được.
function baseKeyProbeText_(r) {
  var out = ['Host: ' + (r.host || '?') + (r.workflowId ? ' · luồng ' + r.workflowId : '')];
  if (r.workflows && r.workflows.length) out.push('Luồng: ' + r.workflows.map(function (x) { return x.name + ' (mã ' + x.id + ')'; }).join(' | '));
  var blocks = []; if (r.shape && r.shape.workflows) blocks.push(['workflows/get', r.shape.workflows]);
  var C = r.calls || {}, names = { stages: 'workflow/stages', jobs: 'workflow/jobs', jobGet: 'job/get', jobCustomTable: 'job/custom.table' };
  Object.keys(names).forEach(function (k) { if (C[k]) blocks.push([names[k], C[k]]); });
  if (r.workflowId) out.push('Số job tìm thấy ở lần gọi workflow/jobs: ' + (r.jobsFound || 0));
  if (r.briefs) {   // B3a: tóm tắt job — chữ → a/A, số → 9 (nhãn + từ khoá mẫu giữ lại) để biết định dạng name/title/content mà không lộ dữ liệu khách
    out.push('', '## TÓM TẮT JOB (đã che: chữ → a/A, số → 9; kiểm tra lại trước khi gửi)');
    var names2 = { all: 'Job mới nhất', done: 'Job đã xong (status=done)', failed: 'Job thất bại (status=failed)' };
    Object.keys(names2).forEach(function (g) {
      var v = r.briefs[g]; if (v === undefined) return;
      if (v && v.error) { out.push('— ' + names2[g] + ': LỖI ' + v.error); return; }
      out.push('— ' + names2[g] + ' (' + (v ? v.length : 0) + ' job):');
      (v || []).forEach(function (b) { out.push(JSON.stringify(b)); });
    });
  }
  blocks.forEach(function (b) {
    var c = b[1]; out.push('', '## ' + b[0] + (c.error ? ' · LỖI ' + c.error : ''));
    if (c.paths) out.push(Object.keys(c.paths).map(function (k) { return k + ': ' + c.paths[k]; }).join('\n') + (c.pathsCut ? '\n… (cắt, tổng ' + c.pathsCut + ' trường)' : ''));
    if (c.sample !== undefined) out.push('MẪU: ' + JSON.stringify(c.sample));
  });
  return out.join('\n');
}
// B3b: gọn kết quả "Xem trước đơn Base" (action baseOrdersPreview, chỉ đọc) thành chữ để đối chiếu trước khi ghi thật. Thuần, test được.
function baseKeyPreviewText_(r) {
  if (!r || !r.ok) return { ok: false, text: (r && r.error) || 'Không xem trước được đơn Base.' };
  var S = r.summary || {}, out = [];
  out.push('Luồng ' + (r.workflowId || '?') + ' · ' + (r.days || '?') + ' ngày gần nhất (từ ' + (r.updatedFrom || '?') + ') · lấy ' + (r.fetched || 0) + ' job' + (r.totalItems ? ' / tổng ' + r.totalItems : ''));
  if (r.fromPos) out.push('⚠ Luồng này là đơn QUẦY lấy từ POS → CRM bỏ qua, không đọc từ Base (tránh tính doanh thu 2 lần).');
  var sm = [];
  if (S.moi) sm.push(S.moi + ' thêm mới'); if (S.daCo) sm.push(S.daCo + ' đã có (cập nhật)'); if (S.boQua) sm.push(S.boQua + ' bỏ qua (lấy từ POS)');
  if (S.thatBai) sm.push(S.thatBai + ' thất bại'); if (S.khongSdt) sm.push(S.khongSdt + ' thiếu SĐT'); if (S.khongTien) sm.push(S.khongTien + ' thiếu tiền');
  out.push('Tổng hợp: ' + (sm.length ? sm.join(' · ') : 'không có job nào'));
  var rows = r.rows || [];
  rows.slice(0, 30).forEach(function (x, i) {
    out.push((i + 1) + '. [' + (x.hanhDong || '?') + '] id ' + (x.id || '?') + (x.maBoDem ? ' (' + x.maBoDem + ')' : '') + ' · ' + (x.ngayTao || '?') + ' · ' + (x.sdt || 'không SĐT') + ' · ' + (x.trangThai || '?') + (x.giaiDoan ? ' / ' + x.giaiDoan : '')
      + ' · kênh ' + (x.kenhBan || '—') + ' · sale ' + (x.saleBan || '—') + (x.phanLoai ? ' · ' + x.phanLoai : '') + (x.coc === '' || x.coc == null ? '' : ' · cọc ' + x.coc) + ' · ' + (x.giaTriDon === '' || x.giaTriDon == null ? 'chưa có tiền' : 'tổng ' + x.giaTriDon) + (x.chenh === '' || x.chenh == null ? '' : ' · chênh ' + x.chenh));
  });
  if (rows.length > 30) out.push('… (còn ' + (rows.length - 30) + ' dòng, chỉ hiện 30)');
  var w = r.warnings || [];
  if (w.length) { out.push('', 'Cảnh báo (' + w.length + '):'); w.slice(0, 12).forEach(function (x) { out.push('- ' + (x.id || '?') + ': ' + x.w); }); if (w.length > 12) out.push('… (còn ' + (w.length - 12) + ' cảnh báo)'); }
  out.push('', 'Chỉ xem trước — CHƯA ghi gì vào sheet.');
  return { ok: true, text: out.join('\n') };
}
// B3c-2: GHI đơn Base → sheet DT TỔNG (action baseOrdersImport, máy chủ mặc định XEM TRƯỚC). Câu mô tả kết quả (thuần, test được). Số liệu lấy NGUYÊN từ máy chủ.
function baseKeyImportText_(r) {
  if (!r || !r.ok) return { ok: false, text: (r && r.error) || 'Không ghi được đơn Base.' };
  var n = function (x) { return Number(x) || 0; }, out = [];
  var allTxt = r.allFlows ? 'TẤT CẢ luồng đơn (' + (r.flows || []).map(function (f) { return f.workflowId; }).join(', ') + ')' : 'luồng ' + (r.workflowId || '?');
  out.push((r.dryRun ? '🧪 XEM TRƯỚC GHI — CHƯA ghi gì vào sheet' : '✅ ĐÃ GHI vào sheet "DT TỔNG "') + ' · ' + allTxt + ' · ' + (r.days || '?') + ' ngày gần nhất (từ ' + (r.updatedFrom || '?') + ')');
  out.push('Đọc từ Base: ' + n(r.fetched) + ' job' + (r.totalItems ? ' / tổng ' + r.totalItems : ''));
  if (r.dryRun) out.push('Kế hoạch: thêm mới ' + n(r.wouldWrite) + ' · cập nhật ' + n(r.wouldUpdateRows) + ' đơn (' + n(r.wouldUpdateCells) + ' ô) · bỏ qua đã có ' + n(r.skippedExisting));
  else out.push('Đã ghi: thêm ' + n(r.written) + ' · cập nhật ' + n(r.updatedRows) + ' đơn (' + n(r.updatedCells) + ' ô)' + (r.batchId ? ' · lần nhập ' + r.batchId + ' (hoàn tác ở Nhật ký nhập)' : ''));
  if (r.allFlows && r.flows && r.flows.length) {
    out.push('Theo từng luồng:');
    r.flows.forEach(function (f) {
      if (f.error) { out.push('  • ' + f.workflowId + ': ⚠ LỖI ' + f.error); return; }
      var x = [f.rows + ' dòng', 'đọc ' + n(f.fetched) + (f.totalItems ? '/' + f.totalItems : '')];
      if (n(f.khongTien)) x.push(f.khongTien + ' thiếu tiền'); if (n(f.khongSdt)) x.push(f.khongSdt + ' thiếu SĐT'); if (n(f.khongKenh)) x.push(f.khongKenh + ' thiếu kênh'); if (n(f.thatBai)) x.push(f.thatBai + ' thất bại'); if (f.truncated) x.push('BỊ CẮT BỚT');
      out.push('  • ' + f.workflowId + ': ' + x.join(' · '));
    });
    if (r.skippedPosFlows && r.skippedPosFlows.length) out.push('  (bỏ qua luồng lấy từ POS: ' + r.skippedPosFlows.join(', ') + ')');
    if (n(r.dupAcrossFlows)) out.push('  (' + r.dupAcrossFlows + ' job trùng id giữa các luồng → chỉ ghi 1 dòng)');
  }
  var w = [];
  if (r.failedFlows && r.failedFlows.length) w.push('Không đọc được luồng ' + r.failedFlows.join(', ') + ' — nút Ghi sẽ KHÔNG ghi gì cho tới khi đọc đủ mọi luồng.');
  if (r.truncated) w.push('Base còn nhiều job hơn số đã đọc (' + n(r.fetched) + '/' + r.totalItems + ') — giảm số ngày rồi ghi từng đợt, đừng coi là đủ.');
  if (n(r.skippedNoId)) w.push(n(r.skippedNoId) + ' job không có id → bỏ qua');
  if (n(r.skippedDupInFile)) w.push(n(r.skippedDupInFile) + ' job trùng id trong lần đọc');
  if (n(r.khongTien)) w.push(n(r.khongTien) + ' job thiếu giá trị đơn');
  if (n(r.khongSdt)) w.push(n(r.khongSdt) + ' job thiếu SĐT');
  if (n(r.khongKenh)) w.push(n(r.khongKenh) + ' job thiếu kênh bán');
  if (n(r.thatBai)) w.push(n(r.thatBai) + ' job thất bại');
  if (r.updateOverLimit) w.push('Còn đơn cần cập nhật vượt giới hạn mỗi lần — bấm Ghi thêm lần nữa');
  if (w.length) { out.push(''); w.forEach(function (x) { out.push('⚠ ' + x); }); }
  if (r.dryRun) out.push('', 'Số liệu hợp lý? Bấm "✅ Ghi vào DT TỔNG" (chỉ mở sau khi xem trước đúng luồng + số ngày này).');
  return { ok: true, text: out.join('\n') };
}
// Một bước luồng ghi (thuần + gọi máy chủ qua fetchFn, test được). state = ov._imp trước đó. CHỐT AN TOÀN: chỉ GHI khi đã XEM TRƯỚC đúng luồng + số ngày; ghi xong phải xem trước lại.
async function baseKeyImportStep_(state, act, inputs, gs, fetchFn, confirmFn, busyFn) {
  var st = state || {}, wr = act === 'impgo';
  var wf = String((inputs && inputs.wf) || '').trim(), d = parseInt(String((inputs && inputs.days) || '3').trim(), 10), days = d >= 1 && d <= 31 ? d : 3;
  if (wf !== '' && !/^\d{1,12}$/.test(wf)) return { state: st, say: { text: 'Mã luồng phải là số (vd 12747), hoặc để TRỐNG để ghi tất cả luồng đơn.', ok: false } };
  if (wr && !(st.dry && st.dry.wf === wf && st.dry.days === days)) return { state: st, say: { text: 'Bấm "Xem trước ghi" đúng luồng và số ngày này trước khi ghi.', ok: false } };
  if (wr && confirmFn && !confirmFn(wf, days)) return { state: st, cancelled: true };
  if (busyFn) busyFn(!wr);
  var body = wf === '' ? { days: days, limit: 500, dryRun: !wr } : { workflowId: wf, days: days, limit: 500, dryRun: !wr };   // mã luồng trống = TẤT CẢ luồng đơn
  var r = await baseKeyCall_(gs, wf === '' ? 'baseOrdersImportAll' : 'baseOrdersImport', body, fetchFn);
  var t = baseKeyImportText_(r);
  if (!t.ok) return { state: st, say: { text: t.text, ok: false } };
  return { state: { dry: wr ? null : { wf: wf, days: days } }, say: { text: t.text, ok: true }, enableGo: !wr };
}
// Kiểm tra 1 đơn theo mã job (đơn quét ra không có giá trị đơn nhưng trên Base có): hiện CRM đọc ra gì + nguồn tiền + so với bản trong danh sách. Hàm thuần.
// 💬 Bình luận (bài đăng) của 1 job — nội dung THẬT, chỉ cho chủ xem (khác khung "Kiểm tra 1 đơn" là bản đã che để gửi đi).
function baseKeyPostsText_(r) {
  if (!r) return 'Không có kết quả.';
  if (!r.ok) return 'LỖI ' + (r.error || 'Không đọc được bình luận.');
  var o = ['💬 Bình luận (bài đăng) của job #' + r.jobId + ' — đọc ' + (r.got || 0) + (r.total !== '' && r.total != null ? ' / tổng theo Base ' + r.total : '') + ' bài · ' + (r.pages || 1) + ' trang' + (r.partial ? ' · ⚠ trang sau bị lỗi: ' + r.error : ''), '(Nội dung THẬT, chưa che — chỉ để xem, đừng gửi ra ngoài.)', ''];
  if (!r.posts || !r.posts.length) o.push('Job này chưa có bình luận.');
  (r.posts || []).forEach(function (p) {
    o.push('[' + (p.at || '?') + '] ' + (p.username || '?') + (p.comments ? ' · 💬 ' + p.comments + ' bình luận con (chưa đọc được)' : '') + (p.likes ? ' · 👍 ' + p.likes : ''));
    o.push(p.text || '(không có chữ)');
    (p.files || []).forEach(function (f) { o.push('📎 ' + f.name + (f.image ? ' (ảnh)' : '') + (f.url ? ' ' + f.url : '')); });
    o.push('');
  });
  return o.join('\n').trim();
}
function baseKeyJobText_(r) {
  if (!r) return 'Không có kết quả.';
  if (!r.ok) return 'LỖI ' + (r.error || 'không rõ');
  var m = r.mapped || {}, ms = r.moneySources || {}, il = r.inList || {}, o = [];
  o.push('Đơn Base #' + r.id + ' · luồng ' + (r.workflowId || '?') + (r.workflowName ? ' (' + r.workflowName + ')' : ''));
  o.push('CRM đọc được từ job/get: giá trị đơn=' + (m.giaTriDon === '' || m.giaTriDon == null ? 'TRỐNG' : m.giaTriDon) + ' · cọc=' + (m.coc === '' || m.coc == null ? 'trống' : m.coc) + ' · chênh=' + (m.chenh === '' || m.chenh == null ? 'trống' : m.chenh)
    + ' · phân loại=' + (m.phanLoai || 'trống') + ' · kênh=' + (m.kenhBan || 'trống') + ' · sale=' + (m.saleBan || 'trống') + ' · trạng thái=' + (m.trangThai || '?') + ' · giai đoạn=' + (m.giaiDoan || '?') + ' · có SĐT=' + (m.coSdt ? 'có' : 'KHÔNG') + ' · mã bộ đếm=' + (m.maBoDem || 'trống'));
  o.push('Nguồn tiền: trường tong_gia_tri_don_hang_ko_ship = ' + (ms.formField ? ms.formField.value + ' (' + ms.formField.type + ')' : 'KHÔNG CÓ') + ' · đọc từ title = ' + (ms.titleMoney === '' || ms.titleMoney == null ? 'KHÔNG ĐỌC ĐƯỢC' : ms.titleMoney) + ' (title dài ' + (ms.titleLen || 0) + ' ký tự)');
  o.push('Các dòng có tiền trong title: ' + ((ms.moneyLines || []).length ? (ms.moneyLines || []).map(function (x) { return '[' + x.label + ' = ' + x.value + ']'; }).join(' ') : 'KHÔNG CÓ DÒNG NÀO'));
  o.push('So với bản trong DANH SÁCH workflow/jobs: ' + (il.error ? 'LỖI ' + il.error : il.found ? 'có trong danh sách · title dài ' + il.titleLen + ' · tiền đọc từ title=' + (il.titleMoney === '' ? 'KHÔNG ĐỌC ĐƯỢC' : il.titleMoney) + ' · có trường form=' + (il.formField ? 'có' : 'không') + ' · giá trị đơn CRM đọc=' + (il.mappedGiaTriDon === '' ? 'TRỐNG' : il.mappedGiaTriDon) : 'không tìm thấy trong 20 job đầu của tìm kiếm theo tên'));
  if (r.warns && r.warns.length) o.push('Cảnh báo: ' + r.warns.join(' | '));
  if (r.titleShape && r.titleShape.length) o.push('Hình dạng title (số → 9, chữ lạ → a/A):', r.titleShape.join('\n'));
  if (r.formFields && r.formFields.length) o.push('Trường form: ' + JSON.stringify(r.formFields));
  var cm = r.comments;   // BÌNH LUẬN (chỉ đo hình dạng, đã che — chữ → a/A, số → 9): để biết dữ liệu bình luận nằm ở đâu trước khi chuyển lên CRM
  if (cm) {
    var shp = function (c) { return c ? (c.error ? 'LỖI ' + c.error : (c.paths ? Object.keys(c.paths).map(function (k) { return k + ': ' + c.paths[k]; }).join('\n') + (c.pathsCut ? '\n… (cắt, tổng ' + c.pathsCut + ' trường)' : '') : '(không có dữ liệu)') + (c.sample !== undefined ? '\nMẪU: ' + JSON.stringify(c.sample) : '')) : '(không có)'; };
    o.push('', '## BÌNH LUẬN (chỉ đo hình dạng, đã che)');
    o.push('— activities trong job/get: ' + (cm.activities ? cm.activities.type + ', ' + cm.activities.count + ' mục\n' + shp(cm.activities.shape) : 'KHÔNG CÓ'));
    o.push('— job/post/load (id = mã job):\n' + shp(cm.postLoad));
    if (cm.postsInfo) o.push('— bài đăng đọc được ở trang đầu: ' + cm.postsInfo.got + (cm.postsInfo.total !== '' && cm.postsInfo.total != null ? ' / tổng theo Base ' + cm.postsInfo.total : ''));
    if (cm.commentLoad) o.push('— job/comment/load (hid = ' + (cm.commentLoad.hid || '?') + (cm.commentLoad.hidFrom === 'baiDangCoBinhLuan' ? ', lấy từ bài đăng có bình luận con' : cm.commentLoad.hidFrom === 'baiDangDauTien' ? ', lấy từ bài đăng đầu tiên' : ', = mã job') + '):\n' + shp(cm.commentLoad.result));
    if (cm.olderPage) o.push('— trang cũ hơn (job/post/load với last_id = ' + cm.olderPage.lastId + '): ' + (cm.olderPage.error ? 'LỖI ' + cm.olderPage.error : cm.olderPage.count + ' bài, trong đó MỚI ' + cm.olderPage.moi + (cm.olderPage.ids && cm.olderPage.ids.length ? ' (id ' + cm.olderPage.ids.join(', ') + ')' : '')));
  }
  return o.join('\n');
}
function baseKeyWfHtml_(list) {
  if (!list || !list.length) return '';
  return '<div style="font-size:12px;margin:6px 0 4px">Bấm chọn luồng muốn xem mẫu:</div><div style="display:flex;gap:6px;flex-wrap:wrap">' + list.map(function (w) { return '<button type="button" class="btn" data-basekey="wf" data-id="' + baseKeyEsc_(w.id) + '">' + baseKeyEsc_(w.name || ('Luồng ' + w.id)) + ' · ' + baseKeyEsc_(w.id) + '</button>'; }).join('') + '</div>';
}
// B4-2: khối "Tự động ghi đơn Base" (bật/tắt trigger + lần chạy gần nhất). Backend: baseAutoStatus / baseAutoTrigger (gas_v13.js, chỉ duyenht).
function baseKeyAutoText_(a) {
  if (!a || !a.ok) return '✗ ' + ((a && a.error) || 'Không đọc được trạng thái tự động.');
  var t = a.tick, n = function (x) { return Number(x) || 0; };
  if (!t) return 'Chưa có lần chạy nào.';
  var when = ''; try { when = new Date(t.t).toLocaleString('vi-VN'); } catch (e) { when = String(t.t || ''); }
  if (t.ok === false) return when + ' — ' + (t.busy ? 'khoá nhập đang bận, lần sau thử lại' : 'LỖI: ' + (t.error || '?')) + (t.failedFlows && t.failedFlows.length ? ' (luồng ' + t.failedFlows.join(', ') + ')' : '');
  if (t.unchanged) return when + ' — Base không có thay đổi, bỏ qua ghi (' + n(t.fetched) + ' đơn đọc, ' + n(t.ms) + 'ms)';
  return when + ' — ghi mới ' + n(t.written) + ', sửa ' + n(t.updatedRows) + ', đã có ' + n(t.skippedExisting) + ' (' + n(t.fetched) + ' đơn đọc, ' + n(t.ms) + 'ms)' + (t.truncated ? ' · ⚠ đạt giới hạn 500/luồng' : '');
}
function baseKeyAutoHtml_(a) {
  if (!a || !a.ok) return '<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border);font-size:12px;color:#b91c1c">' + baseKeyEsc_(baseKeyAutoText_(a)) + '</div>';
  var on = !!a.trigger, st = a.triggerKnown ? (on ? '<span style="color:#047857">● ĐANG BẬT</span>' : '<span style="color:var(--muted)">○ Đang tắt</span>') : '<span style="color:#b45309">? Không đọc được trigger</span>';
  return '<div id="basekey-auto" style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border)"><div style="font-size:12px;font-weight:600;margin-bottom:6px">⏱ Tự động ghi đơn Base (như POS) ' + st + '</div>'
    + '<div style="font-size:11px;color:var(--muted);line-height:1.4;margin-bottom:6px">Mỗi ' + baseKeyEsc_(a.everyMinutes) + ' phút ghi đơn ' + baseKeyEsc_(a.days) + ' ngày gần nhất của luồng ' + baseKeyEsc_((a.flows || []).join(', ')) + ' vào "DT TỔNG ". Base không đổi thì bỏ qua (không tốn hạn mức).</div>'
    + '<div style="display:flex;gap:6px;flex-wrap:wrap">' + (on ? '<button type="button" class="btn" data-basekey="autooff" style="color:#b91c1c">⏹ Tắt tự động</button>' : '<button type="button" class="btn btn-primary" data-basekey="autoon">▶ Bật tự động</button>') + '<button type="button" class="btn" data-basekey="autorefresh">🔄 Làm mới</button></div>'
    + '<div id="basekey-autotick" style="font-size:11px;margin-top:6px;word-break:break-word">Lần chạy gần nhất: ' + baseKeyEsc_(baseKeyAutoText_(a)) + '</div></div>';
}
function baseKeyHtml_(st, auto) {
  var sub = st && st.configured ? '<span style="color:#047857">● Đã cài key: <code>' + baseKeyEsc_(st.masked) + '</code>' + (st.host ? ' · ' + baseKeyEsc_(st.host) : '') + '</span>' : '<span style="color:var(--muted)">○ Chưa cài key</span>';
  var inp = 'width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);font-size:13px';
  return '<div style="font-size:12px;margin-bottom:8px">' + sub + '</div>'
    + '<div style="font-size:12px;color:var(--muted);margin-bottom:10px;line-height:1.5">Dùng <b>access token v2 của app Workflow</b> (Base): vào account.base.vn/tokensv2 → Thêm token ứng dụng → Ứng dụng <b>Workflow</b> → Hiển thị → Sao chép (token v1 cũ đã hết hạn; KHÔNG dán token GitHub). Key chỉ lưu trên máy chủ (Apps Script), không hiện lại sau khi lưu. Ở bước này CRM mới <b>giữ key + thử kết nối + xem mẫu job + xem trước đơn</b>; chưa ghi đơn vào CRM.</div>'
    + '<label style="font-size:12px;font-weight:600">Access token Base (Workflow)</label><input id="basekey-in" type="password" autocomplete="off" spellcheck="false" placeholder="' + (st && st.configured ? 'Để trống = giữ key đang lưu (chỉ Thử)' : 'Dán access token vào đây') + '" style="' + inp + ';margin:4px 0 10px">'
    + '<label style="font-size:12px;font-weight:600">Tên miền Base <span style="font-weight:400;color:var(--muted)">(vd congty.com — tự thêm "workflow." phía trước)</span></label><input id="basekey-host" type="text" autocomplete="off" value="' + baseKeyEsc_((st && st.host) || '') + '" placeholder="vd: congty.com" style="' + inp + ';margin:4px 0 8px">'
    + '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn" data-basekey="test">🔎 Thử kết nối</button><button type="button" class="btn btn-primary" data-basekey="save">💾 Lưu</button>' + (st && st.configured ? '<button type="button" class="btn" data-basekey="del" style="color:#b91c1c">🗑 Xoá key</button>' : '') + '</div>'
    + '<div id="basekey-wfs"></div>'
    + (st && st.configured ? '<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border)"><div style="font-size:12px;font-weight:600;margin-bottom:6px">🧪 Xem mẫu job Base (chỉ đọc)</div>'
      + '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><input id="basekey-wf" type="text" inputmode="numeric" autocomplete="off" placeholder="Mã luồng (để trống = liệt kê luồng)" style="' + inp + ';flex:1;min-width:180px"><button type="button" class="btn" data-basekey="probe" title="Chỉ đọc: lấy vài job của luồng để xem cấu trúc dữ liệu (tên/SĐT khách đã che)">🧪 Xem mẫu</button></div>'
      + '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px"><input id="basekey-job" type="text" inputmode="numeric" autocomplete="off" placeholder="Mã job để kiểm tra 1 đơn (vd 3711502)" style="' + inp + ';flex:1;min-width:180px"><button type="button" class="btn" data-basekey="jobchk" title="Chỉ đọc: xem CRM đọc đơn này ra sao (giá trị đơn lấy từ đâu), không lộ tên/SĐT khách">🔎 Kiểm tra 1 đơn</button><button type=\"button\" class=\"btn\" data-basekey=\"jobposts\" title=\"Chỉ đọc: hiện bình luận (bài đăng) của job này trên Base — nội dung thật, chưa che\">💬 Xem bình luận</button></div>'
      + '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px"><label for="basekey-days" style="font-size:12px">Số ngày gần nhất</label><input id="basekey-days" type="text" inputmode="numeric" autocomplete="off" value="3" style="' + inp + ';width:64px"><button type="button" class="btn" data-basekey="preview" title="Chỉ đọc: đổi job của luồng thành dòng đơn để đối chiếu, CHƯA ghi vào sheet">👁 Xem trước đơn</button></div>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn" data-basekey="impdry" title="Chỉ đọc từ Base và so với sheet, KHÔNG ghi gì">🧪 Xem trước ghi (không ghi)</button><button type="button" class="btn btn-primary" data-basekey="impgo" disabled title="Mở sau khi Xem trước ghi đúng luồng + số ngày này">✅ Ghi vào DT TỔNG</button></div>'
      + '<div style="font-size:11px;color:var(--muted);margin-top:6px;line-height:1.4">Ghi dùng đúng đường nhập file Base: khử trùng theo id, không ghi ô trống đè ô cũ, hoàn tác được ở Nhật ký nhập. <b>Ô mã luồng để TRỐNG = ghi TẤT CẢ luồng đơn</b> (12747, 10641, 11963; đổi ở Settings baseImportFlows). Có mã luồng = chỉ luồng đó. Luồng lấy từ POS (15444) luôn bị loại. Nên 👁 Xem trước đơn và đối chiếu giá/SĐT trước.</div>'
      + '<div style="font-size:11px;color:var(--muted);margin-top:6px;line-height:1.4">Chưa biết mã luồng thì để trống rồi bấm Xem mẫu: hiện danh sách luồng để bấm chọn (luồng "ĐƠN CÁC KÊNH"). Kết quả sao chép gửi Claude để viết bộ đọc đơn.</div></div>' : '')
    + (st && st.configured && auto !== undefined ? baseKeyAutoHtml_(auto) : '')
    + '<div id="basekey-msg" style="font-size:12px;margin-top:10px;white-space:pre-wrap;word-break:break-word"></div>'
    + '<pre id="basekey-out" style="display:none;font-size:11px;max-height:240px;overflow:auto;background:var(--bg,#f6f6f6);padding:8px;border-radius:8px;white-space:pre-wrap;word-break:break-all;user-select:all"></pre>';
}
async function baseKeyOpen_() {
  var old = document.getElementById('basekey-ov'); if (old) old.remove();
  var isAdmin = typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'admin';
  if (!isAdmin) { if (typeof toast === 'function') toast('Chỉ admin mới được cài API Base.'); return; }
  // CHỈ tài khoản duyenht. Chốt thật ở máy chủ (_baseKeyAdmin_); đây là lớp thứ hai để hộp thoại không mở nhầm.
  if (!baseKeyOwnerOk_()) { if (typeof toast === 'function') toast('Mục Kết nối Base chỉ dành cho tài khoản duyenht.'); return; }
  var ov = document.createElement('div'); ov.id = 'basekey-ov';
  ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:12px';
  ov.innerHTML = '<div style="background:var(--surface);color:var(--text);border-radius:12px;max-width:460px;width:100%;max-height:calc(var(--vh,1vh)*88);overflow:auto;padding:14px 16px;box-shadow:0 10px 40px rgba(0,0,0,.3)"><div style="display:flex;align-items:center;margin-bottom:8px"><b style="font-size:15px">🔗 Kết nối Base (API)</b><span style="flex:1"></span><button type="button" data-basekey="close" style="border:0;background:none;font-size:22px;cursor:pointer;color:var(--muted)" aria-label="Đóng">×</button></div><div id="basekey-body">Đang tải…</div></div>';
  document.body.appendChild(ov);
  var gs = typeof gsUrl !== 'undefined' ? gsUrl : '', body = ov.querySelector('#basekey-body');
  async function load() {
    var r = await baseKeyCall_(gs, 'baseKeyStatus', {}, fetch);
    var au = (r && r.ok && r.configured) ? await baseKeyCall_(gs, 'baseAutoStatus', {}, fetch) : undefined;
    body.innerHTML = (r && r.ok) ? baseKeyHtml_(r, au) : '<div style="color:#b91c1c">' + baseKeyEsc_((r && r.error) || 'Không tải được trạng thái.') + '</div>';
  }
  async function probe(b, wf) {
    var say = function (t, ok) { var m = ov.querySelector('#basekey-msg'); if (m) { m.style.color = ok ? '#047857' : '#b91c1c'; m.textContent = t; } };
    b.disabled = true; say('Đang lấy mẫu job từ Base…', true);
    var pr = await baseKeyCall_(gs, 'baseJobsProbe', wf ? { workflowId: wf } : {}, fetch); b.disabled = false;
    var out = ov.querySelector('#basekey-out'), box = ov.querySelector('#basekey-wfs');
    if (pr && pr.ok) {
      if (pr.need === 'workflowId') { say('✓ Kết nối được. Chọn luồng ở dưới (hoặc nhập mã luồng) rồi bấm Xem mẫu.', true); if (box) box.innerHTML = baseKeyWfHtml_(pr.workflows); }
      else say('✓ Đã lấy mẫu (tên/SĐT khách đã che). Bấm vào khung rồi Ctrl+C để sao chép gửi Claude.', true);
      out.style.display = ''; out.textContent = baseKeyProbeText_(pr);
    } else say((pr && pr.error) || 'Không lấy được mẫu job.', false);
  }
  ov.addEventListener('click', async function (e) {
    if (e.target === ov) { ov.remove(); return; }
    var b = e.target.closest && e.target.closest('[data-basekey]'); if (!b) return;
    var act = b.getAttribute('data-basekey');
    var say = function (t, ok) { var m = ov.querySelector('#basekey-msg'); if (m) { m.style.color = ok ? '#047857' : '#b91c1c'; m.textContent = t; } };
    if (act === 'close') { ov.remove(); return; }
    if (act === 'wf') { var wi = ov.querySelector('#basekey-wf'); if (wi) wi.value = b.getAttribute('data-id'); await probe(b, b.getAttribute('data-id')); return; }
    if (act === 'autoon' || act === 'autooff' || act === 'autorefresh') {
      b.disabled = true; say(act === 'autorefresh' ? 'Đang làm mới…' : 'Đang ' + (act === 'autoon' ? 'bật' : 'tắt') + ' tự động…', true);
      var ar = act === 'autorefresh' ? { ok: true } : await baseKeyCall_(gs, 'baseAutoTrigger', { on: act === 'autoon' }, fetch);
      if (!ar || !ar.ok) { b.disabled = false; say((ar && ar.error) || 'Không thực hiện được.', false); return; }
      await load(); say(act === 'autoon' ? '✓ Đã bật: ghi đơn Base tự động.' : act === 'autooff' ? '✓ Đã tắt tự động.' : '✓ Đã làm mới.', true); return;
    }
    if (act === 'jobchk') {
      var jid = String((ov.querySelector('#basekey-job') || {}).value || '').trim();
      if (!/^\d{1,15}$/.test(jid)) { say('Nhập mã job (chỉ số), vd 3711502.', false); return; }
      b.disabled = true; say('Đang đọc đơn ' + jid + ' từ Base…', true);
      var jr = await baseKeyCall_(gs, 'baseJobsProbe', { jobId: jid }, fetch); b.disabled = false;
      var jout = ov.querySelector('#basekey-out'); if (jout) { jout.style.display = ''; jout.textContent = baseKeyJobText_(jr); }
      say(jr && jr.ok ? '✓ Đã đọc đơn. Copy khung bên dưới gửi Claude.' : ('✗ ' + ((jr && jr.error) || 'Không đọc được đơn.')), !!(jr && jr.ok)); return;
    }
    if (act === 'jobposts') {
      var pid = String((ov.querySelector('#basekey-job') || {}).value || '').trim();
      if (!/^\d{1,15}$/.test(pid)) { say('Nhập mã job (chỉ số), vd 3711502.', false); return; }
      b.disabled = true; say('Đang đọc bình luận của job ' + pid + '…', true);
      var pr = await baseKeyCall_(gs, 'baseJobPosts', { jobId: pid }, fetch); b.disabled = false;
      var pout = ov.querySelector('#basekey-out'); if (pout) { pout.style.display = ''; pout.textContent = baseKeyPostsText_(pr); }
      say(pr && pr.ok ? '✓ Đã đọc ' + (pr.got || 0) + ' bình luận (nội dung thật).' : ('✗ ' + ((pr && pr.error) || 'Không đọc được bình luận.')), !!(pr && pr.ok)); return;
    }
    if (act === 'probe') { await probe(b, String((ov.querySelector('#basekey-wf') || {}).value || '').trim()); return; }
    if (act === 'impdry' || act === 'impgo') {
      var ires = await baseKeyImportStep_(ov._imp, act, { wf: (ov.querySelector('#basekey-wf') || {}).value, days: (ov.querySelector('#basekey-days') || {}).value }, gs, fetch,
        function (wf2, d2) { return confirm('Ghi đơn Base ' + (wf2 === '' ? 'của TẤT CẢ luồng đơn' : 'luồng ' + wf2) + ' (' + d2 + ' ngày gần nhất) vào sheet "DT TỔNG "?\n(Hoàn tác được ở Nhật ký nhập; đơn đã có được cập nhật ô thay đổi.)'); },
        function (dry) { b.disabled = true; say(dry ? 'Đang đọc job từ Base (xem trước, chưa ghi)…' : 'Đang ghi đơn vào sheet…', true); });
      b.disabled = false; ov._imp = ires.state;
      if (ires.cancelled) { say('', true); return; }
      say(ires.say.ok ? '✓ Xong. Xem chi tiết ở khung bên dưới.' : ires.say.text, ires.say.ok);
      if (ires.say.ok) { var io = ov.querySelector('#basekey-out'); io.style.display = ''; io.textContent = ires.say.text; }
      var goB = ov.querySelector('[data-basekey="impgo"]'); if (goB && ires.enableGo !== undefined) goB.disabled = !ires.enableGo;   // bị chặn/lỗi → giữ nguyên nút (lần xem trước cũ vẫn còn hiệu lực)
      return;
    }
    if (act === 'preview') {
      var pwf = String((ov.querySelector('#basekey-wf') || {}).value || '').trim(), pd = parseInt(String((ov.querySelector('#basekey-days') || {}).value || '3').trim(), 10);
      if (!/^\d{1,12}$/.test(pwf)) { say('Nhập mã luồng (vd 12747) rồi bấm Xem trước đơn.', false); return; }
      b.disabled = true; say('Đang đọc job từ Base…', true);
      var pv = await baseKeyCall_(gs, 'baseOrdersPreview', { workflowId: pwf, days: pd >= 1 && pd <= 31 ? pd : 3, limit: 30 }, fetch); b.disabled = false;
      var pt = baseKeyPreviewText_(pv), po = ov.querySelector('#basekey-out');
      if (pt.ok) { say('✓ Xem trước xong (SĐT đã che, chưa ghi gì). Bấm vào khung rồi Ctrl+C để sao chép.', true); po.style.display = ''; po.textContent = pt.text; } else say(pt.text, false);
      return;
    }
    var key = (ov.querySelector('#basekey-in').value || '').trim(), host = (ov.querySelector('#basekey-host').value || '').trim();
    if (act === 'save' && !key) { say('Dán access token trước khi bấm Lưu.', false); return; }
    if (act === 'save' && !host) { say('Nhập tên miền Base trước khi bấm Lưu.', false); return; }
    if (act === 'del' && !confirm('Xoá API Base? CRM sẽ quay về nhập đơn Base bằng tay.')) return;
    b.disabled = true; say('Đang xử lý…', true);
    var r = await baseKeyCall_(gs, act === 'test' ? 'baseKeyTest' : act === 'save' ? 'baseKeySave' : 'baseKeyDelete', { key: key, domain: host }, fetch);
    b.disabled = false;
    if (act === 'test') { var t = baseKeyTestText_(r); say(t.text, t.ok); return; }
    if (r && r.ok) { await load(); say(act === 'save' ? '✓ Đã lưu. Bấm "Thử kết nối" để kiểm tra lại.' : '✓ Đã xoá key.', true); }
    else say((r && r.error) || 'Không thực hiện được.', false);
  });
  load();
}
if (typeof module !== 'undefined') module.exports = { baseKeyImportText_, baseKeyImportStep_, baseKeyOwnerOk_, baseKeyEsc_, baseKeyCall_, baseKeyTestText_, baseKeyProbeText_, baseKeyPreviewText_, baseKeyJobText_, baseKeyPostsText_, baseKeyWfHtml_, baseKeyHtml_, baseKeyAutoText_, baseKeyAutoHtml_ };
