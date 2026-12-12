// Test: Viết tắt (js/57) — (1) nút "Chọn thư mục" cho tin chưa phân nhóm + lưu; (2) ô "Tìm theo" (tất cả/nội dung/chủ đề/thư mục/mã). Duyên 2026-12-10.
const fs = require('fs'), vm = require('vm');
const js57 = fs.readFileSync('js/57-viettat.js', 'utf8'), html = fs.readFileSync('index.html', 'utf8'), js20 = fs.readFileSync('js/20-loadaiexamples.js', 'utf8');
function fn(src, name){ const m = src.match(new RegExp('(?:async )?function ' + name + '\\s*\\(')); const i = m.index; let j = src.indexOf('{', i), d = 0; for (let k = j; k < src.length; k++){ if (src[k] == '{') d++; else if (src[k] == '}'){ d--; if (!d) return src.slice(i, k + 1); } } }
let fail = 0; function ok(c, m){ if (!c){ fail++; console.log('FAIL', m); } else console.log('ok  ', m); }
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const mkCtx = list => { const posts = [], toasts = []; const ctx = { _vtSt: { list, canTeam: false }, _vtEsc: esc, _vtNP: n => String(n || '').split(/[\/\\>]+/).map(x => x.trim()).filter(Boolean).join('/'),
  _vtCanEdit: s => s.fromTpl ? false : (s.scope === 'team' ? ctx._vtSt.canTeam : true), gsUrl: 'https://x/exec', toast: m => toasts.push(m), alert: m => toasts.push('ALERT ' + m), loadVietTat: () => {}, vtRender: () => { ctx.rendered = (ctx.rendered || 0) + 1; },
  fetch: async (u, o) => { posts.push(JSON.parse(o.body)); return { json: async () => ({ ok: true }) }; } }; vm.createContext(ctx); vm.runInContext(fn(js57, '_vtAsBtn') + '\n' + fn(js57, 'vtAssignNhom'), ctx); return { ctx, posts, toasts }; };
const A = { id: 'a', abbr: '1Tour3', keyword: 'Tour', nhom: '', scope: 'me', options: ['x'], images: [], audios: [] };
let t = mkCtx([A]);
ok(/data-vtas="open" data-id="a"/.test(t.ctx._vtAsBtn(A)) && /Chọn thư mục/.test(t.ctx._vtAsBtn(A)), 'tin cá nhân chưa phân nhóm → có nút "Chọn thư mục"');
ok(t.ctx._vtAsBtn({ ...A, nhom: 'Khuyến mãi' }) === '', 'đã có thư mục → KHÔNG có nút');
ok(t.ctx._vtAsBtn({ ...A, fromTpl: true }) === '', 'mục lấy từ Mẫu tin (fromTpl) → KHÔNG có nút (sửa ở Quản lý mẫu)');
ok(t.ctx._vtAsBtn({ ...A, scope: 'team' }) === '', 'mục Chung mà không phải admin → KHÔNG có nút');
t.ctx._vtSt.canTeam = true; ok(/data-vtas="open"/.test(t.ctx._vtAsBtn({ ...A, scope: 'team' })), 'admin → có nút cho mục Chung');
(async () => {
  await t.ctx.vtAssignNhom('a', 'Khuyến mãi/Tết');
  const sn = t.posts[0] && t.posts[0].snippet;
  ok(t.posts.length === 1 && t.posts[0].action === 'saveVietTat' && sn.id === 'a' && sn.nhom === 'Khuyến mãi/Tết' && sn.abbr === '1Tour3' && JSON.stringify(sn.options) === '["x"]' && sn.keyword === 'Tour', 'chọn thư mục → gửi saveVietTat đủ trường (mã, từ khoá, nội dung giữ nguyên, chỉ đổi nhom)');
  ok(A.nhom === 'Khuyến mãi/Tết' && t.ctx.rendered === 1, 'cập nhật ngay trên màn (nhom đổi + vẽ lại) không chờ tải lại');
  const t2 = mkCtx([{ ...A, fromTpl: true }]); await t2.ctx.vtAssignNhom('a', 'X');
  ok(t2.posts.length === 0 && /không sửa được/.test(t2.toasts[0] || ''), 'mục không sửa được → KHÔNG gọi server');
  const t3 = mkCtx([{ id: 'a', abbr: '1Tour3', keyword: 'Tour', nhom: '', scope: 'me', options: ['x'], images: [], audios: [] }]); t3.ctx.fetch = async () => ({ json: async () => ({ error: 'Lỗi gì đó' }) }); await t3.ctx.vtAssignNhom('a', 'X');
  ok(t3.ctx._vtSt.list[0].nhom === '' && /ALERT Lỗi/.test(t3.toasts[0]), 'server báo lỗi → KHÔNG đổi nhom trên màn, báo lỗi');
  // ---- tìm theo loại (đọc đúng bộ lọc trong vtRender)
  const flt = js57.match(/var by = \(document\.getElementById\('vt-search-by'\)[\s\S]*?indexOf\(q\) >= 0;/);
  ok(!!flt, 'vtRender có bộ lọc theo loại tìm (vt-search-by)');
  const mk = (kw, nhom, opt, abbr) => ({ abbr, keyword: kw, nhom, options: [opt], images: [], audios: [] });
  const items = [mk('Tour', '', 'Em đeo tour 10 năm', '1Tour3'), mk('Tour', '', 'Vật phẩm độc đáo', '1Tour4'), mk('khuyen mai', 'Khuyến mãi', 'Chương trình tháng 12', 'ckm')];
  const run = (by, q) => { const cx = { document: { getElementById: id => id === 'vt-search-by' ? { value: by } : null }, _vtFold: s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase().trim(), q: '' };
    cx.q = cx._vtFold(q); vm.createContext(cx); return items.filter(s => { cx.s = s; return vm.runInContext('(function(){' + flt[0].replace(/return (_vtFold)/, 'return $1') + '})()', Object.assign(cx, { s })); }).map(s => s.abbr); };
  const wrap = (by, q) => { const cx = { document: { getElementById: id => id === 'vt-search-by' ? { value: by } : null }, _vtFold: s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase().trim() }; cx.q = cx._vtFold(q); vm.createContext(cx);
    return items.filter(s => { cx.s = s; return vm.runInContext('(function(s,q){ ' + flt[0] + ' })(s,q)', cx); }).map(s => s.abbr); };
  ok(JSON.stringify(wrap('', 'tour')) === '["1Tour3","1Tour4"]', 'không chọn loại (tất cả): "tour" ra cả 2 mục có chữ tour ở mã/chủ đề/nội dung');
  ok(JSON.stringify(wrap('content', 'tour')) === '["1Tour3"]', 'theo Nội dung: chỉ mục có "tour" trong nội dung');
  ok(JSON.stringify(wrap('topic', 'tour')) === '["1Tour3","1Tour4"]', 'theo Chủ đề: theo từ khoá');
  ok(JSON.stringify(wrap('folder', 'khuyen')) === '["ckm"]', 'theo Thư mục: "khuyen" khớp "Khuyến mãi" (không dấu)');
  ok(JSON.stringify(wrap('code', 'ckm')) === '["ckm"]', 'theo Mã viết tắt');
  ok(!/id="vt-search-by"[^>]*>\s*<option value="">🔎 Tìm: tất cả/.test(html) === false && /<option value="content">/.test(html) && /<option value="topic">/.test(html) && /<option value="folder">/.test(html) && /<option value="code">/.test(html), 'index.html: ô "Tìm theo" mặc định "tất cả" + nội dung/chủ đề/thư mục/mã');
  ok(/var by = document\.getElementById\('vt-search-by'\); if \(by\) by\.value = abbr \? 'code' : '';/.test(js20), 'nút "Mở Viết tắt" của form mẫu tin chuyển sang tìm theo Mã');
  console.log(fail ? fail + ' lỗi' : 'TẤT CẢ OK'); process.exit(fail ? 1 : 0);
})();
