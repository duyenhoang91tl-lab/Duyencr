// Báo cáo B mục 1 "Tổng kết cả công ty" = TOÀN CÔNG TY dù đang lọc Sale (Duyên 2026-12-09).
// Nguyên nhân gốc: backend lọc đơn theo sale ngay từ đầu → d.totalOrders/byTeamSale chỉ còn phần của các sale được chọn (vd preset "Phòng kinh doanh 26 sale" → 330 đơn).
// Cách sửa: khi ĐANG lọc Sale, loader tải thêm salesReportB với sale='' (dataBAll); mục 1 + bấm xem đơn (bAll/bTeam) đọc bản đó.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const load=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
const drill=fs.readFileSync(__dirname+'/../js/59-report-drill.js','utf8');
function fnSrc(src,n){const i=src.indexOf('function '+n+'(');assert(i>=0,'thieu '+n);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
// 1) Loader: bản toàn công ty CHỈ tải khi có lọc Sale, và luôn gửi sale rỗng
const b=load.slice(load.indexOf("_srState.dataBAll = null;"),load.indexOf("var dStoreB = await _pStoreB;"));
assert(/_needAllB = !!\(\(_srState\.bSale \|\| \[\]\)\.length && !_srState\.byCreator\)/.test(b),'chi tai them khi dang loc Sale');
assert(/sale: '', nguon:/.test(b)&&/storeCaseReport', \{[^}]*sale: ''/.test(b),'ban toan cong ty phai gui sale rong (ca salesReportB lan storeCaseReport)');
assert(/\.catch\(function\(\)\{ return null; \}\)/.test(b),'loi ban phu khong duoc lam hong B');
// 2) Render: thẻ + bảng Team của mục 1 đọc dAll_
const rb=fnSrc(load,'_srRenderB');
assert(/_srCloseRateKpiCard_\(dAll_\)/.test(rb)&&/dAll_\.byTeamSale/.test(rb),'muc 1 dung dAll_');
assert(!/fmt\(d\.totalOrders\)/.test(rb),'the So luong don khong con doc d (da loc Sale)');
// 3) Bấm xem đơn bAll/bTeam đọc dataBAll; kind khác (bSale...) vẫn đọc dataB
const ctx=vm.createContext({_srState:{dataB:{orders:[{giaTriSauGiam:1}]},dataBAll:{orders:[{giaTriSauGiam:1},{giaTriSauGiam:2},{giaTriSauGiam:3}]}}});
vm.runInContext(fnSrc(drill,'_srDrillSumPairs_')+fnSrc(drill,'_srDrillCompute_'),ctx);
const run=k=>vm.runInContext('_srDrillCompute_',ctx)(k,'');
assert.strictEqual(run('bAll').rows.length,3,'bAll doc dataBAll (3 don)');
assert.strictEqual(vm.runInContext('_srDrillCompute_',ctx)('bNguon','(chưa có nguồn)').rows.length,1,'bNguon van doc dataB (da loc)');
ctx._srState.dataBAll=null;assert.strictEqual(run('bAll').rows.length,1,'khong co dataBAll -> rơi về dataB');
console.log('TAT CA QUA');
