#!/usr/bin/env node
// Test "Tra ton kho" o Tro ly AI (tab Ton kho): (1) go TRAN ten SP (khong co chu "con hang") van tra duoc khi force=1;
// (2) bang ton chi co MA (ten = ma) -> noi qua TEN SP tren POS (sheet "du lieu don" cot I ten / cot J ma) -> ma -> ton. Chay: node tools/test-tonkho-ask-force.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const web0 = fs.readFileSync(path.join(__dirname, '..', 'js', '38-pro-dock.js'), 'utf8');
const SRC = process.env.GAS_SRC ? fs.readFileSync(process.env.GAS_SRC, 'utf8') : fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const fnSrc = n => { const i = SRC.indexOf('function ' + n + '('); if (i < 0) throw new Error('thieu ham ' + n); let j = SRC.indexOf('\n}\n', i); return SRC.slice(i, j + 3); };
const helpers = ['splitMulti_', '_stripVN_', '_posWordsOf_', '_posTokens_', '_posAllHit_'].map(fnSrc).join('\n');
const code = helpers + '\n' + SRC.slice(SRC.indexOf('var TKAI_MAX_ ='), SRC.indexOf('function _tkAiAnswer_(q, force')) + '\n' + fnSrc('_tkAiAnswer_') + '\n' + fnSrc('_tkAiStripIntent_') + '\n' + fnSrc('_tkAiLookup_') + '\n' + fnSrc('_tkLinkNorm_') + '\n' + fnSrc('_tonkhoCode_');
let posRows = [], stock = [], posSrcOn = false, posTail = [];   // posTail: dong cua sheet 'pos' (cot I,J) khi bat POS_SOURCE
const ctx = { Logger: { log() {} }, DON_CHITIET_SHEET: 'dữ liệu đơn', POS_PRICE_MAX_ROWS_: 8000,
  getDTSS_: () => ({ getSheetByName: () => ({ getLastRow: () => posRows.length + 1, getRange: (r, c, nr) => ({ getValues: () => posRows.slice(r - 2, r - 2 + nr) }) }) }),
  _cacheGetBig_: () => null, _cachePutBig_: () => {}, _posSourceCfg_: () => ({ on: posSrcOn }), _posSheetTail_: () => (posSrcOn ? posTail : []), _tkLinkAuto_: () => {}, TKLINK_AUTO_QUAY_: 1, TKLINK_AUTO_: 2,
  readKho_: () => [{ id: 'K1', name: 'KHO SẢN XUẤT', active: true }, { id: 'K2', name: 'KHO QUẦY', active: true }, { id: 'K3', name: 'KHO CHÍNH', active: true }], readTonKho_: () => stock.map(x => ({ khoId: x[3] || 'K1', maHang: x[0], tenHang: x[1], ton: x[2] })) };
vm.createContext(ctx); vm.runInContext(code, ctx);
const run = (fn, ...a) => { ctx.__a = a; return vm.runInContext(fn + '(...__a)', ctx); };

// --- 1) bang ton CO ten day du: go tran ten SP, force=1 ---
stock = [['NTHTL-CT-SIZE 1', 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC CẨM THẠCH SIZE 1', 0], ['NTHTL-LT-SIZE 1', 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC LAM THỦY SIZE 1', 4], ['CTHTL-AQ-SIZE 1', 'CHARM TỲ HƯU THIÊN LỘC AQUA SIZE 1', 2]];
posRows = [];
let a = run('_tkAiAnswer_', 'Nhẫn tỳ hưu thiên lộc', true);
ok(/Nhẫn tỳ hưu thiên lộc/.test(a) && /Size 1: 4 lam thủy/.test(a) && !/CHARM|AQUA/i.test(a.replace(/Nhẫn/g, '')), '1) go tran "Nhẫn tỳ hưu thiên lộc" + force → ra tồn nhẫn, không lẫn charm: ' + a);
ok(/Size 1: 4 lam thủy/.test(run('_tkAiAnswer_', 'Tỳ hưu thiên lộc nhẫn', true)), '1b) đảo thứ tự từ vẫn ra');
ok(run('_tkAiAnswer_', 'Nhẫn tỳ hưu thiên lộc') === '', '1c) KHÔNG force + không có chữ "còn hàng" → vẫn rỗng như cũ (Zalo AI/giá không đổi hành vi)');
ok(run('_tkAiAnswer_', 'nhẫn tỳ hưu thiên lộc đẹp quá') === '', '1d) câu khen không force → rỗng');

// --- 2) bang ton chi co MA (ten = ma): noi qua ten SP POS ---
stock = [['NTHTL-CT-SIZE 1', 'NTHTL-CT-SIZE 1', 0], ['NTHTL-LT-SIZE 1', 'NTHTL-LT-SIZE 1', 4], ['CTHTL-AQ-SIZE 1', 'CTHTL-AQ-SIZE 1', 2], ['LMVM-10K', 'LMVM-10K', 3]];
posRows = [['TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC CẨM THẠCH SIZE 1,TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC LAM THỦY SIZE 1', 'NTHTL-CT-SIZE 1;NTHTL-LT-SIZE 1'],
  ['CHARM TỲ HƯU THIÊN LỘC AQUA SIZE 1', 'CTHTL-AQ-SIZE 1'], ['TRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10', 'LMVM -10K'], ['SP LỆCH SỐ LƯỢNG A,SP LỆCH B', 'ONLYONE-1']];
a = run('_tkAiAnswer_', 'Nhẫn tỳ hưu thiên lộc', true);
ok(/4/.test(a) && /NTHTL-LT-SIZE 1|LAM THỦY|lam thủy/i.test(a) && !/CTHTL-AQ/.test(a), '2) tên trong bảng tồn = mã → nối qua TÊN SP POS ra đúng 2 nhẫn (không lẫn charm): ' + a);
a = run('_tkAiAnswer_', 'lắc viên mãn', true);
ok(/LMVM-10K/.test(a) && /3/.test(a), '2b) mã POS có dấu cách "LMVM -10K" ↔ bảng tồn "LMVM-10K": ' + a);
a = run('_tkAiAnswer_', 'nhẫn', true);
ok(/chưa (xác định|tìm thấy)/.test(a) && !/NTHTL/.test(a), '2c) 1 từ chung chung "nhẫn" → không đoán bừa: ' + a);
a = run('_tkAiAnswer_', 'sản phẩm không tồn tại xyz', true);
ok(/chưa (xác định|tìm thấy)/.test(a) && /mặt hàng/.test(a), '2d) không có gì khớp + force → báo rõ chưa tìm thấy (không để trống): ' + a);
a = run('_tkAiAnswer_', 'SP LỆCH SỐ LƯỢNG', true);
ok(!/ONLYONE/.test(a), '2e) dòng POS lệch số tên/số mã không được ghép bừa');
// 2f) Khi BAT POS_SOURCE: don tu 01/12 nam o sheet "pos" (khong con o "du lieu don") → ten SP phai doc duoc tu sheet pos (phien khac them _posSheetTail_)
stock = [['NTHTL-LT-SIZE 1', 'NTHTL-LT-SIZE 1', 4, 'K1']];
posRows = []; posTail = [['TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC LAM THỦY SIZE 1', 'NTHTL-LT-SIZE 1']];
posSrcOn = false; ok(!/Size 1: 4/.test(run('_tkAiAnswer_', 'Nhẫn tỳ hưu thiên lộc', true)), '2f-1) tat POS_SOURCE: ten chi co o sheet pos → chua ghep duoc (dung nhu cu)');
posSrcOn = true; a = run('_tkAiAnswer_', 'Nhẫn tỳ hưu thiên lộc', true);
ok(/Size 1: 4/.test(a), '2f-2) bat POS_SOURCE: doc them sheet pos → ghep ten SP → ma → ton: ' + a);
posSrcOn = false; posTail = [];

// --- 3) TRINH BAY DE DOC (force): moi kho 1 khoi, moi size 1 dong, co tong; kieu cu (khong force) KHONG doi ---
stock = [['CTHTL-AQ-0', 'CHARM TỲ HƯU THIÊN LỘC AQUA SIZE 0', 1, 'K2'], ['CTHTL-TOUR-0', 'CHARM TỲ HƯU THIÊN LỘC TOUR SIZE 0', 2, 'K2'], ['CTHTL-AQ-1', 'CHARM TỲ HƯU THIÊN LỘC AQUA SIZE 1', 1, 'K2'], ['CTHTL-LT-1', 'CHARM TỲ HƯU THIÊN LỘC LAM THỦY SIZE 1', 12, 'K1'], ['CTHTL-AQ-0S', 'CHARM TỲ HƯU THIÊN LỘC AQUA SIZE 0', 6, 'K1'], ['CTHTL-OUT-2', 'CHARM TỲ HƯU THIÊN LỘC MOON SIZE 2', 0, 'K1'], ['CTHTL-CH-3', 'CHARM TỲ HƯU THIÊN LỘC SAPHIA SIZE 3', 5, 'K3']];
posRows = [];
a = run('_tkAiAnswer_', 'tỳ hưu thiên lộc', true);
const L3 = a.split('\n');
ok(L3[0].startsWith('📦 ') && L3[1] === '', '3a) tiêu đề rồi 1 dòng trống: ' + JSON.stringify(L3.slice(0, 2)));
ok(L3.indexOf('🏪 QUẦY — tổng 4') > 0 && L3.indexOf('▸ Size 0: 1 aqua · 2 tour') > 0 && L3.indexOf('▸ Size 1: 1 aqua') > 0, '3b) Quầy đứng đầu, mỗi size 1 dòng, có tổng: ' + a);
ok(L3.indexOf('🏭 SẢN XUẤT — tổng 18') > L3.indexOf('🏪 QUẦY — tổng 4') && L3.indexOf('▸ Size 1: 12 lam thủy') > 0 && L3.indexOf('▸ Size 0: 6 aqua') > 0, '3c) Sản xuất sau Quầy, size 2 hết hàng không in dòng rỗng: ' + a);
ok(L3.indexOf('🏪 QUẦY — tổng 4') < L3.indexOf('🏬 CHÍNH — tổng 5') && L3.indexOf('🏬 CHÍNH — tổng 5') < L3.indexOf('🏭 SẢN XUẤT — tổng 18'), '3c2) thứ tự: Quầy đầu, rồi các kho khác theo tên: ' + a);
ok(!/size 0: 1 aqua, 2 tour;/.test(a), '3d) không còn kiểu gộp một dòng dài');
a = run('_tkAiAnswer_', 'tỳ hưu thiên lộc còn không');
ok(/• Quầy: size 0: 1 aqua, 2 tour; size 1: 1 aqua/.test(a), '3e) KHÔNG force → giữ kiểu gọn cũ (Zalo AI không đổi): ' + a);

// --- 4) BO NGOAC trong ten SP + IN DAM size/so luong (chi khi bold=true, web CRM md=1) ---
stock = [['HLB-CT', 'CHARM HỒ LY BABY (CẨM THẠCH)', 1, 'K2'], ['HLB-CI', 'CHARM HỒ LY BABY (CITRIN)', 1, 'K2'], ['HLB-SA', 'CHARM HỒ LY BABY (SAPHIA)', 3, 'K2'], ['HLB-TT', 'CHARM HỒ LY BABY (TA TRẮNG)', 3, 'K2'], ['HLB-SX', 'CHARM HỒ LY BABY (CẨM THẠCH) SIZE 2', 20, 'K1']];
a = run('_tkAiAnswer_', 'charm hồ ly baby', true);
ok(!/[()]/.test(a) && /▸ Không size: 1 cẩm thạch · 1 citrin · 3 saphia · 3 ta trắng/.test(a), '4a) bỏ ngoặc: "1 cẩm thạch · 1 citrin …" không còn "(…)": ' + a);
ok(!/\*\*/.test(a), '4b) không bold → KHÔNG có ** (extension Pancake/Zalo hiện chữ thường)');
a = run('_tkAiAnswer_', 'charm hồ ly baby', true, true);
ok(/▸ \*\*Không size\*\*: \*\*1\*\* cẩm thạch · \*\*1\*\* citrin · \*\*3\*\* saphia · \*\*3\*\* ta trắng/.test(a) && /▸ \*\*Size 2\*\*: \*\*20\*\* cẩm thạch/.test(a) && /QUẦY — tổng \*\*8\*\*/.test(a), '4c) bold: size + số lượng + tổng được **…**: ' + a);
a = run('_tkAiAnswer_', 'charm hồ ly baby còn không');
ok(!/\*\*/.test(a), '4d) kiểu gọn cũ (Zalo AI) không có **');
ok(/proAnswerHtml_\(t\)\{ return proEsc_\(t\)\.replace\(\/\\\*\\\*/.test(web0), '4e) web: proAnswerHtml_ escape HTML TRƯỚC rồi mới đổi **x** → <b>');
ok(/&force=1&md=1/.test(web0) && /String\(e\.parameter\.md\) === '1'/.test(SRC), '4f) web gửi md=1, GAS đọc md=1');

// --- 5) "nhẫn tour" = PHẢI có CẢ "nhẫn" VÀ "tour" (Duyên 12/12/2026); đá trong NGOẶC "(TOUR)" vẫn tính; mỗi dòng ghi rõ "tour" ---
stock = [['A1', 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC TOUR SIZE 1', 167, 'K2'], ['A2', 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC CẨM THẠCH SIZE 1', 10, 'K2'], ['A3', 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC SAPHIA SIZE 1', 6, 'K2'],
  ['A4', 'CHARM TỲ HƯU THIÊN LỘC TOUR SIZE 1', 7, 'K2'], ['A5', 'TRANG SỨC NHẪN HOA TỨ LỘC TOUR SIZE 1', 17, 'K2'], ['A6', 'TRANG SỨC NHẪN TRƠN CAO CẤP MẪU SỐ 10 TOUR SIZE 1', 5, 'K2'],
  ['A7', 'TRANG SỨC NHẪN TRƠN CAO CẤP MẪU SỐ 10 MOON SIZE 1', 9, 'K2'], ['A8', 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC (TOUR) SIZE 2', 54, 'K2']];
a = run('_tkAiAnswer_', 'Nhẫn tour', true);
ok(/Size 1: 167 tỳ hưu thiên lộc tour · 17 hoa tứ lộc tour · 5 trơn cao cấp mẫu số 10 tour/.test(a), '5a) chỉ ra nhẫn CÓ tour, mỗi dòng ghi "tour": ' + a);
ok(!/cẩm thạch|saphia|moon|\b10 /.test(a.replace(/mẫu số 10/g, '')) && !/\b7 /.test(a.replace(/mẫu số 10/g, '')) && /tổng 243/.test(a), '5b) KHÔNG lẫn nhẫn khác đá (cẩm thạch/saphia/moon) hay charm tour: ' + a);
ok(/Size 2: 54 tỳ hưu thiên lộc tour/.test(a), '5c) đá trong ngoặc "(TOUR)" vẫn được tính: ' + a);
ok(!/tour/.test(run('_tkAiAnswer_', 'nhẫn tỳ hưu thiên lộc cẩm thạch', true).replace(/Nhẫn tỳ hưu thiên lộc cẩm thạch/i, '')), '5d) hỏi không có đá tour thì không tự chèn chữ tour');

// --- 6) "nhẫn" ĐỨNG RIÊNG (tab Tồn kho, force) → ra TẤT CẢ các loại nhẫn, không lẫn charm/vòng (Duyên 12/12/2026) ---
stock = [['B1', 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC CẨM THẠCH SIZE 1', 4, 'K2'], ['B2', 'TRANG SỨC NHẪN HOA TỨ LỘC TOUR SIZE 2', 3, 'K2'], ['B3', 'TRANG SỨC NHẪN TRƠN CAO CẤP MẪU SỐ 10 MOON SIZE 1', 9, 'K1'],
  ['B4', 'CHARM TỲ HƯU THIÊN LỘC AQUA SIZE 1', 7, 'K2'], ['B5', 'VÒNG TAY HỒ LY RUBY', 5, 'K2']];
posRows = [];
a = run('_tkAiAnswer_', 'nhẫn', true, true);
ok(/tỳ hưu thiên lộc cẩm thạch/i.test(a) && /hoa tứ lộc tour/i.test(a) && /trơn cao cấp mẫu số 10 moon/i.test(a), '6a) "nhẫn" riêng + force → ra đủ 3 loại nhẫn: ' + a);
ok(!/charm|vòng|aqua|ruby/i.test(a), '6b) không lẫn charm / vòng tay: ' + a);
ok(/tất cả các loại nhẫn|^📦/.test(a) && /Nhẫn tỳ hưu thiên lộc cẩm thạch/.test(a), '6c) mỗi mẫu nhẫn 1 nhóm riêng (không dồn 1 dòng): ' + a);
ok(/trơn cao cấp mẫu số 10 moon/i.test(run('_tkAiAnswer_', 'các loại nhẫn', true)) && /Nhẫn/.test(run('_tkAiAnswer_', 'Nhẫn', true)), '6d) "các loại nhẫn", "Nhẫn" (không md) cũng ra');
ok(run('_tkAiAnswer_', 'nhẫn') === '' , '6e) KHÔNG force + chỉ "nhẫn" → vẫn rỗng (Zalo/Pancake AI không đổi)');
ok(!/charm|aqua/i.test(run('_tkAiAnswer_', 'nhẫn tỳ hưu thiên lộc', true)) && /cẩm thạch/.test(run('_tkAiAnswer_', 'nhẫn tỳ hưu thiên lộc', true)), '6f) câu cụ thể hơn "nhẫn" vẫn chạy đường cũ');

// --- web: tab Ton kho phai GUI force=1 (neu khong GAS van doi chu \"con hang\" → \"Chua ro mat hang.\") ---
const web = fs.readFileSync(path.join(__dirname, '..', 'js', '38-pro-dock.js'), 'utf8');
ok(/proStockRequest_\(gsUrl, question, fetchFn, force\)/.test(web) && /\(force \? '&force=1&md=1' : ''\)/.test(web), 'web: proStockRequest_ co tham so force → them &force=1');
ok(/proStockRequest_\([^)]*proScrub_\(question\), fetch, _proDock\.mode==='stock'\)/.test(web), 'web: chi tab Tồn kho (mode stock) mới force, tab khác vẫn tự nhận từ khoá');
ok(/tonKhoAsk'\) return jsonOut_\(\{ ok: true, text: _tkAiAnswer_\([^;]*String\(e\.parameter\.force\) === '1'/.test(SRC), 'GAS: tonKhoAsk đọc force=1');
console.log('ALL TONKHO ASK-FORCE TESTS PASSED');
