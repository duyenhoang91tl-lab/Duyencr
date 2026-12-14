// Test (2026-12-13): tên dòng đơn mẫu gửi khách (giaDesc trong viettat.html) — bỏ "(mặc định)", không lặp chất liệu đã có trong tên.
// Chạy: node tools/test-viettat-gia-desc.js (không cần jsdom)
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/../viettat.html', 'utf8');
eval(src.match(/function fold\(s\).*\n/)[0] + src.match(/function giaDesc\(it\) \{[\s\S]*?\n\}\n/)[0] + ';globalThis.D = giaDesc');
let bad = 0; const eq = (it, want, t) => { const g = D(it); if (g !== want) { bad++; console.log('FAIL', t, '\n  được: ' + g + '\n  muốn: ' + want); } else console.log('ok  ', t); };
eq({ name: 'Mặt cổ túi tiền truyền thống vàng 10k (mặc định)', note: '' }, 'Mặt cổ túi tiền truyền thống vàng 10k', 'bỏ "(mặc định)" ở tên');
eq({ name: 'Dây chuyền mẫu v vàng 10k', note: 'Vàng 10k · Size 1' }, 'Dây chuyền mẫu v vàng 10k', 'chất liệu đã có trong tên → không lặp "vàng 10k vàng 10k"; size ẩn');
eq({ name: 'Nhẫn kim cát', note: 'Vàng 10k · Size 10 · Đá Thạch anh' }, 'Nhẫn kim cát vàng 10k đá thạch anh', 'tên không có chất liệu → thêm chất liệu + đá, size ẩn');
eq({ name: 'Trang sức Vòng bạc', note: 'Bạc · mặc định' }, 'Vòng bạc', 'đoạn "mặc định" riêng bị bỏ; "Bạc" đã có trong tên');
eq({ name: 'Chuỗi lam thủy', note: 'Vàng 10k · 1 vòng đơn', sz: '1 vòng đơn' }, 'Chuỗi lam thủy vàng 10k', 'size không có chữ "size" (it.sz) vẫn ẩn');
eq({ name: 'Dây chuyền vàng 10k size 1', note: '' }, 'Dây chuyền vàng 10k', 'chữ "size N" nằm ngay trong tên cũng ẩn');
eq({ name: 'Lắc chỉ đỏ', note: '' }, 'Lắc chỉ đỏ', 'không note → giữ nguyên tên');
console.log(bad ? '\n' + bad + ' LỖI' : '\nĐẠT'); process.exit(bad ? 1 : 0);
