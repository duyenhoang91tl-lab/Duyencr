// Trung tâm mẫu ở tab Zalo AI: 4 tab con ẩn/hiện khối, form tạo mẫu 3 thẻ, kiểm tra từ cấm khi gõ, tự lấy tiêu đề.
// Chạy: npm i --no-save jsdom@24 && node tools/test-tplhub-ui.js
const { JSDOM, VirtualConsole } = require('jsdom'), path = require('path');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const vc = new VirtualConsole(), errs = []; vc.on('jsdomError', e => errs.push(String(e.message).slice(0, 140)));
JSDOM.fromFile(path.join(__dirname, '..', 'index.html'), { runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) { const m = {}; try { Object.defineProperty(w, 'localStorage', { configurable: true, value: { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, clear: () => { for (const k in m) delete m[k]; } } }); } catch (e) {} w.fetch = () => Promise.reject(new Error('offline')); } }).then(dom => setTimeout(() => {
  const w = dom.window, d = w.document, vis = n => [...d.querySelectorAll('.tplhub-pane')].filter(p => p.style.display !== 'none').map(p => p.dataset.pane).join();
  const pn = [...d.querySelectorAll('.tplhub-pane')].map(p => p.dataset.pane).sort().join();
  const sub = () => d.getElementById('tplhub-sub').style.display;
  ok(pn === 'ai,suggest,tpl,vt', '4 khối vẫn có nhãn pane: ' + pn);
  ok(typeof w.tplHubShow === 'function' && d.querySelectorAll('#tplhub-nav button').length === 3, 'thanh chính còn 3 mục (Gợi ý · Mẫu tin & viết tắt · AI đã học)');
  ok(/Mẫu tin & viết tắt/.test(d.querySelector('#tplhub-nav [data-pane=lib]').textContent), 'có MỘT mục "Mẫu tin & viết tắt"');
  ok(vis() === 'suggest' && sub() === 'none', 'mặc định chỉ hiện Gợi ý nhanh, chưa hiện công tắc con (hiện: ' + vis() + ')');
  w.tplHubShow('lib'); ok(vis() === 'vt' && sub() !== 'none' && d.querySelector('#tplhub-nav button.on').dataset.pane === 'lib', 'bấm mục gộp → hiện danh sách viết tắt + công tắc con');
  w.tplHubShow('tpl'); ok(vis() === 'tpl' && d.querySelector('#tplhub-sub button.on').dataset.sub === 'tpl' && d.querySelector('#tplhub-nav button.on').dataset.pane === 'lib', 'công tắc con → Quản lý & duyệt mẫu, nút chính vẫn là mục gộp');
  ok(w.localStorage.getItem('ome_tplhub_pane') === 'lib' && w.localStorage.getItem('ome_tplhub_sub') === 'tpl', 'nhớ mục gộp và khối con vừa dùng');
  w.tplHubShow('ai'); ok(vis() === 'ai' && sub() === 'none', 'sang AI đã học → ẩn công tắc con');
  w.tplHubShow('lib'); ok(vis() === 'tpl', 'quay lại mục gộp → nhớ khối con (Quản lý & duyệt mẫu)');
  w.tplHubShow('vt'); ok(vis() === 'vt', "tplHubShow('vt') cũ vẫn mở đúng khối Viết tắt");
  w.tplHubShow('xyz'); ok(vis() === 'suggest', 'tên lạ → về Gợi ý nhanh');
  // id cũ còn nguyên
  ['mt-form-wrap','mt-f-id','mt-f-title','mt-f-product','mt-f-group','mt-f-topic','mt-f-tags','mt-f-abbr-info','mt-f-content','mt-f-imgs','mt-f-img-previews','mt-f-img-btn','mt-f-img-status','mt-f-save-btn','mt-form-hint','mt-list','mt-suggest','mt-bulk','mt-search','mt-status-filter','mt-group-filter','vt-section','vt-list'].forEach(id => { if (!d.getElementById(id)) { bad++; console.log('FAIL thiếu id', id); } });
  ok(!!d.getElementById('mt-f-more') && !!d.getElementById('mt-f-live'), 'có thẻ ③ tuỳ chọn thêm + dòng kiểm tra');
  // từ cấm
  w.eval("_mtBanned=[{tuCam:'cam kết',thayThe:'đồng hành'},{tuCam:'lộc',thayThe:''},{tuCam:'tài lộc',thayThe:'thành quả'}]");
  const hs = t => w.mtBannedHits_(t).map(h => h.w).join('|');
  ok(hs('Em cam kết chất lượng') === 'cam kết', 'bắt "cam kết"');
  ok(hs('Chị lọc nước, block, lốc xoáy') === '', '"lộc" không bắt nhầm lọc/lốc/block');
  ok(hs('Mang đến lộc cho chị.') === 'lộc', '"lộc" đứng riêng thì bắt');
  ok(hs('Thu hút tài lộc nhé') === 'tài lộc', 'cụm "tài lộc" bắt cả cụm, không bắt thêm "lộc" lẻ');
  const ta = d.getElementById('mt-f-content'); ta.value = 'Em cam kết giữ tài lộc.\nCảm ơn chị'; w.mtLiveCheck();
  ok(/Có 2 từ cấm/.test(d.getElementById('mt-f-live').textContent), 'dòng kiểm tra báo 2 từ cấm');
  w.mtFixBanned(0); ok(/Em đồng hành giữ tài lộc/.test(ta.value), 'bấm chip → thay "cam kết" bằng từ thay thế');
  ok(/Có 1 từ cấm/.test(d.getElementById('mt-f-live').textContent), 'còn 1 từ cấm sau khi thay');
  w.mtFixBanned(0); ok(/giữ thành quả/.test(ta.value) && /không có từ cấm/.test(d.getElementById('mt-f-live').textContent), 'thay nốt → sạch');
  // tiêu đề tự động
  d.getElementById('mt-f-title').value = ''; ta.value = '   ✨ Dạ em gửi chị bảng giá nhẫn Kim\nDòng 2';
  ok(w.mtAutoTitle() === 'Dạ em gửi chị bảng giá nhẫn Kim', 'tiêu đề lấy từ dòng đầu, bỏ ký hiệu đầu dòng: ' + d.getElementById('mt-f-title').value);
  d.getElementById('mt-f-title').value = 'Của tôi'; ok(w.mtAutoTitle() === 'Của tôi', 'đã có tiêu đề thì không đè');
  // mở form sửa: thẻ ③ tự mở khi mẫu có viết tắt
  w.eval("_msgTemplates=[{id:'t1',title:'A',content:'x',tags:'',abbr:'ck',images:[],product:'',topic:'',nhom:''}]; _msgTplGroups=[]");
  w.openMsgTemplateForm('t1'); ok(d.getElementById('mt-f-more').open === true, 'sửa mẫu có viết tắt → mở thẻ ③');
  w.openMsgTemplateForm(); ok(d.getElementById('mt-f-more').open === false && d.getElementById('mt-f-title').value === '', 'mẫu mới → thẻ ③ đóng, form trống');
  // công tắc gõ tắt trên CRM: mặc định TẮT
  ok(w.vtCrmOn() === false && d.getElementById('vt-crm-on').checked === false, 'gõ tắt CRM mặc định TẮT');
  w.vtCrmSet(true); ok(w.vtCrmOn() === true && d.getElementById('vt-crm-on').checked, 'bật công tắc → vtCrmOn true');
  w.vtCrmSet(false); ok(w.vtCrmOn() === false, 'tắt lại');
  const real = errs.filter(m => !/Could not load script|Could not load link|xlsx|ENOTFOUND|EAI_AGAIN|fetch|Not implemented/i.test(m));
  ok(real.length === 0, 'không lỗi JS khi nạp trang ' + JSON.stringify(real.slice(0, 3)));
  console.log(bad ? 'CÓ LỖI ' + bad : 'TẤT CẢ OK'); process.exit(bad ? 1 : 0);
}, 3500));
