// ═══════════════════════════════════════════════════════════════
//  THUONG PHAT DOI SALE ONLINE + VAN PHONG (Phong kinh doanh) — Duyen yeu cau 2026-10-29. HIEN THI TRONG BAO CAO B, TACH RIENG cac chuong trinh thuong cua cong ty.
//  THUONG (tu dong, tinh tren DON GOC BASE — DT TONG theo NGAY TAO, KHONG tinh tren Pos vi Pos co the lech ngay):
//    (1) Sale nhieu don nhat TRONG NGAY, toi thieu 6 don VA doanh thu ngay >= 50tr (admin cai tren web, Settings teamBonusCfg), khong tinh don doi tra / bao hanh / thay day: 50k. (2) Top ty le chot TUAN (Thu 2 - Chu nhat): 50k.
//    (3) Top ty le chot THANG: 100k. (2)+(3) chi xet sale co so tuong tac trong ky >= tuong tac trung binh cua team. Ty le chot dung CUNG ham voi Bao cao A/B
//    (_srCloseRateSectionsFromBase_: don Base / tuong tac Pancake) nen ra cung so.
//  PHAT (nhap tay, vi du lieu nhan tin/bao cao khong co trong he thong): 9 loai (1-5 + PCMT/Ptucam/Pxltc/Psaiqt) — luu o sheet 'ThuongPhatDoiSale'. Chi admin ghi/xoa.
//  Doi sale = ten xep nhom Online/Van phong trong saleChannels. Ngay/tuan/thang theo gio Viet Nam. Tuan tinh vao THANG chua ngay Chu nhat cua tuan do.
//  So tien va quy tac luu o Settings 'teamBonusCfg' (JSON, thieu khoa thi lay mac dinh ben duoi).
// ═══════════════════════════════════════════════════════════════
var TEAM_BONUS_SECTION_ = 1;
var SH_TEAM_PENALTY_ = 'ThuongPhatDoiSale';
var TEAM_PENALTY_HEADERS_ = ['id', 'date', 'sale', 'type', 'amount', 'note', 'by', 'at'];
var TEAMBONUS_GET_ACTIONS_ = { teamBonusReport: 1, teamPenaltySuggest: 1 };
var TEAMBONUS_POST_ACTIONS_ = { teamPenaltySave: 1, teamPenaltyDelete: 1, teamPenaltyIgnore: 1 };
// ═══ PHỤ LỤC 02/QC-HTT — CHƯƠNG TRÌNH MINI GAME THÁNG 11/2026 (file Duyên gửi 27/11/2026), mục C + D (thưởng theo DOANH SỐ cá nhân; mục A sản phẩm, B bill = bước sau):
//  C. Doanh số NGÀY: >=60tr → 50k/ngày, >=100tr → 100k/ngày (KHÔNG cộng dồn, lấy mốc cao nhất đạt trong ngày).
//  D1. Target DOANH SỐ THÁNG cá nhân: 500tr→500k, 600tr→700k, 800tr→1tr, 1tỷ→1,5tr, 1,2tỷ→2tr, 1,5tỷ→2,5tr, 1,8tỷ→3tr, 2tỷ→3,5tr, 2,5tỷ→4,5tr, 3tỷ+→5tr (mốc cao nhất đạt).
//  D2. Top 1 doanh thu: 0,1% doanh thu tháng (đã loại đơn thất bại/hoàn/hủy/trùng), điều kiện Sale >= 1 tỷ. ⚠ "tổng doanh thu tháng" mơ hồ → cfg topRevenue.base: 'self' (0,1% doanh thu CỦA Sale đó, mặc định) hoặc 'team' (0,1% tổng doanh thu cả đội) — Duyên chốt lại.
//  D3. Top 1 tỷ lệ chốt tháng 1.000.000đ (monthlyReward, cơ chế sẵn có: tương tác >= TB team).
//  D4. Sale ONLINE không lương cứng: doanh số tháng >= 700tr → +1.000.000đ phụ cấp.
//  Doanh số tính theo NGƯỜI TẠO ĐƠN trên đơn Base (cùng nguồn với thưởng ngày hiện có: _dtOrderRevenue_, đã loại đơn đổi trả/bảo hành/thay dây/trạng thái loại).
// ⚠ 27/11: mục A (SP trọng điểm), B (bill combo/vòng mix) và C (DS ngày 60tr/100tr) ĐÃ CÓ SẴN ở Báo cáo G (BONUS_PROGRAMS, seed js/13, đúng số Phụ lục 02) →
// thưởng DS ngày ở đây (dayTargetsEnabled) MẶC ĐỊNH TẮT để không trả 2 lần. Mục D (mốc tháng, Top 1 DT, phụ cấp Online) CHỈ có ở đây.
var TEAM_BONUS_DEFAULT_ = {
  dayTargetsEnabled: false,
  programFrom: '',   // Thời gian áp dụng Mini game (Phụ lục 02 để trống "…/…/2026"): admin nhập YYYY-MM-DD; trống = không giới hạn đầu/cuối. Chỉ DS trong khoảng này mới tính cho mục C/D.
  programTo: '',
  dailyTiers: [ { min: 60000000, reward: 50000 }, { min: 100000000, reward: 100000 } ],
  monthTiers: [ { min: 500000000, reward: 500000 }, { min: 600000000, reward: 700000 }, { min: 800000000, reward: 1000000 }, { min: 1000000000, reward: 1500000 }, { min: 1200000000, reward: 2000000 },
                { min: 1500000000, reward: 2500000 }, { min: 1800000000, reward: 3000000 }, { min: 2000000000, reward: 3500000 }, { min: 2500000000, reward: 4500000 }, { min: 3000000000, reward: 5000000 } ],
  topRevenue: { minRevenue: 1000000000, pct: 0.1, base: 'self' },
  onlineAllowance: { minRevenue: 700000000, amount: 1000000 },
  dailyMinOrders: 6, dailyMinRevenue: 50000000, dailyReward: 50000, weeklyReward: 50000, monthlyReward: 1000000,
  excludeRe: 'doi tra|doi hang|bao hanh|thay day',   // so khop KHONG DAU voi Phan loai / Kenh ban / Giai doan cua don Base (don bhZero = BH khong doanh thu luon bi loai)
  penalties: [
    { type: 1, label: 'Tin trôi quá 30 phút không phản hồi (không phải tin nhảy từ Sale khác)', amount: 50000 },
    { type: 2, label: 'Không gửi báo cáo đúng khung giờ (sáng trước 9h30, chiều 13h30, kết thúc ca, tối 20h nếu bật tin)', amount: 50000 },
    { type: 3, label: 'Đã đọc nhưng không phản hồi', amount: 50000 },
    { type: 4, label: 'Đơn gộp Sale bán chung trong 72 giờ: Sale lên đơn không chia doanh thu cho các Sale cùng tham gia', amount: 200000 },
    { type: 5, label: 'Nhắn tin khai thác mong cầu trong 15 phút nhưng không gửi kèm từ 04 hình ảnh hoặc ghi âm', amount: 50000 },
    { type: 6, label: 'PCMT: Sale check nhầm nội dung cmt thể hiện trên page / trả lời tin nhắn cmt: báo giá', amount: 200000 },
    { type: 7, label: 'Ptucam: Sử dụng từ cấm', amount: 1000000 },
    { type: 8, label: 'Pxltc: Không xử lý từ chối của khách hàng', amount: 50000 },
    { type: 9, label: 'Psaiqt: Tư vấn hời hợt, không khai thác mong cầu, nhắn tin hàng loạt không cá nhân hoá khách hàng', amount: 50000 }
  ]
};
function teamBonusCfg_() {
  var cfg = JSON.parse(JSON.stringify(TEAM_BONUS_DEFAULT_)), raw = null;
  try { raw = _csJsonSetting_('teamBonusCfg', null); } catch (e) {}
  if (raw && typeof raw === 'object') {
    ['dailyMinOrders', 'dailyMinRevenue', 'dailyReward', 'weeklyReward', 'monthlyReward'].forEach(function (k) { var n = Number(raw[k]); if (isFinite(n) && n >= 0) cfg[k] = n; });
    if (typeof raw.excludeRe === 'string' && raw.excludeRe.trim()) cfg.excludeRe = raw.excludeRe.trim();
    ['dailyTiers', 'monthTiers'].forEach(function (k) {   // mốc tiền: mảng {min,reward}, bỏ dòng sai, xếp tăng dần theo min
      if (!Array.isArray(raw[k])) return;
      var a = raw[k].map(function (x) { return { min: Number(x && x.min), reward: Number(x && x.reward) }; }).filter(function (x) { return isFinite(x.min) && x.min > 0 && isFinite(x.reward) && x.reward >= 0; }).sort(function (a1, b1) { return a1.min - b1.min; });
      if (a.length) cfg[k] = a;
    });
    if (typeof raw.dayTargetsEnabled === 'boolean') cfg.dayTargetsEnabled = raw.dayTargetsEnabled;
    ['programFrom', 'programTo'].forEach(function (k) { if (typeof raw[k] === 'string' && (raw[k] === '' || /^\d{4}-\d{2}-\d{2}$/.test(raw[k].trim()))) cfg[k] = raw[k].trim(); });
    if (raw.topRevenue && typeof raw.topRevenue === 'object') {
      var tr = raw.topRevenue, nm = Number(tr.minRevenue), np = Number(tr.pct);
      if (isFinite(nm) && nm >= 0) cfg.topRevenue.minRevenue = nm; if (isFinite(np) && np >= 0) cfg.topRevenue.pct = np;
      if (tr.base === 'self' || tr.base === 'team') cfg.topRevenue.base = tr.base;
    }
    if (raw.onlineAllowance && typeof raw.onlineAllowance === 'object') {
      var oa = raw.onlineAllowance, om = Number(oa.minRevenue), oam = Number(oa.amount);
      if (isFinite(om) && om >= 0) cfg.onlineAllowance.minRevenue = om; if (isFinite(oam) && oam >= 0) cfg.onlineAllowance.amount = oam;
    }
    if (Array.isArray(raw.penalties)) raw.penalties.forEach(function (pn) {
      var t = Number(pn && pn.type), n = Number(pn && pn.amount);
      cfg.penalties.forEach(function (d) { if (d.type === t) { if (isFinite(n) && n >= 0) d.amount = n; if (pn.label) d.label = String(pn.label).slice(0, 200); } });
    });
  }
  return cfg;
}
function _tbPad_(n) { return (n < 10 ? '0' : '') + n; }
function _tbYmdAdd_(ymd, n) { var q = ymd.split('-'), d = new Date(Date.UTC(+q[0], +q[1] - 1, +q[2] + n)); return d.getUTCFullYear() + '-' + _tbPad_(d.getUTCMonth() + 1) + '-' + _tbPad_(d.getUTCDate()); }
function _tbDow_(ymd) { var q = ymd.split('-'); return (new Date(Date.UTC(+q[0], +q[1] - 1, +q[2])).getUTCDay() + 6) % 7; }   // Thu 2 = 0 ... Chu nhat = 6
function _tbMonthEnd_(ym) { var q = ym.split('-'); return ym + '-' + _tbPad_(new Date(Date.UTC(+q[0], +q[1], 0)).getUTCDate()); }
function _tbFmtDm_(ymd) { var q = ymd.split('-'); return q[2] + '/' + q[1]; }
// Doi sale: [{name, group, aliases}] (online/offline trong saleChannels, moi nguoi 1 dong) + memberOf[tenChuanHoa] = ten dai dien.
function _tbTeam_() {
  var chan = _csJsonSetting_('saleChannels', {}), id = _salePersonIdentity_(), team = [], seen = {}, memberOf = {}, aliasSrc = null;
  try { aliasSrc = _expandAliasSources_(); } catch (eSrc) {}   // nap 3 nguon alias 1 LAN cho ca doi (truoc day moi thanh vien nap lai)
  if (!chan || typeof chan !== 'object') chan = {};
  Object.keys(chan).forEach(function (n) {
    var g = String(chan[n] || '');
    if (g !== 'online' && g !== 'offline') return;
    var k = id.key(n); if (!k || seen[k]) return; seen[k] = 1;
    var al = id.members(n); try { al = al.concat(_expandSaleFilterWithPancakeAliases_([n], aliasSrc)); } catch (e) {}
    var m = { name: String(n).trim(), group: g, aliases: al };
    team.push(m);
    al.concat([n]).forEach(function (a) { var ak = _normTxt_(a); if (ak && !memberOf[ak]) memberOf[ak] = m.name; });
  });
  team.sort(function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
  return { list: team, memberOf: memberOf };
}
// Don Base duoc tinh vao "so don thuong ngay"? Bo: huy/hoan, BH khong doanh thu, doi tra / bao hanh / thay day.
function _tbOrderCounts_(r, re) {
  if (r.bhZero || _isExcludedOrderStatus_(r.trangThai)) return false;
  if (_dtIsExchangeOrder_(r.phanLoai)) return false;
  var blob = _stripVN_([r.phanLoai, r.kenhBan, r.giaiDoan].join(' ')).toLowerCase();
  if (re.test(blob)) return false;
  return true;
}
// Dem don theo ngay + theo sale doi. DUYEN CHOT 2026-10-31: SO DON THUONG chi tinh theo NGUOI TAO DON (cot B "Nguoi tao" cua DT TONG, field nguoiTao) — moi don +1 cho dung 1 nguoi tao,
// KHONG chia theo cot "Sale ban" nua (truoc day don nhieu sale thi moi sale +1). DOANH THU o cac bao cao van chia nhu cu (khong dung toi o day). Nguoi tao ngoai doi/khong co -> khong tinh.
// Tra { 'yyyy-MM-dd': { counts:{ten:n}, total:n, excluded:n } }
function _tbDailyCounts_(dtRows, from, to, memberOf, cfg) {
  var re; try { re = new RegExp(cfg.excludeRe, 'i'); } catch (e) { re = new RegExp(TEAM_BONUS_DEFAULT_.excludeRe, 'i'); }
  var out = {};
  for (var i = 0; i < dtRows.length; i++) {
    var r = dtRows[i], dt = parseVNDate_(r.ngayTao); if (!dt) continue;
    var ymd = _vnYmd_(dt); if (ymd < from || ymd > to) continue;
    var day = out[ymd] || (out[ymd] = { counts: {}, rev: {}, total: 0, excluded: 0 });
    if (!_tbOrderCounts_(r, re)) { day.excluded++; continue; }
    var creator = r.nguoiTao ? String(r.nguoiTao).trim() : '', m = creator ? memberOf[_normTxt_(creator)] : '';
    if (!m) continue;   // nguoi tao khong thuoc doi Online/Van phong (hoac trong) -> khong tinh
    day.counts[m] = (day.counts[m] || 0) + 1; day.total++;
    day.rev[m] = (day.rev[m] || 0) + (Number(_dtOrderRevenue_(r)) || 0);   // DOANH THU ngay cua nguoi tao (cung ham voi Bao cao A theo nguoi tao) — dieu kien thuong ngay >= dailyMinRevenue (Duyen 2026-11-13)
  }
  return out;
}
// Chon top ty le chot trong 1 ky tu dong "saleCloseRate" (held = tuong tac, closed = don Base, closeRate %).
function _tbPickClose_(rows, memberOf, active) {
  var mem = {};
  (rows || []).forEach(function (r) {
    var m = memberOf[_normTxt_(r.name)]; if (!m) return;
    var o = mem[m] || (mem[m] = { name: m, held: 0, closed: 0 });
    o.held += Number(r.held) || 0; o.closed += Number(r.closed) || 0;
  });
  // DUYEN CHOT 2026-11-13: "tuong tac TB team" chi tinh tren sale Online/Offline CON LAM VIEC, co tuong tac trong THANG (active = ten cac sale do; null = ky nay chinh la thang -> sale co tuong tac > 0).
  // Tuan: mau so = so sale active (ke ca nguoi tuan do 0 tuong tac), tu so = tong tuong tac cua ho trong tuan. Sale ngoai tap active khong xet thuong.
  var inSet = null; if (active) { inSet = {}; active.forEach(function (n) { inSet[n] = 1; }); }
  var list = Object.keys(mem).map(function (k) { return mem[k]; }).filter(function (x) { return inSet ? inSet[x.name] === 1 : x.held > 0; });
  var sumHeld = 0; list.forEach(function (x) { sumHeld += x.held; });
  var denom = inSet ? Object.keys(inSet).length : list.length;
  var avg = denom ? sumHeld / denom : 0;
  list = list.filter(function (x) { return x.held > 0; });
  list.forEach(function (x) { x.closeRate = Math.round(x.closed / x.held * 1000) / 10; x.eligible = x.held >= avg; });
  list.sort(function (a, b) { return b.closeRate - a.closeRate || b.closed - a.closed || (a.name < b.name ? -1 : 1); });
  var el = list.filter(function (x) { return x.eligible && x.closed > 0; }), winners = [];
  if (el.length) winners = el.filter(function (x) { return x.closeRate === el[0].closeRate && x.closed === el[0].closed; });   // dong hang (cung ty le + cung so don) cung nhan
  return { avgHeld: Math.round(avg * 10) / 10, rows: list, winners: winners };
}
function _tbCloseFor_(dtRows, from, to, memberOf, active, perf) {
  try {
    var sec = _srCloseRateSectionsFromBase_({ dateFrom: from, dateTo: to }, dtRows, 'nguoitao', perf);   // ep dem don Base theo NGUOI TAO (Duyen 2026-10-31), bat ke Settings closeRateBy cua bao cao A/B
    var pick = _tbPickClose_(sec && sec.saleCloseRate, memberOf, active);
    pick.noData = !(sec && sec.saleCloseRate && sec.saleCloseRate.length);
    return pick;
  } catch (e) { Logger.log('_tbCloseFor_ ' + from + '..' + to + ': ' + e); return { avgHeld: 0, rows: [], winners: [], noData: true, error: String(e && e.message || e) }; }
}
// Mốc cao nhất đạt được (tiers sắp tăng dần theo min); null nếu chưa đạt mốc nào.
function _tbTierFor_(tiers, v) { var hit = null; (tiers || []).forEach(function (t) { if (v >= t.min) hit = t; }); return hit; }
// Phan THUONG (cache 10 phut; thang da qua cache lau hon). Nhat ky phat doc truc tiep, khong qua cache.
function _tbComputeRewards_(month, cfg) {
  _identityMemoOn_ = true; _identityMemo_ = null;   // bo nho danh tinh CHI trong luc tinh thuong doi (khong ghi cau hinh o giua); tat o finally ke ca khi loi
  try {
  var today = _vnYmd_(new Date()), from = month + '-01', mEnd = _tbMonthEnd_(month), to = mEnd < today ? mEnd : today;
  var _pf = { t0: Date.now() };   // perf: moc TICH LUY ms (xem xemThoiGianTeamBonus)
  var team = _tbTeam_(); _pf.doiSale = Date.now() - _pf.t0;
  var dtRows = readDTTong_(true); _pf.docBase = Date.now() - _pf.t0; _pf.soDongBase = dtRows.length;
  var out = { daily: [], weekly: [], monthly: null, team: team.list.map(function (m) { return { name: m.name, group: m.group }; }) };
  var dc = _tbDailyCounts_(dtRows, from, to, team.memberOf, cfg); _pf.demDonNgay = Date.now() - _pf.t0;
  for (var d = from; d <= to; d = _tbYmdAdd_(d, 1)) {
    var day = dc[d] || { counts: {}, rev: {}, total: 0, excluded: 0 };
    var arr = Object.keys(day.counts).map(function (k) { return { name: k, orders: day.counts[k], revenue: Math.round(day.rev[k] || 0) }; }).sort(function (a, b) { return b.orders - a.orders || (a.name < b.name ? -1 : 1); });
    // DUYEN CHOT 2026-11-13: thuong ngay can DU CA 2 dieu kien — >= dailyMinOrders don VA doanh thu ngay >= dailyMinRevenue (50tr). Nguoi dat ca 2 moi xet "nhieu don nhat"; dong hang cung nhan.
    var elig = arr.filter(function (x) { return x.orders >= cfg.dailyMinOrders && x.revenue >= (cfg.dailyMinRevenue || 0); });
    var top = arr.length ? arr[0].orders : 0, topE = elig.length ? elig[0].orders : 0, ok = elig.length > 0;
    out.daily.push({ date: d, partial: d === today, top: top, qualified: ok, winners: ok ? elig.filter(function (x) { return x.orders === topE; }) : [], list: arr.slice(0, 8), excluded: day.excluded });
  }
  // ── Mini game tháng 11 (Phụ lục 02): thưởng theo DOANH SỐ cá nhân (xem TEAM_BONUS_DEFAULT_) ──
  out.dayTargets = []; var monthRev = {}, totalRev = 0;
  for (var dd = from; dd <= to; dd = _tbYmdAdd_(dd, 1)) {
    var dy = dc[dd] || { rev: {} };
    if ((cfg.programFrom && dd < cfg.programFrom) || (cfg.programTo && dd > cfg.programTo)) continue;   // ngoài thời gian áp dụng Mini game
    Object.keys(dy.rev || {}).forEach(function (n) {
      var rv = dy.rev[n] || 0; monthRev[n] = (monthRev[n] || 0) + rv; totalRev += rv;
      var tr = cfg.dayTargetsEnabled ? _tbTierFor_(cfg.dailyTiers, rv) : null;
      if (tr) out.dayTargets.push({ date: dd, name: n, revenue: Math.round(rv), min: tr.min, reward: tr.reward, partial: dd === today });
    });
  }
  var mPartial = (cfg.programTo && cfg.programTo < mEnd ? cfg.programTo : mEnd) > today, grpOf = {}; team.list.forEach(function (m) { grpOf[m.name] = m.group; });
  out.monthTargets = Object.keys(monthRev).map(function (n) { var t = _tbTierFor_(cfg.monthTiers, monthRev[n]); return { name: n, revenue: Math.round(monthRev[n]), min: t ? t.min : 0, reward: t ? t.reward : 0, partial: mPartial }; })
    .filter(function (x) { return x.reward > 0; }).sort(function (a, b) { return b.revenue - a.revenue; });
  var elig2 = Object.keys(monthRev).filter(function (n) { return monthRev[n] >= cfg.topRevenue.minRevenue; }).sort(function (a, b) { return monthRev[b] - monthRev[a]; });
  out.topRevenue = { partial: mPartial, base: cfg.topRevenue.base, totalRevenue: Math.round(totalRev), winners: [] };
  if (elig2.length) { var best = Math.round(monthRev[elig2[0]]); elig2.forEach(function (n) { if (Math.round(monthRev[n]) === best) out.topRevenue.winners.push({ name: n, revenue: best, amount: Math.round((cfg.topRevenue.base === 'team' ? totalRev : monthRev[n]) * cfg.topRevenue.pct / 100) }); }); }
  out.allowances = Object.keys(monthRev).filter(function (n) { return grpOf[n] === 'online' && monthRev[n] >= cfg.onlineAllowance.minRevenue; }).map(function (n) { return { name: n, revenue: Math.round(monthRev[n]), amount: cfg.onlineAllowance.amount, partial: mPartial }; });
  _pf.thuongNgayThang = Date.now() - _pf.t0;
  _pf.chiTietTyLeChot = {}; _pf.tungTuan = [];   // do con (ms cong don ca thang + cac tuan) de lan do sau biet con cham o dau
  var pm = _tbCloseFor_(dtRows, from, to, team.memberOf, undefined, _pf.chiTietTyLeChot), activeNames = pm.rows.map(function (x) { return x.name; }); _pf.tyLeChotThang = Date.now() - _pf.t0;   // sale co tuong tac trong thang = tap tinh TB tuong tac (tuan + thang)
  // Tuan: Thu 2 -> Chu nhat; tinh vao thang chua ngay Chu nhat. Tuan chua ket thuc / chua bat dau xu ly theo "to".
  var mon = from; while (_tbDow_(mon) !== 0) mon = _tbYmdAdd_(mon, -1);
  for (; mon <= mEnd; mon = _tbYmdAdd_(mon, 7)) {
    var sun = _tbYmdAdd_(mon, 6);
    if (sun < from || sun > mEnd) continue;           // chi tuan ket thuc (Chu nhat) trong thang
    if (mon > today) continue;
    var eff = sun < today ? sun : today, tw = Date.now(), pk = _tbCloseFor_(dtRows, mon, eff, team.memberOf, activeNames, _pf.chiTietTyLeChot);
    _pf.tungTuan.push(Date.now() - tw);
    out.weekly.push({ from: mon, to: sun, effTo: eff, partial: sun > today, label: _tbFmtDm_(mon) + ' – ' + _tbFmtDm_(sun), avgHeld: pk.avgHeld, rows: pk.rows, winners: pk.winners, noData: !!pk.noData });
  }
  _pf.tyLeChotTuan = Date.now() - _pf.t0; _pf.soTuan = out.weekly.length;
  out.monthly = { from: from, to: mEnd, effTo: to, partial: mEnd > today, avgHeld: pm.avgHeld, rows: pm.rows, winners: pm.winners, noData: !!pm.noData };
  _pf.tong = Date.now() - _pf.t0; out.perf = _pf;
  return out;
  } finally { _identityMemoOn_ = false; _identityMemo_ = null; _pkTrIdx_ = null; }
}
function _tbReadPenalties_(from, to) {
  var sh = getSheet_(SH_TEAM_PENALTY_, TEAM_PENALTY_HEADERS_), last = sh.getLastRow(), out = [];
  if (last < 2) return out;
  var v = sh.getRange(2, 1, last - 1, TEAM_PENALTY_HEADERS_.length).getValues();
  for (var i = 0; i < v.length; i++) {
    var ymd = v[i][1] instanceof Date ? _vnYmd_(v[i][1]) : String(v[i][1] || '').trim();
    if (!v[i][0] || !ymd || ymd < from || ymd > to) continue;
    out.push({ id: String(v[i][0]), date: ymd, sale: String(v[i][2] || ''), type: Number(v[i][3]) || 0, amount: Number(v[i][4]) || 0, note: String(v[i][5] || ''), by: String(v[i][6] || ''), at: String(v[i][7] || '') });
  }
  out.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  return out;
}
function _tbAccess_(token) {
  var u = token ? _sessUser_(token) : null;
  if (!u) return { ok: false, code: 'AUTH', error: 'Can dang nhap (tai khoan that) de xem thuong phat doi Sale.' };
  var base = _roleBase_(u.role);
  return { ok: true, u: u, admin: u.role === 'admin', seeAll: u.role === 'admin' || base === 'viewer' || base === 'manager' || base === 'leader' };
}
function teamBonusReport_(p, acc) {
  var month = String(p.month || '').trim();
  if (!/^\d{4}-\d{2}$/.test(month)) month = _vnYmd_(new Date()).substring(0, 7);
  var cfg = teamBonusCfg_(), today = _vnYmd_(new Date()), mEnd = _tbMonthEnd_(month);
  var ck = 'tb_rw_v2_' + month + '_' + JSON.stringify([cfg.dayTargetsEnabled, cfg.programFrom, cfg.programTo, cfg.dailyMinOrders, cfg.dailyMinRevenue, cfg.excludeRe, cfg.dailyTiers, cfg.monthTiers, cfg.topRevenue, cfg.onlineAllowance]), rw = null;
  try { var raw = _cacheGetBig_(ck); if (raw) rw = JSON.parse(raw); } catch (e0) {}
  if (!rw || p.nocache === '1') {
    rw = _tbComputeRewards_(month, cfg);
    try { _cachePutBig_(ck, JSON.stringify(rw), mEnd < today ? 3600 : 600); } catch (e1) {}
  }
  var pen = _tbReadPenalties_(month + '-01', mEnd);
  // Danh sach thuong chi tiet + tong theo sale
  var rewards = [], totals = {};
  function tot(n) { return totals[n] || (totals[n] = { name: n, reward: 0, penalty: 0, net: 0, dayWins: 0, weekWins: 0, monthWins: 0, penaltyCount: 0 }); }
  rw.team.forEach(function (m) { tot(m.name); });
  rw.daily.forEach(function (d) { if (d.partial) return; d.winners.forEach(function (w) { rewards.push({ kind: 'day', period: d.date, name: w.name, amount: cfg.dailyReward, detail: w.orders + ' đơn' }); var t = tot(w.name); t.reward += cfg.dailyReward; t.dayWins++; }); });
  rw.weekly.forEach(function (w) { if (w.partial) return; w.winners.forEach(function (x) { rewards.push({ kind: 'week', period: w.label, name: x.name, amount: cfg.weeklyReward, detail: x.closeRate + '% (' + x.closed + '/' + x.held + ')' }); var t = tot(x.name); t.reward += cfg.weeklyReward; t.weekWins++; }); });
  if (rw.monthly && !rw.monthly.partial) rw.monthly.winners.forEach(function (x) { rewards.push({ kind: 'month', period: month, name: x.name, amount: cfg.monthlyReward, detail: x.closeRate + '% (' + x.closed + '/' + x.held + ')' }); var t = tot(x.name); t.reward += cfg.monthlyReward; t.monthWins++; });
  // Mini game tháng 11: thưởng ngày theo mốc doanh số (ngày đã qua), mốc doanh số tháng / Top 1 doanh thu / phụ cấp Online (chỉ khi THÁNG đã kết thúc, giống thưởng tháng hiện có)
  (rw.dayTargets || []).forEach(function (x) { if (x.partial) return; rewards.push({ kind: 'dayTarget', period: x.date, name: x.name, amount: x.reward, detail: 'DS ' + Math.round(x.revenue / 1e6) + 'tr ≥ mốc ' + Math.round(x.min / 1e6) + 'tr' }); var t = tot(x.name); t.reward += x.reward; });
  (rw.monthTargets || []).forEach(function (x) { if (x.partial) return; rewards.push({ kind: 'monthTarget', period: month, name: x.name, amount: x.reward, detail: 'DS tháng ' + Math.round(x.revenue / 1e6) + 'tr ≥ mốc ' + Math.round(x.min / 1e6) + 'tr' }); var t = tot(x.name); t.reward += x.reward; });
  if (rw.topRevenue && !rw.topRevenue.partial) rw.topRevenue.winners.forEach(function (x) { rewards.push({ kind: 'topRevenue', period: month, name: x.name, amount: x.amount, detail: 'Top 1 DS ' + Math.round(x.revenue / 1e6) + 'tr × ' + cfg.topRevenue.pct + '%' + (cfg.topRevenue.base === 'team' ? ' tổng đội' : '') }); var t = tot(x.name); t.reward += x.amount; });
  (rw.allowances || []).forEach(function (x) { if (x.partial) return; rewards.push({ kind: 'allowance', period: month, name: x.name, amount: x.amount, detail: 'Online DS ' + Math.round(x.revenue / 1e6) + 'tr ≥ ' + Math.round(cfg.onlineAllowance.minRevenue / 1e6) + 'tr' }); var t = tot(x.name); t.reward += x.amount; });
  pen.forEach(function (e) { var t = tot(e.sale); t.penalty += e.amount; t.penaltyCount++; });
  // Nguoi khong phai admin/quan ly/truong team chi thay phat + tong cua chinh minh (thuong ngay/tuan/thang la bang xep hang chung).
  var mine = {}; _profNames_(acc.u).forEach(function (n) { mine[_normTxt_(n)] = 1; });
  if (!acc.seeAll) {
    pen = pen.filter(function (e) { return mine[_normTxt_(e.sale)]; });
    Object.keys(totals).forEach(function (k) { if (!mine[_normTxt_(k)]) delete totals[k]; });
  }
  var totalList = Object.keys(totals).map(function (k) { var t = totals[k]; t.net = t.reward - t.penalty; return t; }).sort(function (a, b) { return b.net - a.net || (a.name < b.name ? -1 : 1); });
  return { ok: true, month: month, today: today, cfg: cfg, canEdit: acc.admin, seeAll: acc.seeAll, team: rw.team, daily: rw.daily, weekly: rw.weekly, monthly: rw.monthly, dayTargets: rw.dayTargets || [], monthTargets: rw.monthTargets || [], topRevenue: rw.topRevenue || null, allowances: rw.allowances || [],
    rewards: rewards, penalties: pen, totals: totalList, note: 'Thuong tinh tren don goc Base (ngay tao), khong tinh theo Pos. Tuan tinh vao thang chua Chu nhat; ngay/tuan/thang chua ket thuc chi hien tam tinh, chua cong vao tien thuong.' };
}
function teamBonusDoGet_(action, p) {
  // 2026-12-01: Thuong doi Sale KHONG di qua doGetCore_ nen chua duoc huong bo nho tam bao cao: moi lan tinh Ty le chot (thang + tung tuan) lai doc Settings / Users / PancakePageMap
  // tu dau (~40 luot doc tren du lieu gia). Bao cao chi DOC nen doc moi sheet cau hinh 1 lan / request, nhu cac bao cao A-G. Goi y phat / ghi nhat ky phat giu nhu cu.
  if (action === 'teamBonusReport' && typeof _RPT_MEMO_ !== 'undefined' && !_RPT_MEMO_) return _rptMemoRun_(function () { return teamBonusDoGet_(action, p); });
  try {
    var acc = _tbAccess_(p && p.token); if (!acc.ok) return jsonOut_(acc);
    // DUYEN 17/11: muc "Thuong phat doi Sale Online + Van phong" CHI ADMIN thay — sale (ke ca nguoi duoc thuong), quan ly, truong team, viewer deu KHONG xem.
    // Chan o MAY CHU (khong chi an tren giao dien): neu khong, ai co quyen 'salesreport' van goi duoc action nay truc tiep va doc bang thuong/phat cua ca doi.
    if (!acc.admin) return jsonOut_({ ok: false, code: 'FORBIDDEN', error: 'Muc thuong phat doi Sale chi danh cho admin.' });
    if (action === 'teamPenaltySuggest') return jsonOut_(teamPenaltySuggest_(p, acc));
    return jsonOut_(teamBonusReport_(p, acc));
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi thuong phat doi Sale: ' + (err && err.message || err) }); }
}
function teamBonusDoPost_(action, d) {
  try {
    var acc = _tbAccess_(d && d.token); if (!acc.ok) return jsonOut_(acc);
    if (!acc.admin) return jsonOut_({ ok: false, code: 'FORBIDDEN', error: 'Chi admin duoc ghi/xoa nhat ky phat.' });
    var lock = LockService.getScriptLock(); try { lock.waitLock(15000); } catch (eL) { return jsonOut_({ ok: false, error: 'He thong dang ban, thu lai sau it giay.' }); }
    try {
      var sh = getSheet_(SH_TEAM_PENALTY_, TEAM_PENALTY_HEADERS_), by = String(acc.u.name || acc.u.username || ''), at = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm');
      try { sh.getRange('B:B').setNumberFormat('@'); } catch (eF) {}
      if (action === 'teamPenaltyIgnore') return teamPenaltyIgnore_(d);
      if (action === 'teamPenaltyDelete') {
        var id = String(d.id || '').trim(), last = sh.getLastRow();
        if (!id || last < 2) return jsonOut_({ ok: false, error: 'Khong co dong de xoa.' });
        var ids = sh.getRange(2, 1, last - 1, 1).getValues();
        for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === id) { sh.deleteRow(i + 2); return jsonOut_({ ok: true, id: id }); }
        return jsonOut_({ ok: false, error: 'Khong tim thay dong phat nay (co the da xoa).' });
      }
      var cfg = teamBonusCfg_(), type = Number(d.type), ymd = String(d.date || '').trim(), sale = String(d.sale || '').trim();
      var def = null; cfg.penalties.forEach(function (x) { if (x.type === type) def = x; });
      if (!def) return jsonOut_({ ok: false, error: 'Loai phat khong hop le (1-9).' });
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return jsonOut_({ ok: false, error: 'Ngay khong hop le (yyyy-mm-dd).' });
      if (!sale) return jsonOut_({ ok: false, error: 'Chua chon sale.' });
      var tm = _tbTeam_(); sale = tm.memberOf[_normTxt_(sale)] || sale;
      var amount = (d.amount === '' || d.amount == null) ? NaN : Number(d.amount); if (!isFinite(amount) || amount < 0) amount = def.amount;   // de trong = so tien mac dinh cua loai phat
      var note = String(d.note == null ? '' : d.note).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, 300);
      var eid = String(d.id || '').trim();
      if (eid) {   // sua dong co san
        var last2 = sh.getLastRow(), ids2 = last2 >= 2 ? sh.getRange(2, 1, last2 - 1, 1).getValues() : [];
        for (var j = 0; j < ids2.length; j++) if (String(ids2[j][0]) === eid) { sh.getRange(j + 2, 1, 1, TEAM_PENALTY_HEADERS_.length).setValues([[eid, ymd, sale, type, amount, note, by, at]]); return jsonOut_({ ok: true, id: eid, sale: sale, amount: amount }); }
        return jsonOut_({ ok: false, error: 'Khong tim thay dong de sua.' });
      }
      var nid = 'p' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
      sh.appendRow([nid, ymd, sale, type, amount, note, by, at]);
      return jsonOut_({ ok: true, id: nid, sale: sale, amount: amount });
    } finally { try { lock.releaseLock(); } catch (eU) {} }
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi ghi phat doi Sale: ' + (err && err.message || err) }); }
}

// ── GOI Y PHAT TU DONG tu tin nhan Pancake (Duyen 2026-10-31): CHI GOI Y, Admin duyet moi ghi vao Nhat ky phat; tinh ca ngay dem. ──
// Loai 1 "Tin troi qua 30 phut khong phan hoi": tin khach (direction 'in') cho lau hon 30 phut moi co tin tra loi ('out'), hoac den gio van chua tra loi (chua doc).
// Loai 3 "Da doc nhung khong phan hoi": hoi thoai da doc (seen) nhung chua tra loi qua 30 phut. Chi xet hoi thoai INBOX (khong tinh binh luan).
// GIOI HAN DA BIET (admin xem xet truoc khi ghi): (a) khong phan biet duoc "tin nhay tu Sale khac" (chuyen hoi thoai) — Pancake khong gui co nay; (b) ten nhan vien tra loi
// la ten Pancake co the thieu (xem docs/PANCAKE-INBOX.md) nen sale co the de trong de Admin chon; (c) tra loi tu dong (chatbot) van tinh la da tra loi.
var TB_MSG_SCAN_MAX_ROWS_ = 6000;
// Thoi gian cho (phut) giua 2 moc ms, TRU phan trung khung KHONG PHAT tin troi (Duyen 2026-11-13): trua 12h-13h30, toi 17h-19h30 (gio VN). Chi dung cho loai 1 (Ptroi).
function _tbWaitMin_(aMs, bMs) {
  if (!(bMs > aMs)) return 0;
  var OFF = 7 * 3600000, DAY = 86400000, W = [[720, 810], [1020, 1170]], sum = (bMs - aMs) / 60000;
  for (var d0 = Math.floor((aMs + OFF) / DAY) * DAY; d0 <= bMs + OFF; d0 += DAY) {
    for (var i = 0; i < W.length; i++) {
      var s0 = d0 + W[i][0] * 60000 - OFF, e0 = d0 + W[i][1] * 60000 - OFF, lo = Math.max(aMs, s0), hi = Math.min(bMs, e0);
      if (hi > lo) sum -= (hi - lo) / 60000;
    }
  }
  return sum;
}
function _tbScanMsgs_(rows, nowMs, endMs, thrMin, staffNames, memberOf) {
  var by = {};
  (rows || []).forEach(function (r) {
    var t = Date.parse(r && r.sent_at); if (!r || !r.conversation_id || !isFinite(t)) return;
    var c = r.pk_conversations || {}; if (String(c.conv_type || 'INBOX').toUpperCase() === 'COMMENT') return;
    (by[r.conversation_id] || (by[r.conversation_id] = { conv: c, msgs: [] })).msgs.push({ t: t, dir: String(r.direction || ''), staff: String(r.crm_user || r.staff_name || '').trim() });
  });
  var out = [], cut = Math.min(nowMs, endMs);
  function who(name) { var k = _normTxt_(name); return (k && memberOf[k]) || ''; }
  function iso(t) { return new Date(t).toISOString().slice(0, 16); }
  Object.keys(by).forEach(function (cid) {
    var g = by[cid], c = g.conv; g.msgs.sort(function (a, b) { return a.t - b.t; });
    var pend = null, cust = String(c.customer_name || ''), ph = String(c.customer_phone || '');
    var ass = []; (c.assignee_ids || []).forEach(function (id) { var n = staffNames[String(id)]; if (n) ass.push(n); });
    g.msgs.forEach(function (m) {
      if (m.dir === 'in') { if (pend === null) pend = m.t; }
      else if (m.dir === 'out' && pend !== null) {
        var gap = _tbWaitMin_(pend, m.t);   // da tru khung 12h-13h30 va 17h-19h30
        if (gap > thrMin) out.push({ key: 'm:' + cid + ':' + iso(pend), type: 1, convId: cid, customer: cust, phone: ph, inAt: new Date(pend).toISOString(), outAt: new Date(m.t).toISOString(), gapMin: Math.round(gap), open: false, sale: who(m.staff), saleRaw: m.staff, page: c.page_id || '' });
        pend = null;
      }
    });
    if (pend !== null && !(c.is_replied === true)) {
      var gap2 = c.seen === true ? (cut - pend) / 60000 : _tbWaitMin_(pend, cut);   // loai 3 (Pkrep, da doc) khong co ngoai le gio; loai 1 chua doc thi tru khung nghi
      if (gap2 > thrMin) {
        var sr = ass.join(', '), sl = ''; ass.forEach(function (n) { if (!sl) sl = who(n); });
        out.push({ key: 'm:' + cid + ':' + iso(pend), type: c.seen === true ? 3 : 1, convId: cid, customer: cust, phone: ph, inAt: new Date(pend).toISOString(), outAt: null, gapMin: Math.round(gap2), open: true, sale: sl, saleRaw: sr, page: c.page_id || '' });
      }
    }
  });
  out.sort(function (a, b) { return b.gapMin - a.gapMin; });
  return out;
}
// Loai 4 "Don gop Sale ban chung trong 72 gio" (Duyen 2026-10-31): cung 1 SDT co don o NHIEU Sale trong vong 72 gio; don SAU (don gop) do Sale A len ma cot "Sale ban"
// khong ghi Sale B cua don TRUOC => goi y phat Sale A (nguoi len don). Chi xet don tinh thuong (khong doi tra/BH/huy) va Sale thuoc doi Online/Van phong. Chi la GOI Y.
function _tbParseTs_(v) {
  var m = String(v || '').trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (!m) return NaN;
  var y = +m[3]; if (y < 100) y += 2000;
  return Date.UTC(y, +m[2] - 1, +m[1], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);   // gio VN coi nhu UTC: chi dung de tinh KHOANG CACH
}
function _tbScanMergedOrders_(dtRows, ymd, memberOf, re, hours) {
  var lim = (hours || 72) * 3600000, by = {}, out = [];
  function members(r) {
    var seen = {}, list = [];
    splitMulti_(r.saleBan ? String(r.saleBan).trim() : '', ',').forEach(function (n) { n = String(n).trim(); if (!n || _isNumericTag_(n)) return; var m = memberOf[_normTxt_(n)]; if (m && !seen[m]) { seen[m] = 1; list.push(m); } });
    return list;
  }
  (dtRows || []).forEach(function (r) {
    var ph = String(r.soDienThoai || ''); if (ph.length < 9 || !_tbOrderCounts_(r, re)) return;
    var t = _tbParseTs_(r.ngayTao); if (!isFinite(t)) return;
    (by[ph] || (by[ph] = [])).push({ r: r, t: t, mem: members(r) });
  });
  Object.keys(by).forEach(function (ph) {
    var list = by[ph].sort(function (a, b) { return a.t - b.t; });
    list.forEach(function (o, i) {
      var d = new Date(o.t); var oy = d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
      if (oy !== ymd || !o.mem.length) return;
      var miss = {}, refs = [], maxGap = 0;
      for (var j = 0; j < i; j++) {
        var p = list[j], gap = o.t - p.t; if (gap > lim) continue;
        var lack = p.mem.filter(function (m) { return o.mem.indexOf(m) < 0; });
        if (!lack.length) continue;
        lack.forEach(function (m) { miss[m] = 1; }); refs.push({ id: String(p.r.id || ''), ngayTao: String(p.r.ngayTao || ''), sales: p.mem.join(', ') });
        maxGap = Math.max(maxGap, gap / 3600000);
      }
      var names = Object.keys(miss); if (!names.length) return;
      var creator = memberOf[_normTxt_(o.r.nguoiTao || '')] || o.mem[0];
      out.push({ key: 'o:' + String(o.r.id || ph + ':' + o.t).replace(/[^A-Za-z0-9_\-:.]/g, '_').slice(0, 100), type: 4, orderId: String(o.r.id || ''), customer: '', phone: ph, inAt: null, outAt: null, gapMin: Math.round(maxGap * 60), open: false,
        sale: creator, saleRaw: String(o.r.nguoiTao || ''), page: '', ngayTao: String(o.r.ngayTao || ''), orderSales: o.mem.join(', '), missing: names, refs: refs.slice(0, 5),
        detail: 'Don ' + String(o.r.id || '') + ' (' + String(o.r.ngayTao || '') + ', Sale ban: ' + o.mem.join(', ') + ') thieu ' + names.join(', ') + ' cua don truoc ' + refs.map(function (x) { return x.id + ' ' + x.ngayTao; }).join('; ') });
    });
  });
  out.sort(function (a, b) { return b.gapMin - a.gapMin; });
  return out;
}
// Doc tin 1 ngay (gio VN) tu Supabase theo trang 1000 dong. Tra { rows, truncated }.
function _tbReadDayMsgs_(ymd) {
  var from = new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10)) - VN_OFFSET_MS), to = new Date(from.getTime() + 86400000);
  var sel = 'conversation_id,direction,sent_at,staff_name,crm_user,pk_conversations(conv_type,customer_name,customer_phone,seen,is_replied,assignee_ids,page_id)';
  var base = 'pk_messages?select=' + sel + '&sent_at=gte.' + _pkEnc_(from.toISOString()) + '&sent_at=lt.' + _pkEnc_(to.toISOString()) + '&order=sent_at.asc', rows = [], off = 0, truncated = false;
  for (;;) {
    var page = sb_('GET', base + '&limit=1000&offset=' + off).json || [];
    rows = rows.concat(page);
    if (page.length < 1000) break;
    off += 1000;
    if (rows.length >= TB_MSG_SCAN_MAX_ROWS_) { truncated = true; break; }
  }
  return { rows: rows, truncated: truncated, endMs: to.getTime() };
}
function _tbIgnored_() { try { var a = JSON.parse(getSetting_('tbPenIgnore') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
// GET teamPenaltySuggest&date=yyyy-mm-dd (Admin): danh sach goi y, da loai nhung dong da ghi phat (ghi chu co [pk:<key>]) va nhung dong da bo qua.
function teamPenaltySuggest_(p, acc) {
  var ymd = String(p.date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) ymd = _vnYmd_(new Date());
  var ck = 'tb_sg_v1_' + ymd, hit = null;
  try { var raw = _cacheGetBig_(ck); if (raw) hit = JSON.parse(raw); } catch (e0) {}
  if (!hit || p.nocache === '1') {
    var day = _tbReadDayMsgs_(ymd), tm = _tbTeam_();
    hit = { items: _tbScanMsgs_(day.rows, Date.now(), day.endMs, 30, _pkStaffNames_(), tm.memberOf), truncated: day.truncated, scanned: day.rows.length };
    try {
      var cfg0 = teamBonusCfg_(), re0; try { re0 = new RegExp(cfg0.excludeRe, 'i'); } catch (eR) { re0 = new RegExp(TEAM_BONUS_DEFAULT_.excludeRe, 'i'); }
      var od = _tbScanMergedOrders_(readDTTong_(true, true), ymd, tm.memberOf, re0, 72);
      hit.items = hit.items.concat(od); hit.orderHits = od.length;
    } catch (eO) { hit.orderErr = String(eO && eO.message || eO); }
    try { _cachePutBig_(ck, JSON.stringify(hit), 600); } catch (e1) {}
  }
  var done = {}, ig = {}; _tbReadPenalties_(ymd.slice(0, 8) + '01', _tbMonthEnd_(ymd.slice(0, 7))).forEach(function (e) { var m = /\[pk:([^\]]+)\]/.exec(e.note || ''); if (m) done[m[1]] = 1; });
  _tbIgnored_().forEach(function (k) { ig[k] = 1; });
  var items = hit.items.filter(function (x) { return !done[x.key] && !ig[x.key]; }).sort(function (a, b) { return (a.type === 4 ? 1 : 0) - (b.type === 4 ? 1 : 0) || b.gapMin - a.gapMin; }).slice(0, 300);
  return { ok: true, date: ymd, items: items, hidden: hit.items.length - items.length, truncated: !!hit.truncated, orderErr: hit.orderErr || '', scanned: hit.scanned, note: 'Chi la GOI Y tu du lieu Pancake. Admin kiem tra roi moi ghi phat; khong phan biet duoc tin nhay tu Sale khac.' };
}
function teamPenaltyIgnore_(d) {
  var key = String(d.key || '').trim(); if (!/^[mo]:[A-Za-z0-9_\-:.]{1,120}$/.test(key)) return jsonOut_({ ok: false, error: 'Khoa khong hop le.' });
  var a = _tbIgnored_(); if (a.indexOf(key) < 0) a.push(key); if (a.length > 1500) a = a.slice(a.length - 1500);
  setSetting_('tbPenIgnore', JSON.stringify(a));
  return jsonOut_({ ok: true, key: key });
}


// ═══════════════════════════════════════════════════════════════
//  TOP SAN PHAM BAN (Duyen 2026-11-21): xem san pham ban chay nhat trong 1 ngay / 1 khoang ngay, loc theo TEAM, co DANH SACH LOAI TRU
//  (san pham khong dua vao thong ke, vd qua tang / phi ship / hang mau). Nguon = "dữ liệu đơn" (Pos) — cung nguon + cung quy tac loai don
//  (Huy/Da hoan/Dang hoan) + gop don tach voi Bao cao B. Moi don chi co TONG gia tri (khong chia theo tung san pham) nen xep hang theo SO LUONG
//  ban (kem so don co san pham do), KHONG tinh doanh thu theo san pham.
//  GET topProducts(dateFrom,dateTo,team[,limit]) — team = ten team cach nhau bang ',' ('' = tat ca; '(chưa có Team)' = don khong thuoc team nao).
//  POST saveTopSpExclude {list:[{key,name}]} — chi admin/leader/manager (CFG_ACTIONS_). Luu Settings 'topSpExclude'.
//  Don co nhieu sale thuoc nhieu team: tinh DU cho tung team duoc chon (khong chia), vi day la bang xep hang san pham khong phai doanh thu.
// ═══════════════════════════════════════════════════════════════
var TOPSP_UNASSIGNED_TEAM_ = '(chưa có Team)';
// Gap ten san pham de so khop: bo dau + thuong + gon khoang trang ("Quà  Tặng" = "qua tang"). _normTxt_ KHONG bo dau nen khong dung rieng no.
function _topSpFold_(s) { return _stripVN_(_normTxt_(s)).replace(/\s+/g, ' ').trim(); }
function _topSpKey_(code, name) {
  var c = String(code == null ? '' : code).trim();
  if (c && c.indexOf('(không rõ mã') !== 0) return 'c:' + c.toUpperCase().replace(/\s+/g, '');
  return 'n:' + _topSpFold_(name);
}
function readTopSpExclude_() {
  var out = [];
  try {
    var raw = getSetting_('topSpExclude');
    var arr = raw ? JSON.parse(raw) : [];
    if (Array.isArray(arr)) arr.forEach(function (x) {
      var key = String((x && x.key) || '').trim();
      if (key) out.push({ key: key, name: String((x && x.name) || '').trim() });
    });
  } catch (e) {}
  return out;
}
function saveTopSpExclude_(list) {
  if (!Array.isArray(list)) return jsonOut_({ ok: false, error: 'Danh sách loại trừ không hợp lệ' });
  var clean = [], seen = {};
  for (var i = 0; i < list.length && clean.length < 500; i++) {
    var key = String((list[i] && list[i].key) || '').trim();
    if (!key || seen[key]) continue;
    seen[key] = true;
    clean.push({ key: key, name: String((list[i] && list[i].name) || '').trim().slice(0, 200) });
  }
  setSetting_('topSpExclude', JSON.stringify(clean));   // setSetting_ luon tra ok (tu ghi AuditLog)
  return jsonOut_({ ok: true, count: clean.length, list: clean });
}
// Phan TINH TOAN thuan (khong doc sheet) de test bang Node. rows = dong don da gop; opt = { dateFrom, dateTo, teams:[], teamOf:fn(ten sale)->ten team, exclude:[{key,name}], limit }
function _topSpAggregate_(rows, opt) {
  opt = opt || {};
  var wantTeams = (opt.teams || []).filter(Boolean), teamOf = opt.teamOf || function () { return TOPSP_UNASSIGNED_TEAM_; };
  var exKeys = {}, exNames = {};
  (opt.exclude || []).forEach(function (x) { if (x && x.key) exKeys[x.key] = 1; if (x && x.name) exNames[_topSpFold_(x.name)] = 1; });
  var prods = {}, orders = 0, qtyAll = 0, excludedQty = 0, excludedHit = {}, skippedStatus = 0;
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    if (!dateInRange_(parseVNDate_(row.ngayTaoDon), opt.dateFrom, opt.dateTo)) continue;
    if (_donHasExcludedStatus_(row.trangThai)) { skippedStatus++; continue; }
    if (wantTeams.length) {
      var sales = splitMulti_(row.theSale, ',').filter(function (x) { return !_isNumericTag_(x); });
      var teamSet = {};
      if (!sales.length) teamSet[TOPSP_UNASSIGNED_TEAM_] = 1;
      sales.forEach(function (s) { teamSet[teamOf(s) || TOPSP_UNASSIGNED_TEAM_] = 1; });
      if (!wantTeams.some(function (t) { return teamSet[t]; })) continue;
    }
    var names = splitMulti_(row.sanPham, ','), codes = splitMulti_(row.maSanPham, ';'), qtys = splitMulti_(row.soLuong, ',');
    var len = Math.max(names.length, codes.length, qtys.length);
    if (!len) continue;
    var seenInOrder = {}, counted = false;
    for (var p = 0; p < len; p++) {
      var name = names[p] || codes[p] || '';
      var key = _topSpKey_(codes[p], name);
      var qty = Number(String(qtys[p] || '0').replace(',', '.')) || 0;
      if (!name && !codes[p]) continue;
      if (exKeys[key] || exNames[_topSpFold_(name)]) { excludedQty += qty; excludedHit[key] = name || codes[p]; continue; }
      if (!prods[key]) prods[key] = { key: key, name: name || codes[p], code: codes[p] || '', soLuong: 0, orders: 0 };
      prods[key].soLuong += qty; qtyAll += qty;
      if (!seenInOrder[key]) { seenInOrder[key] = 1; prods[key].orders += 1; }
      counted = true;
    }
    if (counted) orders++;
  }
  var arr = Object.keys(prods).map(function (k) { return prods[k]; });
  arr.sort(function (a, b) { return (b.soLuong - a.soLuong) || (b.orders - a.orders) || String(a.name).localeCompare(String(b.name)); });
  var limit = Math.max(1, Math.min(500, Number(opt.limit) || 100));
  return { rows: arr.slice(0, limit), totalProducts: arr.length, totalOrders: orders, totalQty: qtyAll, excludedQty: excludedQty,
           excludedHit: Object.keys(excludedHit).map(function (k) { return { key: k, name: excludedHit[k] }; }), skippedStatus: skippedStatus };
}
function buildTopProducts_(p) {
  p = p || {};
  var today = _vnYmd_(new Date());
  var from = String(p.dateFrom || '').trim() || today, to = String(p.dateTo || '').trim() || from;
  var teamsRaw = String(p.team || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean);
  var resolver = _makeTeamResolver_(TOPSP_UNASSIGNED_TEAM_);
  var teamNames = [];
  try { readTeams_(getCrmSS_().getSheetByName(SH_TEAM)).forEach(function (t) { if (t && t.name && teamNames.indexOf(t.name) < 0) teamNames.push(t.name); }); } catch (e) {}
  var excl = readTopSpExclude_();
  // onlyConfig=1 (2026-11-21, Bao cao B can danh sach team + loai tru ma KHONG quet don): tra nhanh, khong doc "dữ liệu đơn".
  if (String(p.onlyConfig || '') === '1') return { ok: true, onlyConfig: true, teams: teamNames.concat([TOPSP_UNASSIGNED_TEAM_]), exclude: excl };
  var rows = _mergeTachDon_(readDonChiTiet_());
  var agg = _topSpAggregate_(rows, { dateFrom: from, dateTo: to, teams: teamsRaw, teamOf: resolver, exclude: excl, limit: p.limit });
  agg.ok = true; agg.dateFrom = from; agg.dateTo = to; agg.team = teamsRaw;
  agg.teams = teamNames.concat([TOPSP_UNASSIGNED_TEAM_]);
  agg.exclude = excl;
  return agg;
}

