#!/usr/bin/env node
// Test CẢNH BÁO TỪ CẤM ở extension Pancake + Zalo: GAS (callAI_) trả bannedHits/rewritten → background chuyển tiếp → giao diện hiện cảnh báo.
// Chạy: node tools/test-banned-hits-ui.js → "ALL BANNED-HITS-UI TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } else console.log('ok   ' + m); };
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const bg = rd('extension-pancake/pancake-background.js'), pk = rd('extension-pancake/pancake-content.js'), zl = rd('extension-zalo/zalo-content.js');
const fn = (s, n, pre) => { const i = s.indexOf((pre || '') + 'function ' + n + '('); if (i < 0) throw new Error('thiếu ' + n); let d = 0; for (let k = s.indexOf('{', i); k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}' && --d === 0) return s.slice(i, k + 1); } };

// ── 1) hàm cảnh báo (cả 2 extension) với DOM giả ──
function dom() { const mk = () => ({ style: {}, className: '', textContent: '', children: [], appendChild(c) { this.children.push(c); return c; } }); return { document: { createElement: mk }, addEl: (p, t, props) => { const e = mk(); Object.assign(e, props || {}); if (props && props.style) { e.style = props.style; } p.children.push(e); return e; } }; }
function load(src, hasAddEl) { const d = dom(), c = vm.createContext({ document: d.document, addEl: d.addEl, console }); vm.runInContext(fn(src, 'bannedNote_') + '\n' + fn(src, 'appendBannedNote_'), c); return { c, root: () => ({ style: {}, children: [], appendChild(x) { this.children.push(x); return x; } }) }; }
[['Pancake', pk], ['Zalo', zl]].forEach(([name, src]) => {
  const L = load(src), N = (d) => JSON.parse(vm.runInContext('JSON.stringify(bannedNote_(' + JSON.stringify(d) + '))', L.c));
  let n = N({ bannedHits: ['chữa khỏi', 'cam kết'] }); ok(n && n.warn === true && n.text.includes('chữa khỏi, cam kết') && /hãy sửa trước khi gửi/.test(n.text), name + ': còn từ cấm → cảnh báo, liệt kê đủ từ');
  n = N({ rewritten: true }); ok(n && n.warn === false && /tự viết lại/.test(n.text), name + ': chỉ rewritten → thông báo nhẹ (không đỏ)');
  n = N({ bannedHits: ['x'], rewritten: true }); ok(n.warn === true, name + ': vừa rewritten vừa còn sót → ưu tiên CẢNH BÁO');
  ['null', '{}', '{"bannedHits":[]}', '{"bannedHits":"cam kết"}', '{"bannedHits":null,"rewritten":false}'].forEach(j => ok(N(JSON.parse(j)) === null, name + ': không cờ / cờ hỏng → không hiện gì: ' + j));
  const root = L.root(); vm.runInContext('appendBannedNote_', L.c)(root, { bannedHits: ['cam kết'] });
  ok(root.children.length === 1 && /cam kết/.test(root.children[0].textContent) && /#b91c1c/.test(String(root.children[0].style.cssText || root.children[0].style)), name + ': appendBannedNote_ thêm đúng 1 khối đỏ');
  const r2 = L.root(); vm.runInContext('appendBannedNote_', L.c)(r2, { text: 'sạch' }); ok(r2.children.length === 0, name + ': câu sạch → không thêm gì');
});

// ── 2) background Pancake chuyển tiếp cờ (chạy thật) ──
{ const c = vm.createContext({ console, AI_DIRECT_PROVIDERS: { gemini: {} }, DEFAULT_SETTINGS: { gasUrl: 'u' }, chrome: { storage: { sync: { get: async () => ({}) } } }, buildPrompt: () => 'P', _callAiDirect_: async () => ({ text: 'direct', provider: 'Gemini (key riêng)' }) });
  c.callAiWithRetry_ = async () => c.__resp;
  vm.runInContext(fn(bg, 'callAI_', 'async ') + '\n' + fn(bg, 'handleFetchSuggestion', 'async '), c);
  const run = async (resp, cfg) => { c.__resp = resp; return JSON.parse(JSON.stringify(await vm.runInContext('callAI_', c)(cfg || { gasUrl: 'u' }, 'p', false))); };
  (async () => {
    let r = await run({ text: 'a', provider: 'G', bannedHits: ['cam kết'], rewritten: true });
    ok(r.text === 'a' && JSON.stringify(r.bannedHits) === '["cam kết"]' && r.rewritten === true, 'callAI_ giữ lại bannedHits + rewritten từ GAS');
    r = await run({ text: 'a', provider: 'G' }); ok(r.bannedHits === null && r.rewritten === false, 'GAS không trả cờ → null/false (không văng)');
    r = await run({ text: 'a', bannedHits: [] }); ok(r.bannedHits === null, 'bannedHits rỗng → null');
    r = await run({ text: 'a', bannedHits: 'x' }); ok(r.bannedHits === null, 'bannedHits sai kiểu → null');
    r = await run({ text: 'x' }, { aiProvider: 'gemini', aiApiKey: 'k' }); ok(r.text === 'direct' && !r.bannedHits, 'AI riêng (gọi thẳng nhà cung cấp, không qua GAS) → không có cờ');
    c.__resp = { text: ' hi ', provider: 'G', bannedHits: ['chữa khỏi'], rewritten: false };
    const h = JSON.parse(JSON.stringify(await vm.runInContext('handleFetchSuggestion', c)({})));
    ok(h.suggestion === 'hi' && JSON.stringify(h.bannedHits) === '["chữa khỏi"]', 'FETCH_SUGGESTION (trả lời khách) chuyển cờ về content.js');
    // ── 3) điểm nối trong giao diện ──
    const flagsInReturns = (bg.match(/bannedHits: Array\.isArray\(data\.bannedHits\)/g) || []).length;
    ok(flagsInReturns === 4, 'background: 4 nơi trả kết quả AI đều kèm cờ (callAI_, gợi ý, mở đầu, follow-up) — thấy ' + flagsInReturns);
    ok(/setStatus\(statusMsg\);\n\s*appendBannedNote_\(box, data\);/.test(pk), 'Pancake: renderSuggestions hiện cảnh báo ngay sau dòng trạng thái');
    ok(/appendBannedNote_\(box, r\);[^\n]*\n\s*box\.appendChild\(ta\);/.test(pk), 'Pancake: 3 câu mở đầu — cảnh báo nằm trên ô sửa từng câu');
    ok(/renderSuggestions\(\{ suggestions: \[resp\.data\.suggestion\], provider: resp\.data\.provider, bannedHits: resp\.data\.bannedHits, rewritten: resp\.data\.rewritten \}\)/.test(pk), 'Pancake: soạn follow-up cũng truyền cờ');
    ok(/bannedHits: data\.bannedHits, rewritten: data\.rewritten \}\);/.test(zl) && /appendBannedNote_\(box, r\);[^\n]*\n\s*const ta = addEl\(box,'textarea',\{rows:3\}\);/.test(zl), 'Zalo: 3 câu mở đầu truyền cờ + hiện cảnh báo trên ô sửa');
    ok(/zai-section-label',textContent:'💡 Gợi ý — sửa nếu cần rồi copy\/lưu'\}\);\n\s*appendBannedNote_\(sug, data\);/.test(zl), 'Zalo: gợi ý phản hồi hiện cảnh báo dưới tiêu đề');
    console.log('\nALL BANNED-HITS-UI TESTS PASSED');
  })().catch(e => { console.error('FAIL (ngoại lệ): ' + e.message); process.exit(1); });
}
