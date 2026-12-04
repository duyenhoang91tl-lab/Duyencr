// Test gom trùng viết tắt (js/57-viettat.js): _vtBase / _vtNextAbbr. Chạy: node tools/test-viettat-group.js
var fs = require('fs'), src = fs.readFileSync(__dirname + '/../js/57-viettat.js', 'utf8'), assert = require('assert');
function grab(name) { var m = src.match(new RegExp('^function ' + name + '\\(.*$', 'm')); assert(m, 'thiếu ' + name); return m[0]; }
var _vtSt = { list: [] };
eval(grab('_vtSameAbbr') + ';' + grab('_vtBase') + ';' + grab('_vtNextAbbr') + ';this.f={b:_vtBase,n:_vtNextAbbr,st:_vtSt};');
var f = this.f; f.st.list = [{ id: 1, abbr: 'tuitien' }];
assert.strictEqual(f.b('tuitien'), 'tuitien'); assert.strictEqual(f.b('tuitien12'), 'tuitien'); assert.strictEqual(f.b('123'), '123');
assert.strictEqual(f.n('tuitien'), 'tuitien1');
f.st.list.push({ id: 2, abbr: 'tuitien1' }, { id: 3, abbr: 'TuiTien2' });
assert.strictEqual(f.n('tuitien'), 'tuitien3'); assert.strictEqual(f.n('tuitien1'), 'tuitien3');
f.st.list = [{ id: 1, abbr: 'ch' }, { id: 2, abbr: 'ch2' }]; assert.strictEqual(f.n('ch'), 'ch1');   // lấp chỗ trống
console.log('OK: 6 ca gom trùng viết tắt');
