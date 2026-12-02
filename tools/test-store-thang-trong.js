// Test: dong trang tinh cua hang trong cot Thang -> lay thang dong phia tren (Duyen 2026-12-02). Chay: node tools/test-store-thang-trong.js
const fs=require('fs'),assert=require('assert');
const src=process.env.GAS_SRC?fs.readFileSync(process.env.GAS_SRC,'utf8'):fs.readFileSync(__dirname+'/../gas_v13.js','utf8');
const i0=src.indexOf('  var lastThang = \'\';'), i1=src.indexOf('  // Chat luong du lieu tren TOAN trang tinh');
assert(i0>0&&i1>i0);
const run=rows=>{ const sheet={rows}; new Function('sheet',src.slice(i0,i1).replace(/\n\s*\/\/[^\n]*/g,''))(sheet); return sheet.rows; };
const rows=[{row:102,thang:11,ngayHen:29},{row:103,thang:11,ngayHen:29},{row:104,thang:'',ngayHen:21},{row:107,thang:'',ngayHen:7},{row:109,thang:'',ngayHen:'',ngayDen:''}];
const o=run(rows);
assert.strictEqual(o[2].thang,'11'); assert(o[2].thangSuy);
assert.strictEqual(o[3].thang,'11');
assert.strictEqual(o[4].thang,'', 'dong trong han khong gan thang'); assert(!o[4].thangSuy);
assert(!o[0].thangSuy,'dong co thang khong bi gan co');
assert.strictEqual(run([{row:1,thang:'',ngayHen:5}])[0].thang,'', 'chua co dong tren co thang thi khong doan');
console.log('OK test-store-thang-trong');
