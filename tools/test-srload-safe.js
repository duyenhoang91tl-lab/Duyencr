#!/usr/bin/env node
// Test vo an toan _srLoad (js/11): loi bat ky khi tai bao cao khong de loading ket "quay tit". Chay: node tools/test-srload-safe.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'js', '11-fn-srload.js'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const i = src.indexOf('async function _srLoad(useCache){'); let d = 0, j = src.indexOf('{', i), e = j; for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (d === 0) { e = k; break; } } }
const wrapper = src.slice(i, e + 1);
let rendered = 0; const ctx = { console: { error() {} }, _srState: { loading: true, lastFetchError: '' }, renderSalesReportTab: () => { rendered++; } };
vm.createContext(ctx); vm.runInContext(wrapper, ctx);
(async () => {
  ctx._srLoadInner_ = async () => { throw new Error('Cannot read properties of undefined (reading "map")'); };
  await vm.runInContext('_srLoad(true)', ctx);
  ok(ctx._srState.loading === false && /Báo cáo gặp lỗi khi xử lý dữ liệu: Cannot read/.test(ctx._srState.lastFetchError) && rendered === 1, 'loi bat ky: tat loading, hien thong bao loi, ve lai man hinh (khong quay mai)');
  ctx._srLoadInner_ = async () => { ctx._srState.loading = false; }; ctx._srState.lastFetchError = ''; rendered = 0;
  await vm.runInContext('_srLoad(true)', ctx);
  ok(ctx._srState.lastFetchError === '' && rendered === 0, 'khong loi: khong dong cham gi them');
  ctx._srLoadInner_ = async () => { throw new Error('x'); }; ctx.renderSalesReportTab = () => { throw new Error('ve loi'); };
  let thrown = false; try { await vm.runInContext('_srLoad(true)', ctx); } catch (e2) { thrown = true; }
  ok(!thrown && ctx._srState.loading === false, 'ngay ca khi ve lai cung loi: khong nem tiep, van tat loading');
  console.log(bad ? bad + ' LOI' : 'DAT'); process.exit(bad ? 1 : 0);
})();
