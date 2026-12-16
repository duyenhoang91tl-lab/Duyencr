// 💎 Trợ lý AI (js/38) — gợi ý đá ngọc theo mệnh + hỏi ý nghĩa đá/ngọc (Duyên 2026-12-17). Chạy: node tools/test-pro-dock-da.js
const fs = require('fs'), vm = require('vm'); let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const ctx = { console, AbortController, setTimeout, clearTimeout, careData: {}, schedules: [], SCHED_TYPES: [] }; vm.createContext(ctx);
const src = fs.readFileSync('js/38-pro-dock.js', 'utf8');
vm.runInContext(['js/33-pro-profile.js', 'js/04-fn-synczalophonesettingsfromgas.js', 'js/38-pro-dock.js', 'js/79-b-menh-tinh.js'].map((f) => fs.readFileSync(f, 'utf8')).join('\n') + '\nthis.X={proMenhAnswer_,proDaNgocAnswer_,proMenhCompute_,menhDaReply_,menhTinh_};', ctx);
const X = ctx.X;
// 1) kết quả mệnh có nút Copy gợi ý đá ngọc RIÊNG
let a = X.proMenhAnswer_('1990');
ok(a.chips.length === 2 && a.chips[0].label === '📋 Copy câu gửi khách' && a.chips[1].label === '💎 Copy gợi ý đá ngọc', 'mệnh: 2 nút — Copy câu gửi khách + 💎 Copy gợi ý đá ngọc (riêng)');
ok(a.chips[1].text === X.menhDaReply_(X.menhTinh_(1990)) && !/Lộ Bàng Thổ/.test(a.chips[1].text) && /^Với mệnh của anh\/chị thì em khuyên mình/.test(a.chips[1].text), 'nút đá ngọc copy ĐÚNG câu mẫu (không lẫn câu mệnh)');
ok(/💎 Gợi ý đá ngọc: Với mệnh của anh\/chị.*Thạch anh dâu hồng, Ruby, Đá đào hoa, Garnet/.test(a.text) && !/Ý nghĩa:/.test(a.text), 'khung hiện 1 dòng gợi ý đá ngọc (ý nghĩa chi tiết nằm trong bản copy)');
ok(a.chips[0].text === X.proMenhAnswer_('1990').chips[0].text && !/đá tương sinh/.test(a.chips[0].text), 'câu mệnh gửi khách KHÔNG bị chèn đoạn đá ngọc (copy riêng)');
a = X.proMenhAnswer_('abc'); ok(!a.chips, 'không có năm sinh → không có nút nào');
// 2) hộp 🔮: proMenhCompute_ trả thêm da (theo cách xưng hô)
let c = X.proMenhCompute_('15/03/1990', 'chị');
ok(c.ok && /^Với mệnh của chị thì em khuyên mình/.test(c.da) && /Hoặc chị đeo ngọc sẽ không kén mệnh chị nhé/.test(c.da), 'proMenhCompute_ trả da với xưng hô "chị"');
ok(X.proMenhCompute_('xyz', 'chị').ok === false, 'nhập sai → không có da');
// 3) hỏi ý nghĩa
let d = X.proDaNgocAnswer_('ý nghĩa thạch anh tóc vàng là gì');
ok(d && /Thạch anh tóc vàng \(đá hợp mệnh Thổ\)/.test(d.text) && d.chips[0].text === d.text && !/⚠/.test(d.text), 'hỏi ý nghĩa thạch anh tóc vàng → trả lời từ bảng, có nút copy');
d = X.proDaNgocAnswer_('ý nghĩa tourmaline vàng');
ok(/⚠ Lưu ý cho sale: Tourmaline KHÔNG áp dụng với linh vật tỳ hưu, hồ ly/.test(d.text) && !/tỳ hưu|hồ ly/.test(d.chips[0].text), 'tourmaline: sale thấy lưu ý, bản copy gửi khách KHÔNG có');
ok(X.proDaNgocAnswer_('giá nhẫn ruby') === null && X.proDaNgocAnswer_('1990') === null && X.proDaNgocAnswer_('') === null, 'hỏi giá / năm sinh / rỗng → không chặn (null)');
// 4) proAiSend_: nhánh ý nghĩa đứng TRƯỚC nhánh mệnh/giá/tồn kho và không gọi mạng
const flat = src.replace(/\n/g, ' ');
const body = src.slice(src.indexOf('function proAiSend_'));
ok(body.indexOf('var daAns =') > 0 && body.indexOf('var daAns =') < body.indexOf("_proDock.mode==='menh'") && body.indexOf('var daAns =') < body.indexOf('var menhY =') && body.indexOf('var daAns =') < body.indexOf("_proDock.mode==='stock'"), 'nhánh ý nghĩa đá/ngọc đứng trước nhánh mệnh / năm sinh / tồn kho / giá');
ok(/typeof proDaNgocAnswer_ !== 'function'\) \? null/.test(src), 'có chốt typeof (harness cũ không nạp hàm này vẫn chạy)');
// 5) hộp thoại 🔮 có ô copy riêng
ok(/id="pro-menh-da"/.test(src) && /data-menh="copyda"/.test(src) && /pro-menh-dact/.test(src), 'hộp 🔮 có ô + nút copy gợi ý đá ngọc riêng');
console.log(bad ? 'FAILED ' + bad : 'TAT CA QUA'); process.exit(bad ? 1 : 0);
