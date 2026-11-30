// 7c chot ky hoa hong — BUOC 2: tao DONG hoa hong TUNG DON x TUNG SALE o client.
// NGUYEN NHAN GOC cach lam: luat hoa hong (% ca nhan/team/kenh/vang, nguong, chia sale) nam o client + Settings; viet lai o server de lech so.
// Nen goi CHINH _computeCommissionData_ (js/01) cho TUNG don 1 -> tong theo sale = dung bang bang Bao cao E (test tools/test-comm-lines.js).
// Don khong co maBoDem (cot R) khong chot duoc (khong co khoa chong tra trung) -> tra ve rieng trong `missing`, KHONG vao lines.
function _cmlYmd_(dmy) {
  var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(dmy == null ? '' : dmy).trim());
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dmy == null ? '' : dmy));
  return m ? m[0] : '';
}
function _cmlLinesFromOrders_(orders) {
  var lines = [], missing = [];
  (orders || []).forEach(function (o) {
    var res = _computeCommissionData_([o]), code = String(o.maBoDem || '').trim(), ymd = _cmlYmd_(o.ngayTaoDon || o.ngayTao);
    (res.bySale || []).forEach(function (r) {
      var c = Math.round(Number(r.commission) || 0);
      if (c <= 0) return;
      if (!code || !ymd) { missing.push({ sale: r.name, commission: c, ngay: o.ngayTaoDon || '', khach: o.khachHang || '', posRow: o.posRow || '' }); return; }
      lines.push({ orderId: code, sale: r.name, date: ymd, commission: c, refunded: false });
    });
  });
  return { lines: lines, missing: missing };
}
