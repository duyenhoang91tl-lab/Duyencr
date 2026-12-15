// Kiểm cổng "strings.xml bản Play phải khớp bảng dịch i18n/t_*.py" (gen_strings.py --verify) + PHÁ THỬ trên bản sao.
// NGUYÊN NHÂN GỐC cần có: 14/12/2026 bước nút nổi thêm 3 chuỗi thẳng vào strings.xml, không vào t_*.py → chạy gen_strings.py sẽ MẤT chúng, build đỏ (R.string không tồn tại).
const { execFileSync } = require('child_process'); const fs = require('fs'); const os = require('os'); const path = require('path');
const SRC = path.join(__dirname, '..', 'dành riêng viết tắt', 'android');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'i18n-')); const A = path.join(tmp, 'android');
fs.mkdirSync(path.join(A, 'app', 'src', 'main'), { recursive: true });
fs.cpSync(path.join(SRC, 'i18n'), path.join(A, 'i18n'), { recursive: true });
fs.cpSync(path.join(SRC, 'app', 'src', 'main', 'res'), path.join(A, 'app', 'src', 'main', 'res'), { recursive: true });
const run = (...a) => { try { execFileSync('python3', [path.join(A, 'i18n', 'gen_strings.py'), ...a], { stdio: 'pipe', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } }); return 0; } catch (e) { return e.status || 1; } };
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
const vi = path.join(A, 'app', 'src', 'main', 'res', 'values-vi', 'strings.xml'); const orig = fs.readFileSync(vi, 'utf8');
ok(run('--verify') === 0, 'repo thật: strings.xml khớp bảng dịch');
fs.writeFileSync(vi, orig.replace('</resources>', '    <string name="tay_sua">x</string>\n</resources>'));
ok(run('--verify') !== 0, 'phá thử 1: thêm chuỗi vào strings.xml bằng tay → phải ĐỎ');
fs.writeFileSync(vi, orig.replace(/ *<string name="close">.*<\/string>\n/, ''));
ok(run('--verify') !== 0, 'phá thử 2: xoá 1 chuỗi khỏi strings.xml → phải ĐỎ');
fs.writeFileSync(vi, orig.replace(/(<string name="close">)[^<]*/, '$1SUA'));
ok(run('--verify') !== 0, 'phá thử 3: sửa chữ 1 chuỗi bằng tay → phải ĐỎ');
run(); ok(run('--verify') === 0, 'sinh lại → khớp trở lại');
const t = path.join(A, 'i18n', 't_lang.py'); const tsrc = fs.readFileSync(t, 'utf8');
fs.writeFileSync(t, tsrc.replace("'vi': '🌐 Ngôn ngữ', ", ''));
ok(run('--check') !== 0, 'phá thử 4: bảng dịch thiếu 1 ngôn ngữ → --check phải ĐỎ');
fs.rmSync(tmp, { recursive: true, force: true });
if (fail) { console.log(fail + ' lỗi'); process.exit(1); } console.log('Tất cả đạt');
