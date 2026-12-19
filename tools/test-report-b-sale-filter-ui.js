#!/usr/bin/env node
// Giao diện Báo cáo B (Duyên 2026-12-17): lọc Sale không ra → banner nêu rõ + gợi ý tên gần giống bấm để lọc lại; công tắc admin "Hiện cả sale/kênh đã ẩn" gửi showHidden.
// Chạy: node tools/test-report-b-sale-filter-ui.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL:', m); } else console.log('ok  :', m); };
const j11 = rd('js/11-fn-srload.js'), j13 = rd('js/13-fn-bpseedofficialonlinetemplate.js'), j16 = rd('js/16-main-currentuser.js');
function fnSrc(src, name) { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('khong thay ' + name); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && !--d) return src.slice(i, k + 1); } }
const applied = [], state = { bSale: [] };
const f = new Function('esc', '_srState', '_srApply', fnSrc(j11, '_srSaleFilterEmptyHtml_') + '\n' + fnSrc(j11, '_srPickSaleB_') + '\nreturn {h:_srSaleFilterEmptyHtml_, pick:_srPickSaleB_};')(x => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), state, () => applied.push(state.bSale.slice()));
ok(f.h(null) === '' && f.h({}) === '' && f.h({ saleFilterInfo: { matchedOrders: 3, asked: ['a'] } }) === '', 'không lọc Sale / lọc có đơn: KHÔNG hiện banner');
let h = f.h({ saleFilterInfo: { matchedOrders: 0, asked: ['hoangkieu97'], similar: ['hoangkieu1997', "o'brien"], scanned: 40 } });
ok(/hoangkieu97/.test(h) && /Có phải ý bạn là/.test(h) && /hoangkieu1997/.test(h), 'lọc không ra: nêu tên đã lọc + gợi ý tên gần giống');
ok(/onclick="_srPickSaleB_\('hoangkieu1997'\)"/.test(h) && /_srPickSaleB_\('o\\'brien'\)/.test(h), 'gợi ý bấm được, tên có dấu nháy đơn được thoát đúng');
f.pick('hoangkieu1997'); ok(applied.length === 1 && applied[0].join() === 'hoangkieu1997', 'bấm gợi ý → đặt bộ lọc Sale + lọc lại');
h = f.h({ saleFilterInfo: { matchedOrders: 0, asked: ['khongcoai'], similar: [], scanned: 40 } });
ok(/đã quét 40 tên/.test(h) && !/Có phải ý bạn là/.test(h), 'không có tên gần giống: báo đã quét bao nhiêu tên, không gợi ý bừa');
h = f.h({ saleFilterInfo: { matchedOrders: 0, asked: ['<img src=x>'], similar: [], scanned: 1 } }); ok(!/<img/.test(h), 'tên người dùng gõ được escape');
ok((j11.match(/showHidden: _srState\.bShowHidden \? '1' : ''/g) || []).length === 2, 'cả 2 request salesReportB chính gửi showHidden theo công tắc');
ok(/_srIsAdmin\(\)\) cats\.push\(\{ key:'showHidden'[^}]*type:'toggle'[^}]*stateKey:'bShowHidden'/.test(j13), 'công tắc "Hiện cả sale/kênh đã ẩn" chỉ cho admin, nhóm Báo cáo B');
ok(/bShowHidden: false/.test(j16), 'trạng thái mặc định TẮT');
ok(/_srSaleFilterEmptyHtml_\(d\) : ''\) \+ _srPosAdjustBannerHtml_/.test(j11), 'banner nằm đầu Báo cáo B');
console.log(fail ? ('\n' + fail + ' FAIL') : '\nALL PASS'); process.exit(fail ? 1 : 0);
