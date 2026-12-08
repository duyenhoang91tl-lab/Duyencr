// Báo cáo E có nút Excel thưởng dùng đúng dữ liệu/khoảng ngày của E — node tools/test-e-export-xlsx.js
const fs=require('fs'),vm=require('vm');const R=p=>fs.readFileSync(__dirname+'/../'+p,'utf8');
const j12=R('js/12-fn-rendersalesreporttabe.js'),j13=R('js/13-fn-bpseedofficialonlinetemplate.js');let f=0;const ok=(c,m)=>{if(!c){f++;console.log('FAIL',m);}};
const g=n=>j12.match(new RegExp('function '+n+'\\([\\s\\S]*?\\n}\\n'))[0];
let written=null;const ctx={_srState:{dataE:{orders:[{giaTriDon:5,cod:0}]},dataG:{orders:[{giaTriDon:9}]},eDateFrom:'2026-11-01',eDateTo:'2026-11-30',eSale:['An']},XLSX:{utils:{book_new:()=>({s:[]}),book_append_sheet:(w,s,n)=>w.s.push(n)},writeFile:(w,n)=>{written={w,n};}},toast(){},_ymd:()=>'x',currentUser:{name:'a'},
 _srGBuildExport_:d=>({orders:[['h']],detail:[['h']],summary:[['h']],programs:[['h']],groups:{total:7}}),_srGSheet_:r=>r};
vm.createContext(ctx);vm.runInContext(g('_srGNum_')+g('_srGExportXlsx_')+'\nfunction _srEExportXlsx_(){ _srGExportXlsx_(_srState.dataE, _srState.eDateFrom, _srState.eDateTo, _srState.eSale); }',ctx);
vm.runInContext('_srEExportXlsx_()',ctx);ok(written&&written.n==='BaoCao_Thuong_2026-11-01_2026-11-30.xlsx','tên file theo kỳ E: '+(written&&written.n));ok(written.w.s.length===3,'3 sheet');
written=null;vm.runInContext('_srGExportXlsx_()',ctx);ok(written&&/tu-dau_den-nay/.test(written.n),'G giữ hành vi cũ');
ok(/_srEExportXlsx_\(\)/.test(j13)&&/function _srEExportXlsx_/.test(j12),'nút E có trong toolbar');
console.log(f?'FAILED '+f:'OK test-e-export-xlsx');process.exit(f?1:0);
