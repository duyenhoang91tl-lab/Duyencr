// Test màn "🔁 Luồng trạng thái đơn" (js/101-kenh-flow-config.js, tiền tố _osf) — hàm thuần, không DOM.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(__dirname + '/../js/101-kenh-flow-config.js', 'utf8');
const ctx = { document: { getElementById: () => null, body: { classList: { add(){}, remove(){} } } }, localStorage: { getItem: () => 'tok' }, console };
vm.createContext(ctx); vm.runInContext(src, ctx);
const run = c => vm.runInContext(c, ctx);
const d = { ok: true, canEdit: true, custom: false, editFrom: ['Đã xác nhận','Đang giao','Đã giao'], editTo: ['Đang giao','Đã giao','Hủy','Hoàn'],
  flow: { 'Đã xác nhận': ['Đang giao','Đã giao','Hủy'], 'Đang giao': ['Đã giao','Hoàn'], 'Đã giao': ['Hoàn'] } };
ctx.__d = d; run("_osf.d = __d; _osf.edges = _osfLoadEdges(__d);");
assert.strictEqual(run("_osfCheck()"), '', 'luồng mặc định hợp lệ');
// bỏ hết đường ra của Đang giao → lỗi
run("_osfToggle('Đang giao','Đã giao',false); _osfToggle('Đang giao','Hoàn',false);");
assert.ok(/Đang giao/.test(run("_osf.err")), 'phải báo Đang giao kẹt');
// vẽ thêm Đang giao → Hủy: hợp lệ lại
run("_osfToggle('Đang giao','Hủy',true);"); assert.strictEqual(run("_osf.err"), '');
// ô không cho phép bị bỏ qua (Mới không nằm trong editFrom; tự trỏ vào chính nó)
run("_osfToggle('Mới','Hủy',true); _osfToggle('Đã giao','Đã giao',true);");
assert.ok(!run("_osf.edges['Mới']") && !run("_osf.edges['Đã giao'].includes('Đã giao')"));
// mất đường tới Đã giao → lỗi
run("_osfToggle('Đã xác nhận','Đã giao',false);"); assert.ok(/Đã giao/.test(run("_osf.err")));
run("_osfToggle('Đã xác nhận','Đã giao',true);");
const p = JSON.parse(JSON.stringify(run("_osfPayload()")));
assert.deepStrictEqual(p['Đang giao'], ['Hủy'] , 'payload theo thứ tự editTo, đúng ô đã tick');
assert.deepStrictEqual(Object.keys(p), d.editFrom);
// HTML render không lỗi, khoá khi không phải admin
assert.ok(/checkbox/.test(run("_osfHtml()")));
d.canEdit = false; assert.ok(/disabled/.test(run("_osfHtml()")) && !/Lưu luồng/.test(run("_osfHtml()")));
console.log('test-order-flow-ui OK');
