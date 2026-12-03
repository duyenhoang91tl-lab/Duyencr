#!/usr/bin/env node
// Chan LOI "xoa nham ham cua phien khac" (su co 01/12: commit 16788581 mat 12 ham GAS vi thay ca KHOI van ban giua 2 dau moc).
// Dung: node tools/check-lost-functions.js [ref=origin/main] [file=gas_v13.js]  -> thoat 1 neu file hien tai THIEU ham co o ref.
// Co chu y bo ham: ALLOW=tenHam1,tenHam2 node tools/check-lost-functions.js
// Chay TRUOC khi commit/push (sau git fetch) khi sua gas_v13.js bang script thay the van ban.
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
function names(src) { const out = new Set(); const re = /^function (\w+)\(/gm; let m; while ((m = re.exec(src))) out.add(m[1]); return out; }
function lostFunctions(oldSrc, newSrc, allow) {
  const a = names(oldSrc), b = names(newSrc), al = new Set(allow || []);
  return [...a].filter(n => !b.has(n) && !al.has(n)).sort();
}
module.exports = { names, lostFunctions };
if (require.main === module) {
  const ref = process.argv[2] || 'origin/main', file = process.argv[3] || 'gas_v13.js';
  const root = path.join(__dirname, '..');
  let oldSrc;
  try { oldSrc = execFileSync('git', ['show', ref + ':' + file], { cwd: root, maxBuffer: 1 << 28 }).toString('utf8'); }
  catch (e) { console.error('Khong doc duoc ' + ref + ':' + file + ' (chay git fetch truoc?)'); process.exit(2); }
  const lost = lostFunctions(oldSrc, fs.readFileSync(path.join(root, file), 'utf8'), (process.env.ALLOW || '').split(',').filter(Boolean));
  if (lost.length) { console.error('MAT ' + lost.length + ' ham so voi ' + ref + ': ' + lost.join(', ') + '\nNeu CO CHU Y xoa: ALLOW=' + lost.join(',') + ' node tools/check-lost-functions.js'); process.exit(1); }
  console.log('OK: khong mat ham nao so voi ' + ref + ' (' + names(oldSrc).size + ' ham).');
}
