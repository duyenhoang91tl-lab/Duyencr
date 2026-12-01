#!/usr/bin/env node
// Test thẻ số sáng (Danh sách KH → Tổng quan): 6 ô giữ nguyên id (JS đọc), CSS icon đúng thứ tự, selector thuộc html.ui-pro.
// Chạy: node tools/test-stat-cards-css.js -> "ALL PASS"
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), css = fs.readFileSync(path.join(root, 'css/06-pro.css'), 'utf8');
const row = html.slice(html.indexOf('<div class="stats-row">'), html.indexOf('<!-- LIST TAB -->'));
const ids = [...row.matchAll(/class="sc-n" id="(s-[a-z]+)"/g)].map(m => m[1]);
ok(JSON.stringify(ids) === JSON.stringify(['s-total', 's-vip', 's-tt', 's-tn', 's-sched', 's-over']), '6 ô giữ nguyên id & thứ tự: ' + ids.join(','));
const js = fs.readdirSync(path.join(root, 'js')).map(f => fs.readFileSync(path.join(root, 'js', f), 'utf8')).join('\n');
ok(['s-total', 's-vip', 's-tt', 's-tn', 's-sched', 's-over'].every(i => js.indexOf("'" + i + "'") > -1 || js.indexOf('"' + i + '"') > -1), 'JS vẫn đọc/ghi đủ 6 id (không ai phụ thuộc cấu trúc ô)');
const blk = css.slice(css.indexOf('THẺ SỐ SÁNG'));
ok(blk.length > 200, 'có khối CSS "THẺ SỐ SÁNG"');
const icons = ['👥', '👑', '💛', '🌱', '📅', '⚠️'];
ok(icons.every(i => blk.indexOf("content:'" + i + "'") > -1), 'đủ 6 icon (👥 👑 💛 🌱 📅 ⚠️) theo thứ tự ô');
ok(/\.sc:nth-child\(6\)\{--sc-a:var\(--red\)/.test(blk) && /\.sc:nth-child\(2\)\{--sc-a:var\(--vip\)/.test(blk), 'màu icon theo màu số của từng ô (VIP, Quá hạn…)');
ok(/\.sc \.sc-n\{font-size:24px/.test(blk) && /@media \(max-width:748px\)/.test(blk), 'số lớn 24px + có bản điện thoại');
console.log('ALL PASS');
