/* GIAO DIỆN PRO — P4: thanh tab hồ sơ đang mở (dưới cùng) + dock phải + Trợ lý AI hỏi đáp về khách / doanh số.
   - Thanh tab: bọc openDp/closeDp (không sửa hàm gốc), nhớ tối đa 8 khách trong sessionStorage.
   - Trợ lý AI: gửi action=ai + crmAsk:true tới GAS (prompt hệ thống riêng _crmAskSystemPrompt_, gas v13.32+). Ngữ cảnh do web dựng từ số liệu
     NGƯỜI DÙNG ĐƯỢC PHÉP XEM (khách đã mở; Tổng quan qua _ovScope theo vai trò) và ẨN SĐT trước khi gửi. AI chỉ gợi ý, không tự ghi dữ liệu. */

// ── Hàm thuần (test được bằng Node) ──
var PRO_TABS_MAX = 8;
function proTabsAdd_(tabs, item, max){
  var out = (tabs||[]).filter(function(t){ return t.phone!==item.phone; });
  out.push({ phone:item.phone, name:item.name });
  return out.slice(-(max||PRO_TABS_MAX));
}
function proTabsRemove_(tabs, phone){ return (tabs||[]).filter(function(t){ return t.phone!==phone; }); }
// Ẩn số điện thoại trong văn bản tự do trước khi gửi AI: dãy bắt đầu 0/+84 dài ≥9 chữ số (cho phép cách/./-), hoặc ≥9 chữ số liền.
function proScrub_(t){
  return String(t==null?'':t).replace(/(?:\+84|\b0)\d[\d\s.\-]{6,12}\d/g,'[SĐT]').replace(/\d{9,}/g,'[SĐT]');
}
function proClip_(t, n){ t = proScrub_(t).replace(/\s+/g,' ').trim(); return t.length>n ? t.slice(0,n-1)+'…' : t; }
function proMoney_(n){ return (Math.round(Number(n)||0)).toLocaleString('vi-VN')+'đ'; }
function proDmyDate_(d){ return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear(); }
var PRO_RATING_LABEL = { tot:'Làm tốt', trungbinh:'Trung bình', kem:'Cần cải thiện', chuadu:'Chưa đủ dữ liệu' };

// Ngữ cảnh 1 khách (KHÔNG có SĐT). c: {name,tier,careStatus}; D: kết quả proProfileData_; days/rev tính sẵn.
function proCustomerContext_(c, D, days, rev, now, leadBlock){
  var tl = proTimeline_(D.notes, D.mine, D.orders, 60), by = { note:[], sched:[], order:[] };
  tl.forEach(function(it){ if (by[it.kind] && by[it.kind].length<5) by[it.kind].push('- '+(it.when?it.when+' · ':'')+proClip_(it.title, it.kind==='note'?200:120)); });
  var today = proDmyDate_(now||new Date());
  var pend = proNextActions_(D.mine, c.phone, proYmdOf_(now||new Date()), D.types, 5).map(function(x){
    return '- '+proDmy_(x.date)+' · '+proClip_(x.label,40)+(x.note?': '+proClip_(x.note,80):'')+(x.state==='over'?' [QUÁ HẠN]':x.state==='today'?' [HÔM NAY]':''); });
  return ['LOẠI: một khách hàng (đã ẩn SĐT). Hôm nay: '+today,
    'Tên: '+proClip_(c.name||'(chưa có tên)',60)+' | Hạng: '+proClip_(c.tier||'—',20)+' | Tình trạng CS: '+proClip_((D.care&&D.care.status)||c.careStatus||'chưa gán',60),
    'Số đơn: '+(D.nOrd||0)+' | Doanh thu: '+proMoney_(rev)+' | Ngày từ đơn cuối: '+(days===null||days===undefined?'chưa có đơn':days)]
    .concat(leadBlock ? [proScrub_(leadBlock)] : [])   // R8f: mức quan tâm do js/77 chấm (đặt trước lịch/ghi chú để khi prompt bị cắt đuôi vẫn còn)
    .concat(['Lịch hẹn chưa xong:'+(pend.length?'\n'+pend.join('\n'):' (không có)'),
    'Ghi chú gần nhất:'+(by.note.length?'\n'+by.note.join('\n'):' (không có)'),
    'Đơn gần nhất:'+(by.order.length?'\n'+by.order.join('\n'):' (không có)')]).join('\n');
}
function proYmdOf_(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); }
// Ngữ cảnh doanh số theo PHẠM VI người dùng được xem (s = _ovScope(d), d = dữ liệu orgOverview)
function proSalesContext_(s, d){
  var c = s.company||{}, money = proMoney_;
  var people = (s.people||[]).slice().sort(function(a,b){ return (b.revenue||0)-(a.revenue||0); }).slice(0,15);
  var pct = function(v){ return v===null||v===undefined ? '—' : v+'%'; };
  return ['LOẠI: doanh số. Phạm vi: '+proClip_(s.label||'',80)+' | Kỳ: '+d.from+' → '+d.to,
    'Tổng: doanh thu '+money(c.revenue)+' | '+(c.orders||0)+' đơn | TB/đơn '+money(c.aov)+' | %KPI '+pct(c.pct)+' | tỷ lệ chốt '+pct(c.tyLeChot)+' | đơn thất bại '+(c.failed||0)+' | số người '+(c.soNguoi||0),
    'Xếp loại: làm tốt '+(c.tot||0)+', trung bình '+(c.trungbinh||0)+', cần cải thiện '+(c.kem||0)+', chưa đủ dữ liệu '+(c.chuadu||0),
    'Top '+people.length+' theo doanh thu (tên | doanh thu | đơn | %KPI | chốt | thất bại | xếp loại):'
  ].concat(people.map(function(p){ return '- '+proClip_(p.name,40)+' | '+money(p.revenue)+' | '+(p.orders||0)+' | '+pct(p.pct)+' | '+pct(p.tyLeChot)+' | '+(p.failedOrders||0)+' | '+(PRO_RATING_LABEL[p.rating]||'—'); })).join('\n');
}
// Ghép prompt: NGỮ CẢNH + 2 lượt hỏi-đáp gần nhất + CÂU HỎI; tổng ≤ 8500 ký tự (GAS giới hạn 9000)
function proAskPrompt_(context, question, history){
  var h = (history||[]).slice(-4).map(function(m){ return (m.role==='user'?'Hỏi: ':'Đáp: ')+proClip_(m.text,300); }).join('\n');
  var q = proClip_(question, 600);
  var ctx = String(context||''); var room = 8500 - q.length - h.length - 120; if (ctx.length>room) ctx = ctx.slice(0, Math.max(500,room));
  return 'NGỮ CẢNH:\n'+ctx+(h?'\n\nTRAO ĐỔI TRƯỚC:\n'+h:'')+'\n\nCÂU HỎI: '+q;
}
// Gọi GAS; trả {ok,text,provider} hoặc {ok:false,error}. fetchFn tiêm vào để test.
async function proAskRequest_(gsUrl, prompt, fetchFn, timeoutMs){
  if (!gsUrl) return { ok:false, error:'Chưa kết nối Google Sheets (chưa có link GAS).' };
  var ac = (typeof AbortController!=='undefined') ? new AbortController() : null, timer = ac ? setTimeout(function(){ ac.abort(); }, timeoutMs||60000) : null;
  try {
    var r = await fetchFn(gsUrl, { method:'POST', body: JSON.stringify({ action:'ai', crmAsk:true, prompt:prompt, token:proTok_() }), redirect:'follow', signal: ac ? ac.signal : undefined });
    var d = await r.json();
    if (d && d.ok && d.text) return { ok:true, text:String(d.text), provider:d.provider||'' };
    var err = (d && (d.error||d.message)) || 'AI không trả lời';
    if (/unknown action|crmAsk/i.test(err)) err += ' (backend GAS có thể chưa lên bản v13.32 — xem tab Actions của repo)';
    return { ok:false, error:String(err) };
  } catch(e){ return { ok:false, error: e && e.name==='AbortError' ? 'Quá thời gian chờ — thử lại.' : String(e&&e.message||e) }; }
  finally { if (timer) clearTimeout(timer); }
}
function proAnswerHtml_(t){ return proEsc_(t).replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>'); }   // **chữ** → đậm (đã escape HTML trước nên an toàn); GAS tồn kho kiểu dễ đọc dùng cho SIZE + SỐ LƯỢNG
// ── HỎI GIÁ SẢN PHẨM: tra TRỰC TIẾP bảng giá DANH_MUC qua GAS action=priceAsk (không để AI tự nghĩ giá) ──
// Câu hỏi giá: có từ "giá"/"bảng giá"/"đơn giá"/"bao nhiêu tiền"/"nhiêu tiền" (so sánh không dấu).
function proPriceIntent_(q){ return /\bgia\b|bang gia|don gia|bao nhieu tien|nhieu tien/.test(proNorm_(q)); }
async function proPriceRequest_(gsUrl, question, fetchFn, timeoutMs, comboOnly)
{
  if (!gsUrl) return { ok:false, error:'Chưa kết nối Google Sheets (chưa có link GAS).' };
  var ac = (typeof AbortController!=='undefined') ? new AbortController() : null, timer = ac ? setTimeout(function(){ ac.abort(); }, timeoutMs||30000) : null;
  try {
    var url = gsUrl + (String(gsUrl).indexOf('?')>=0 ? '&' : '?') + 'action=priceAsk&q=' + encodeURIComponent(String(question||'').slice(0,200)) + (comboOnly ? '&combo=1' : '');
    var r = await fetchFn(url, { method:'GET', redirect:'follow', signal: ac ? ac.signal : undefined });
    var d = await r.json();
    if (d && d.ok) return { ok:true, found:!!d.found, text:String(d.text||''), unit:d.unit||'', suggestions:Array.isArray(d.suggestions)?d.suggestions:[], combos:Array.isArray(d.combos)?d.combos:[] };
    var err = (d && (d.error||d.message)) || 'Không tra được bảng giá';
    if (/unknown action|priceAsk/i.test(err)) err += ' (backend GAS có thể chưa lên bản có tra giá — xem tab Actions của repo)';
    return { ok:false, error:String(err) };
  } catch(e){ return { ok:false, error: e && e.name==='AbortError' ? 'Quá thời gian chờ — thử lại.' : String(e&&e.message||e) }; }
  finally { if (timer) clearTimeout(timer); }
}
// Combo có sẵn (sheet COMBO) khớp câu hỏi → khối chữ kèm danh sách món + giá combo (đồng đầy đủ: c.priceVnd).
function proComboText_(combos){
  var cs = (combos||[]).filter(function(c){ return c && c.name; });
  if (!cs.length) return '';
  return '🎁 COMBO CÓ SẴN:\n' + cs.map(function(c){
    var tail = (c.note ? '\n   📝 ' + String(c.note).replace(/\s+/g,' ').trim() : '') + (c.end ? '\n   ⏰ đến ' + c.end.split('-').reverse().join('/') : '');
    if (c.text) return c.text + tail;   // chữ hiển thị theo mẫu mới do GAS dựng (giá giảm, dòng SP có vàng/giá, ship, quà)
    var items = (c.items||[]).map(function(it){ var d = [it.chatLieu, it.size].filter(Boolean).join(', '); return '   • ' + (it.qty||1) + ' × ' + it.name + (d ? ' (' + d + ')' : ''); }).join('\n');
    return '▸ ' + c.name + (c.code ? ' [' + c.code + ']' : '') + ' — 💰 ' + (c.priceVnd ? Number(c.priceVnd).toLocaleString('vi-VN') + 'đ' : (c.priceText||'')) + '\n' + items +
      (c.note ? '\n   📝 ' + String(c.note).replace(/\s+/g,' ').trim() : '') + (c.end ? '\n   ⏰ đến ' + c.end.split('-').reverse().join('/') : '');
  }).join('\n\n');
}
// ẢNH COMBO (Duyên 18/11/2026): combo khớp câu hỏi giá mang `images` (link ảnh đã đổi sang thumbnail ở server) → dải ảnh dưới câu trả lời, mỗi ảnh có tên combo bên dưới để biết ảnh nào của combo nào.
function proComboImages_(combos){
  var out = [];
  (combos||[]).forEach(function(c){
    ((c && c.images) || []).slice(0,6).forEach(function(u){ if (/^https?:\/\/\S+$/i.test(String(u||''))) out.push({ url:String(u), name:String((c && c.name) || '') }); });
    ((c && c.gifts) || []).forEach(function(g){ ((g && g.images) || []).slice(0,2).forEach(function(u){ if (/^https?:\/\/\S+$/i.test(String(u||''))) out.push({ url:String(u), name:'🎁 Quà: ' + String((g && (g.gift || g.name)) || '') }); }); });   // ảnh quà tặng của CTKM combo
  });
  return out.slice(0, 12);
}
function proImgsHtml_(imgs){
  if (!imgs || !imgs.length) return '';
  return '<div class="pro-ai-imgs" style="display:flex;gap:8px;overflow-x:auto;margin-top:8px">' + imgs.map(function(a){
    return '<a href="'+proEsc_(a.url)+'" target="_blank" rel="noopener" style="flex:0 0 auto;text-decoration:none;color:inherit;max-width:130px"><img src="'+proEsc_(a.url)+'" alt="'+proEsc_(a.name)+'" loading="lazy" style="display:block;height:96px;max-width:130px;object-fit:cover;border-radius:8px">' +
      (a.name ? '<span style="display:block;font-size:11px;margin-top:2px;line-height:1.25">'+proEsc_(a.name)+'</span>' : '') + '</a>'; }).join('') + '</div>';
}
function proPriceFormat_(r){
  if (!r || !r.ok) return '⚠ ' + ((r && r.error) || 'Không tra được bảng giá');
  var cb = proComboText_(r.combos);
  if (r.comboOnly) return cb || 'Không có combo đang áp dụng khớp câu hỏi. Thử gõ tên sản phẩm có trong combo, hoặc chỉ gõ "combo" để xem các combo.';
  if (r.found) return 'Giá theo BẢNG GIÁ (DANH_MUC), đơn vị nghìn đồng — ví dụ 2.310 = 2.310.000đ:\n' + r.text + (cb ? '\n\n' + cb : '');
  if (cb) return cb + '\n\n(Không có sản phẩm lẻ khớp rõ trong bảng giá' + ((r.suggestions||[]).length ? ' — gợi ý: ' + r.suggestions.slice(0,5).join('; ') : '') + ')';
  var sg = (r.suggestions||[]).slice(0,8);
  return 'Chưa tìm thấy sản phẩm khớp rõ trong bảng giá.' + (sg.length ? '\nCó thể bạn muốn hỏi:\n' + sg.map(function(x){ return '• '+x; }).join('\n') : '') + '\nHãy gõ rõ TÊN sản phẩm (kèm chất liệu / size / SAPHIA / RUBY nếu có).';
}
// ── CHI TIẾT SẢN PHẨM (Duyên yêu cầu 2026-10-27): bấm 1 gợi ý → thông tin + các nút chọn (chất liệu → size/kiểu) → giá. GAS action=priceItem. ──
async function proPriceItemRequest_(gsUrl, name, fetchFn, timeoutMs){
  if (!gsUrl) return { ok:false, error:'Chưa kết nối Google Sheets (chưa có link GAS).' };
  var ac = (typeof AbortController!=='undefined') ? new AbortController() : null, timer = ac ? setTimeout(function(){ ac.abort(); }, timeoutMs||30000) : null;
  try {
    var url = gsUrl + (String(gsUrl).indexOf('?')>=0 ? '&' : '?') + 'action=priceItem&name=' + encodeURIComponent(String(name||'').slice(0,200));
    var r = await fetchFn(url, { method:'GET', redirect:'follow', signal: ac ? ac.signal : undefined });
    var d = await r.json();
    if (d && d.ok) return { ok:true, found:!!d.found, name:d.name||name, info:Array.isArray(d.info)?d.info:[], variants:Array.isArray(d.variants)?d.variants:[] };
    var err = (d && (d.error||d.message)) || 'Không tra được chi tiết sản phẩm';
    if (/unknown action|priceItem/i.test(err)) err += ' (backend GAS có thể chưa lên bản có chi tiết sản phẩm — xem tab Actions của repo)';
    return { ok:false, error:String(err) };
  } catch(e){ return { ok:false, error: e && e.name==='AbortError' ? 'Quá thời gian chờ — thử lại.' : String(e&&e.message||e) }; }
  finally { if (timer) clearTimeout(timer); }
}
// Giá trong bảng tính bằng NGHÌN đồng (2.310 = 2.310.000đ) → hiện đủ đồng. Không đọc được thì giữ nguyên chữ gốc + ghi chú đơn vị.
function proPriceMoney_(v){
  if (typeof v==='number' && isFinite(v)) return Math.round(v*1000).toLocaleString('vi-VN')+'đ';
  var t = String(v==null?'':v).trim();
  if (/^\d{1,3}([.,]\d{3})*$|^\d+$/.test(t)) return (parseInt(t.replace(/[.,]/g,''),10)*1000).toLocaleString('vi-VN')+'đ';
  return t+' (nghìn đồng)';
}
var PRO_PRICE_FIELD = { mat:'Chất liệu', size:'Kiểu / Size' }, PRO_PRICE_EMPTY = { mat:'(không ghi chất liệu)', size:'(mặc định)' };
// Bước kế tiếp sau khi đã chọn sel={mat,size} (null = chưa chọn): hỏi chất liệu nếu còn >1, rồi size/kiểu nếu còn >1, hết thì ra giá.
function proPriceNext_(item, sel){
  sel = sel || {};
  var vs = ((item && item.variants) || []).filter(function(v){ return (sel.mat==null || v.mat===sel.mat) && (sel.size==null || v.size===sel.size); });
  function uniq(f){ var o = [], seen = {}; vs.forEach(function(v){ var k = v[f]||''; if (!Object.prototype.hasOwnProperty.call(seen,k)){ seen[k] = 1; o.push(k); } }); return o; }
  if (sel.mat==null){ var m = uniq('mat'); if (m.length>1) return { step:'mat', options:m }; }
  if (sel.size==null){ var z = uniq('size'); if (z.length>1) return { step:'size', options:z }; }
  return { step:'price', variants:vs };
}
function proPriceInfoText_(item){
  return '📦 ' + item.name + ((item.info||[]).length ? '\n' + item.info.map(function(x){ return '• '+x.k+': '+x.v; }).join('\n') : '');
}
function proPricePriceText_(item, vs, sel){
  var crumb = [item.name, sel && sel.mat ? sel.mat : '', sel && sel.size ? sel.size : ''].filter(Boolean).join(' › ');
  var out = vs.map(function(v){
    var d = [v.mat ? 'Chất liệu '+v.mat : '', v.size ? 'Size/Kiểu '+v.size : ''].filter(Boolean).join(' · ');
    return (d ? '▸ '+d+'\n' : '') + (v.prices||[]).map(function(p){ return '💰 '+p.label+': '+proPriceMoney_(p.value); }).join('\n');
  });
  return '✅ ' + crumb + '\n' + out.join('\n\n');
}
function proPriceNotFoundText_(){ return 'Chưa tìm thấy sản phẩm khớp rõ trong bảng giá.\nBấm vào sản phẩm bạn muốn xem (thông tin + giá), hoặc gõ rõ hơn TÊN sản phẩm:'; }
var PRO_AI_SUGGEST = {
  customer: ['Tóm tắt khách này', 'Nên làm gì tiếp với khách này?', 'Gợi ý tin nhắn chăm sóc'],
  sales: ['Tóm tắt doanh số kỳ này', 'Ai cần hỗ trợ nhất và vì sao?', 'Điểm đáng chú ý nhất là gì?'],
  price: [],
  stock: [],   // 📦 Tồn kho: gõ mã hàng/tên sản phẩm là tra, không cần gợi ý
  leads: ['Tóm tắt khách nóng/ấm/nguội', 'Ai sắp mất?', 'Nên gọi ai trước?'],
  menh: ['1990', '15/03/1992', 'sinh năm 1985'],   // 🔮 Tính mệnh: gõ năm sinh hoặc ngày sinh đầy đủ
  chiso: ['15/03/1992', '29/03/1993', '22/11/2002']   // 🔢 Chỉ số (thần số học): gõ ngày sinh đầy đủ dd/mm/yyyy
};


// ── R8d (2026-11-15): TRẢ LỜI KÈM BẢNG / BIỂU ĐỒ + chế độ "🧊 Khách cần chăm" (điểm khách nóng/ấm/nguội, js/77) ──
// rich = { bars?:{ items:[{label,value,text}] }, table?:{ head:[...], rows:[{ cells:[...], phone? }] } }. Mọi chữ đều escape; phone chỉ vào thuộc tính data-pro-cust (bấm tên → mở hồ sơ).
function proRichHtml_(rich){
  if (!rich) return '';
  var h = '';
  var items = (rich.bars && rich.bars.items) || [];
  if (items.length){
    var max = items.reduce(function(m, x){ return Math.max(m, Number(x.value) || 0); }, 0) || 1;
    h += '<div class="pro-rich-bars">' + items.map(function(x){
      if (x.heading) return '<div class="pro-rich-hd" style="font-weight:600;font-size:12px;margin:6px 0 2px;opacity:.85">' + proEsc_(x.heading) + '</div>';
      var w = Math.max(2, Math.round((Number(x.value) || 0) / max * 100));
      return '<div class="pro-rich-bar"><span class="pro-rich-lb">' + proEsc_(x.label) + '</span><span class="pro-rich-tr"><i style="width:' + w + '%"></i></span><span class="pro-rich-v">' + proEsc_(x.text != null ? x.text : x.value) + '</span></div>';
    }).join('') + '</div>';
  }
  var tb = rich.table;
  if (tb && (tb.rows || []).length){
    h += '<div class="pro-rich-wrap"><table class="pro-rich-table"><thead><tr>' + (tb.head || []).map(function(x){ return '<th>' + proEsc_(x) + '</th>'; }).join('') + '</tr></thead><tbody>'
      + tb.rows.map(function(r){
        return '<tr>' + (r.cells || []).map(function(cell, i){
          var v = proEsc_(cell);
          if (i === 0 && r.phone) v = '<button type="button" class="pro-rich-link" data-pro-cust="' + proEsc_(r.phone) + '">' + v + '</button>';
          return '<td>' + v + '</td>';
        }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }
  return h;
}
// Bảng/biểu đồ cho trả lời Doanh số (Báo cáo B). Chữ trả lời GIỮ NGUYÊN (proRuleSalesB_); chỉ thêm phần trực quan khi có dữ liệu.
function proRichSalesB_(intent, B){
  if (!B || !(B.rows||[]).length) return null;
  var money = proMoney_, rows = B.rows;
  var bars = function(n){ return { items: rows.slice(0, n).map(function(r){ return { label: String(r.name||'').slice(0, 18), value: r.giaTri||0, text: money(r.giaTri) }; }) }; };
  if (intent === 'top') return { bars: bars(10), table: { head: ['Sale', 'Doanh thu', 'Đơn', 'TB/đơn'], rows: rows.slice(0, 10).map(function(r){ return { cells: [r.name, money(r.giaTri), r.orders||0, money(r.orders ? Math.round(r.giaTri/r.orders) : 0)] }; }) } };
  if (intent === 'summary'){
    var bw = proSalesBBestWorst_(rows), it = function(r){ return { label: String(r.name||'').slice(0, 18), value: r.giaTri||0, text: money(r.giaTri) }; };
    var items = [{ heading: 'Top 3 doanh thu tốt nhất' }].concat(bw.best.map(it));
    if (bw.worst.length) items = items.concat([{ heading: 'Top 3 doanh thu thấp nhất' }], bw.worst.map(it));
    return { bars: { items: items } };
  }
  return null;
}
function proLeadsIntent_(q){
  var n = proNorm_(q);
  if (/sap mat|bo quen|bo sot|nguy co|\bcuu\b|mat khach/.test(n)) return 'risk';
  if (/tom tat|tong quan|bao nhieu|thong ke|tinh hinh|phan loai/.test(n)) return 'summary';   // "Tóm tắt khách nóng/ấm/nguội" phải ra TỔNG HỢP, không bị chữ "nóng"/"nguội" kéo sang danh sách
  if (/\bnong\b|goi truoc|uu tien|nen goi|can goi|hom nay/.test(n)) return 'hot';
  if (/\bnguoi\b/.test(n)) return 'risk';
  if (/\bam\b|cham soc/.test(n)) return 'summary';
  return '';
}
// sm = lsSummary_(...). Trả { text, rich }. Số liệu lấy từ hệ thống (không AI, không gửi dữ liệu đi đâu).
function proLeadsAnswer_(intent, sm, cold){
  var money = proMoney_, cd = cold || 60;
  if (!sm || !sm.total) return { text: 'Chưa có khách nào trong phạm vi của bạn để chấm điểm (chưa tải dữ liệu hoặc chưa được giao khách).', rich: null };
  var pc = function(v){ return Math.round(v / sm.total * 1000) / 10 + '%'; };
  if (intent === 'risk'){
    if (!sm.risk) return { text: 'Không có khách nào sắp mất (nguội quá ' + cd + ' ngày, đã từng mua, hạng từ Tiềm năng) trong phạm vi của bạn.', rich: null };
    return { text: sm.risk + ' khách SẮP MẤT (nguội quá ' + cd + ' ngày chưa chăm, đã từng mua, hạng từ Tiềm năng). Top ' + sm.riskTop.length + ' theo doanh thu — bấm tên để mở hồ sơ:',
      rich: { table: { head: ['Khách', 'Hạng', 'Chưa chăm', 'Doanh thu'], rows: sm.riskTop.map(function(x){ return { phone: x.c.phone, cells: [x.c.name || x.c.phone, x.c.tier || '—', x.s.days == null ? '—' : x.s.days + ' ngày', money(x.c.totalRevenue)] }; }) } } };
  }
  if (intent === 'hot'){
    if (!sm.hot) return { text: 'Hiện chưa có khách nào ở mức NÓNG trong phạm vi của bạn' + (sm.over ? ' — nhưng có ' + sm.over + ' khách đang có lịch hẹn quá hạn, nên xử lý trước.' : '.'), rich: null };
    return { text: sm.hot + ' khách đang NÓNG (mới chăm/mua gần đây) — nên gọi chốt sớm. Top ' + sm.hotTop.length + ' theo điểm — bấm tên để mở hồ sơ:' + (sm.over ? '\nLưu ý: còn ' + sm.over + ' khách có lịch hẹn QUÁ HẠN.' : ''),
      rich: { table: { head: ['Khách', 'Điểm', 'Gợi ý'], rows: sm.hotTop.map(function(x){ var st = (typeof lsNextStep_ === 'function') ? lsNextStep_(x.s, x.c) : null; return { phone: x.c.phone, cells: [x.c.name || x.c.phone, x.s.score, st ? st.text : '—'] }; }) } } };
  }
  if (intent === 'summary'){
    return { text: 'Trong ' + sm.total.toLocaleString('vi-VN') + ' khách của bạn: nóng ' + sm.hot + ' (' + pc(sm.hot) + '), ấm ' + sm.warm + ', nguội ' + sm.cold + ' (nguội = quá ' + cd + ' ngày chưa chăm), trong đó SẮP MẤT ' + sm.risk + '.' + (sm.over ? '\n' + sm.over + ' khách có lịch hẹn quá hạn.' : ''),
      rich: { bars: { items: [{ label: '🔥 Nóng', value: sm.hot, text: String(sm.hot) }, { label: '🌤 Ấm', value: sm.warm, text: String(sm.warm) }, { label: '🧊 Nguội', value: sm.cold, text: String(sm.cold) }, { label: '⚠ Sắp mất', value: sm.risk, text: String(sm.risk) }] } } };
  }
  return { text: 'Hãy hỏi về khách nóng/ấm/nguội — ví dụ bấm một gợi ý bên dưới.', rich: null };
}

// ── Trả lời THÔ theo quy tắc (không gọi AI, không cần key) ──
// PRO_AI_ENGINE: 'rule' = tự tóm tắt từ số liệu (mặc định, số luôn đúng); 'ai' = gọi GAS action=ai + crmAsk (cần key AI trong Settings).
var PRO_AI_ENGINE = 'rule';
function proNorm_(t){ return String(t==null?'':t).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'d').toLowerCase(); }
function proIntent_(mode, q){
  var n = proNorm_(q);
  if (mode==='customer'){
    if (/tin nhan|nhan tin|soan|noi gi|zalo|tin mau/.test(n)) return 'message';
    if (/lam gi|tiep theo|\bviec\b|\bnen\b|uu tien|cham soc|hanh dong/.test(n)) return 'next';
    if (/tom tat|tong quan|thong tin|tinh hinh|khach nay/.test(n)) return 'summary';
    return '';
  }
  if (/ho tro|ai can|\byeu\b|\bkem\b|thap|keo|chua dat/.test(n)) return 'support';
  if (/dang chu y|noi bat|bat thuong|chu y|nhan xet|diem /.test(n+' ')) return 'notable';
  if (/tom tat|tong quan|ky nay|tinh hinh|doanh so|doanh thu/.test(n)) return 'summary';
  return '';
}
var PRO_RULE_HELP = 'Chế độ trả lời thô (theo quy tắc, không dùng AI) chưa hiểu câu này. Hãy bấm một gợi ý bên dưới.';
function proRuleCustomer_(intent, c, D, days, rev, now){
  now = now || new Date();
  var name = c.name || 'Khách', today = proYmdOf_(now);
  var pend = proNextActions_(D.mine, c.phone, today, D.types, 100), over = pend.filter(function(x){ return x.state==='over'; }), td = pend.filter(function(x){ return x.state==='today'; });
  var status = (D.care && D.care.status) || c.careStatus || '';
  var hasDays = days!==null && days!==undefined;
  var lastNote = (D.notes||[]).filter(function(n){ return n && n.text; });
  lastNote = lastNote.length ? lastNote[0] : null;
  if (intent==='summary'){
    var L = [name+(c.tier?' (hạng '+c.tier+')':'')+' · tình trạng CS: '+(status||'chưa gán')+'.'];
    L.push((D.nOrd||0)>0 ? 'Đã mua '+D.nOrd+' đơn, tổng '+proMoney_(rev)+(hasDays?'; đơn gần nhất cách '+days+' ngày.':'.') : 'Chưa có đơn nào.');
    L.push(pend.length ? 'Lịch chưa xong: '+pend.length+(over.length?' ('+over.length+' quá hạn)':'')+'; gần nhất '+proDmy_(pend[0].date).slice(0,5)+' — '+pend[0].label+'.' : 'Chưa có lịch hẹn nào đang chờ.');
    if (lastNote) L.push('Ghi chú gần nhất: '+String(lastNote.text).replace(/\s+/g,' ').slice(0,140));
    return L.join('\n');
  }
  if (intent==='next'){
    var B = [];
    if (over.length) B.push('Xử lý lịch QUÁ HẠN trước: '+over[0].label+' ngày '+proDmy_(over[0].date).slice(0,5)+(over.length>1?' (+'+(over.length-1)+' lịch quá hạn khác)':'')+'.');
    if (td.length) B.push('Có lịch HÔM NAY: '+td[0].label+(td[0].note?' — '+String(td[0].note).slice(0,60):'')+'.');
    if ((D.nOrd||0)===0) B.push('Chưa có đơn nào → ưu tiên tư vấn và chốt đơn đầu tiên.');
    else if (hasDays && days>180) B.push('Đã '+days+' ngày chưa mua lại → nhắn/gọi hỏi nhu cầu, cân nhắc ưu đãi mua lại.');
    else if (hasDays && days>90) B.push('Đã '+days+' ngày kể từ đơn cuối, sắp nguội → hỏi thăm sớm.');
    if (!pend.length && (D.nOrd||0)>0) B.push('Chưa có lịch hẹn nào → đặt lịch nhắc mua lại/chăm sóc.');
    if (!status) B.push('Chưa gán tình trạng CS → cập nhật sau khi liên hệ.');
    return B.length ? B.slice(0,3).map(function(x){ return '• '+x; }).join('\n') : '• Chưa thấy việc gấp: không có lịch quá hạn, khách mua gần đây. Có thể hỏi thăm nhẹ sau vài ngày.';
  }
  if (intent==='message'){
    var msg = (D.nOrd||0)===0 ? name+' ơi, em nhắn lại để hỗ trợ mình thêm về sản phẩm mình đang quan tâm ạ. Mình còn băn khoăn điểm nào để em giải đáp nhé?'
      : (hasDays && days>=30) ? name+' ơi, em hỏi thăm mình dùng sản phẩm đã '+days+' ngày rồi, mình thấy thế nào ạ? Nếu mình cần dùng tiếp, em hỗ trợ ưu đãi mua lại cho mình nhé.'
      : name+' ơi, mình dùng sản phẩm được mấy hôm rồi, mình thấy hiệu quả thế nào ạ? Có gì cần em hỗ trợ cứ nhắn em nhé.';
    return 'Tin nhắn mẫu:\n"'+msg+'"\n(Mẫu theo số liệu — hãy chỉnh theo cuộc trò chuyện thực tế trước khi gửi.)';
  }
  return PRO_RULE_HELP;
}
function proRuleSales_(intent, s, d){
  var c = s.company||{}, money = proMoney_, pc = function(v){ return v===null||v===undefined ? '—' : v+'%'; };
  var people = (s.people||[]).slice().sort(function(a,b){ return (b.revenue||0)-(a.revenue||0); });
  if (intent==='summary'){
    var top = people.slice(0,3).map(function(p,i){ return (i+1)+'. '+p.name+' ('+money(p.revenue)+')'; }).join(' · ');
    return [(s.label||'')+' · '+d.from+' → '+d.to+':', 'Doanh thu '+money(c.revenue)+' · '+(c.orders||0)+' đơn · TB/đơn '+money(c.aov)+'.',
      '%KPI '+pc(c.pct)+' · tỷ lệ chốt '+pc(c.tyLeChot)+' · đơn thất bại '+(c.failed||0)+'.',
      'Xếp loại: tốt '+(c.tot||0)+' · trung bình '+(c.trungbinh||0)+' · cần cải thiện '+(c.kem||0)+' · chưa đủ dữ liệu '+(c.chuadu||0)+'.'].concat(top?['Top: '+top]:[]).join('\n');
  }
  if (intent==='support'){
    var low = people.filter(function(p){ return p.rating==='kem' || (p.pct!==null && p.pct!==undefined && p.pct<70); })
      .sort(function(a,b){ var x = a.pct===null||a.pct===undefined?999:a.pct, y = b.pct===null||b.pct===undefined?999:b.pct; return x-y; }).slice(0,5);
    if (!low.length) return 'Không ai đang dưới ngưỡng (xếp "cần cải thiện" hoặc %KPI dưới 70%) trong phạm vi này.'+((c.chuadu||0)?'\nCó '+c.chuadu+' người chưa đủ dữ liệu để đánh giá.':'');
    return 'Cần hỗ trợ trước (xếp "cần cải thiện" hoặc %KPI dưới 70%):\n'+low.map(function(p){ return '• '+p.name+': '+money(p.revenue)+' · %KPI '+pc(p.pct)+' · chốt '+pc(p.tyLeChot)+' · thất bại '+(p.failedOrders||0); }).join('\n')+((c.chuadu||0)?'\n(+'+c.chuadu+' người chưa đủ dữ liệu)':'');
  }
  if (intent==='notable'){
    var B = [], k = c.pct;
    if (k!==null && k!==undefined) B.push(k>=100 ? 'Cả phạm vi đã ĐẠT KPI ('+k+'%).' : k>=70 ? 'KPI đang '+k+'% — gần đạt, còn thiếu '+(Math.round((100-k)*10)/10)+' điểm %.' : 'KPI mới '+k+'% — thấp, cần đẩy mạnh.');
    if (people.length){ B.push('Dẫn đầu doanh thu: '+people[0].name+' ('+money(people[0].revenue)+').');
      var total = people.reduce(function(a,p){ return a+(p.revenue||0); },0);
      if (people.length>2 && total>0 && people[0].revenue/total>0.4) B.push('Doanh thu tập trung: '+people[0].name+' chiếm '+Math.round(people[0].revenue/total*100)+'% — phụ thuộc nhiều vào 1 người.');
      var f = people.slice().sort(function(a,b){ return (b.failedOrders||0)-(a.failedOrders||0); })[0];
      if (f && (f.failedOrders||0)>0) B.push('Nhiều đơn thất bại nhất: '+f.name+' ('+f.failedOrders+' đơn).'); }
    if (c.tyLeChot!==null && c.tyLeChot!==undefined) B.push('Tỷ lệ chốt chung '+c.tyLeChot+'%.');
    return B.length ? B.slice(0,4).map(function(x){ return '• '+x; }).join('\n') : 'Chưa đủ số liệu để nêu điểm đáng chú ý.';
  }
  return PRO_RULE_HELP;
}
function proRuleAnswer_(mode, question, X){
  var intent = proIntent_(mode, question);
  if (!intent) return PRO_RULE_HELP;
  return mode==='customer' ? proRuleCustomer_(intent, X.c, X.D, X.days, X.rev, X.now) : proRuleSales_(intent, X.s, X.d);
}
function proAiNote_(){ return PRO_AI_ENGINE==='rule' ? 'Trả lời THÔ theo quy tắc từ số liệu hệ thống (không dùng AI, không cần key, không gửi dữ liệu đi đâu). Bấm gợi ý bên dưới.' : 'AI chỉ thấy số liệu bạn được phép xem, đã ẩn SĐT. Chỉ là gợi ý — hãy đối chiếu trước khi dùng.'; }

// ── Giao diện (chỉ khi html.ui-pro) ──
var _proDock = { tabs:[], mode:'', log:[], busy:false, items:{} };
// Mèo máy "làm việc" khi AI đang trả lời (Duyên chọn 16/11/2026): `busy` là thuộc tính có setter → MỌI chỗ đang gán _proDock.busy = true/false
// (khoảng 8 chỗ) tự bật/tắt hiệu ứng cho mèo mà KHÔNG phải sửa từng chỗ. Setter lỗi (vd test không có DOM) thì bỏ qua, giá trị vẫn đúng.
(function(){ var v = !!_proDock.busy; try { Object.defineProperty(_proDock, 'busy', { get: function(){ return v; }, set: function(x){ v = !!x; try { proCatBusy_(v); } catch(e){} }, enumerable: true, configurable: true }); } catch(e){} })();
function proDockOn_(){ return typeof document!=='undefined' && document.documentElement.classList.contains('ui-pro'); }
function proTabsLoad_(){ try { var v = JSON.parse(sessionStorage.getItem('pro_tabs')||'[]'); if (Array.isArray(v)) _proDock.tabs = v.filter(function(t){ return t && t.phone; }).slice(-PRO_TABS_MAX); } catch(e){} }
function proTabsSave_(){ try { sessionStorage.setItem('pro_tabs', JSON.stringify(_proDock.tabs)); } catch(e){} }
function proTabsRender_(){
  var bar = document.getElementById('pro-tabbar');
  if (!proDockOn_() || !_proDock.tabs.length){ if (bar) bar.remove(); document.body.classList.remove('pro-has-tabs'); return; }
  if (!bar){ bar = document.createElement('div'); bar.id = 'pro-tabbar'; document.body.appendChild(bar);
    bar.onclick = function(e){ var x = e.target.closest && e.target.closest('[data-pro-close]'); if (x){ proTabClose_(x.getAttribute('data-pro-close')); return; }
      var t = e.target.closest && e.target.closest('[data-pro-open]'); if (t && typeof openDp==='function'){ document.getElementById('dp-overlay').classList.add('open'); openDp(t.getAttribute('data-pro-open')); } }; }
  var open = document.getElementById('dp-overlay') && document.getElementById('dp-overlay').classList.contains('open');
  bar.innerHTML = _proDock.tabs.map(function(t){ var on = open && typeof currentPhone!=='undefined' && currentPhone===t.phone, nm = String(t.name||t.phone).slice(0,16);
    return '<span class="pro-tab'+(on?' on':'')+'" title="'+proEsc_(t.name||'')+'"><span data-pro-open="'+proEsc_(t.phone)+'">'+proEsc_(nm)+'</span><b data-pro-close="'+proEsc_(t.phone)+'" aria-label="Đóng">×</b></span>'; }).join('');
  document.body.classList.add('pro-has-tabs');
}
function proTabClose_(phone){
  var wasActive = typeof currentPhone!=='undefined' && currentPhone===phone && document.getElementById('dp-overlay').classList.contains('open');
  _proDock.tabs = proTabsRemove_(_proDock.tabs, phone); proTabsSave_();
  if (wasActive && typeof closeDp==='function') closeDp(); else proTabsRender_();
}
function proTabsTrack_(){
  if (!proDockOn_() || typeof currentPhone==='undefined' || typeof allCustomers==='undefined') return;
  var c = allCustomers.find(function(x){ return x.phone===currentPhone; }); if (!c) return;
  _proDock.tabs = proTabsAdd_(_proDock.tabs, { phone:c.phone, name:c.name }, PRO_TABS_MAX); proTabsSave_(); proTabsRender_();
}
// ── KÉO THẢ icon 🤖 tới góc bất kỳ (Duyên yêu cầu 2026-10-27: icon cố định che mất kết quả đang xem). Vị trí nhớ trên máy (localStorage). ──
// Giữ icon trong khung nhìn (chừa lề), kể cả khi xoay/đổi cỡ màn hình hoặc vị trí lưu sai/NaN.
function proDockClamp_(x, y, w, h, vw, vh, m){
  m = m==null ? 4 : m; x = Number(x); y = Number(y);
  if (!isFinite(x)) x = vw - w - 16; if (!isFinite(y)) y = vh - h - 88;
  return { x: Math.round(Math.max(m, Math.min(x, vw - w - m))), y: Math.round(Math.max(m, Math.min(y, vh - h - m))) };
}
function proDockPlace_(dock, x, y){
  var r = dock.getBoundingClientRect(), vw = window.innerWidth || document.documentElement.clientWidth, vh = window.innerHeight || document.documentElement.clientHeight;
  var c = proDockClamp_(x, y, r.width || 48, r.height || 48, vw, vh);
  dock.style.setProperty('left', c.x+'px', 'important'); dock.style.setProperty('top', c.y+'px', 'important');
  dock.style.setProperty('right', 'auto', 'important'); dock.style.setProperty('bottom', 'auto', 'important'); dock.style.setProperty('transform', 'none', 'important');
  return c;
}
function proDockDragInit_(dock){
  var st = null, moved = false, KEY = 'pro_dock_pos';
  try { var sv = JSON.parse(localStorage.getItem(KEY)||'null'); if (sv && isFinite(sv.x) && isFinite(sv.y)) proDockPlace_(dock, sv.x, sv.y); } catch(e){}
  window.addEventListener('resize', function(){ if (dock.style.left){ var r = dock.getBoundingClientRect(); proDockPlace_(dock, r.left, r.top); } });
  dock.addEventListener('pointerdown', function(e){
    if (e.button!=null && e.button!==0) return;
    var r = dock.getBoundingClientRect(); st = { px:e.clientX, py:e.clientY, ox:r.left, oy:r.top, id:e.pointerId }; moved = false;
  });
  dock.addEventListener('pointermove', function(e){
    if (!st || e.pointerId!==st.id) return;
    var dx = e.clientX-st.px, dy = e.clientY-st.py;
    if (!moved && Math.abs(dx)+Math.abs(dy) < 6) return;   // dưới 6px coi là bấm, không phải kéo
    if (!moved){ moved = true; try { dock.setPointerCapture(e.pointerId); } catch(x){} dock.classList.add('dragging'); }
    e.preventDefault(); proDockPlace_(dock, st.ox+dx, st.oy+dy);
  });
  function end(e){
    if (!st || (e && e.pointerId!==st.id)) return;
    if (moved){ var r = dock.getBoundingClientRect(); try { localStorage.setItem(KEY, JSON.stringify({ x:Math.round(r.left), y:Math.round(r.top) })); } catch(x){} dock.classList.remove('dragging'); dock._proMovedAt = Date.now(); }
    st = null; moved = false;
  }
  dock.addEventListener('pointerup', end); dock.addEventListener('pointercancel', end);
  dock.addEventListener('dblclick', function(){ try { localStorage.removeItem(KEY); } catch(e){} ['left','top','right','bottom','transform'].forEach(function(k){ dock.style.removeProperty(k); }); });   // bấm đúp = về chỗ mặc định
}
// ── Icon AI = MẶT BÉ CHÓ SAMOYED (Duyên yêu cầu 16/11/2026: "mặt AI = mặt bé Samoyed"; trước đó là mèo máy trắng xù). ──
// TÊN HÀM/CLASS CŨ GIỮ NGUYÊN (proCatIconSvg_/proCatIcon_/proCatTag_/proCatBusy_, class pro-cat + pro-cat-ant) vì ~10 chỗ + 4 test đang gọi; đổi tên
// chỉ tăng rủi ro bỏ sót. SVG nội tuyến 64x64, không cần file ảnh. Đặc trưng Samoyed: đầu tròn lông trắng xù viền be nhạt (vẽ 2 lượt: viền trước,
// lông sau), 2 tai tam giác đứng nhỏ bo tròn, mắt hạt đen nhỏ hơi xếch, mũi đen, và "nụ cười Sammy" (khoé miệng cong lên) + lưỡi hồng.
// Chi tiết còn lại: vòng cổ bạc hà có THẺ TÊN vàng (class pro-cat-ant — khi AI bận thẻ chuyển cam, thay cho bi ăng-ten của bản mèo). Chớp mắt bằng SMIL (bỏ khi bật "giảm chuyển động").
function proCatIconSvg_(px, blink){
  var FUR = '#ffffff', OUT = '#cdbfae', EAR = '#ffd6cf', CX = 32, CY = 35;
  var puffs = [[CX,CY,20.5]];
  for (var i = 0; i < 16; i++){ var ang = i * Math.PI * 2 / 16; puffs.push([+(CX + 18.2*Math.cos(ang)).toFixed(2), +(CY + 16.4*Math.sin(ang)).toFixed(2), 5.6]); }
  function circles(fill, grow){ return puffs.map(function(c){ return '<circle cx="'+c[0]+'" cy="'+c[1]+'" r="'+(c[2]+grow)+'" fill="'+fill+'"/>'; }).join(''); }
  function eye(cx, tilt){
    var b = blink ? '<animate attributeName="ry" values="3.6;3.6;0.5;3.6;3.6" keyTimes="0;0.9;0.93;0.96;1" dur="4.5s" repeatCount="indefinite"/>' : '';
    return '<ellipse cx="'+cx+'" cy="32.5" rx="3.1" ry="3.6" fill="#2b2420" transform="rotate('+tilt+' '+cx+' 32.5)">'+b+'</ellipse>'
      + '<circle cx="'+(cx+1.1)+'" cy="31.2" r="1.2" fill="#fff"/>';
  }
  function ear(pts, inner){ return '<polygon points="'+pts+'" fill="'+OUT+'" stroke="'+OUT+'" stroke-width="6.4" stroke-linejoin="round"/><polygon points="'+pts+'" fill="'+FUR+'" stroke="'+FUR+'" stroke-width="4.4" stroke-linejoin="round"/><polygon points="'+inner+'" fill="'+EAR+'" stroke="'+EAR+'" stroke-width="2.2" stroke-linejoin="round"/>'; }
  var ears = ear('12,27 16,13.5 27,18', '16,22 17,17 21.6,19') + ear('52,27 48,13.5 37,18', '48,22 47,17 42.4,19');
  var muzzle = '<ellipse cx="32" cy="42" rx="9.5" ry="7" fill="#f6efe6"/>';
  var nose = '<path d="M29.2 38.6 Q32 37.2 34.8 38.6 Q34 41.6 32 41.8 Q30 41.6 29.2 38.6Z" fill="#2b2420"/><circle cx="31" cy="38.9" r="0.7" fill="#fff" opacity=".7"/>';
  var smile = '<path d="M32 41.8 L32 43.4 M32 43.4 Q29.6 46.6 26.2 43 M32 43.4 Q34.4 46.6 37.8 43" fill="none" stroke="#5a4a42" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>';
  var tongue = '<path d="M29.8 45.4 Q32 52 34.2 45.4 Q32 46.6 29.8 45.4Z" fill="#ff8fa6" stroke="#e5637f" stroke-width=".8" stroke-linejoin="round"/><path d="M32 46.2 L32 49" stroke="#e5637f" stroke-width=".7" stroke-linecap="round"/>';
  var collar = '<rect x="19" y="53.2" width="26" height="4.6" rx="2.3" fill="#7fd6c2" stroke="#4fae9a" stroke-width="1"/><circle class="pro-cat-ant" cx="32" cy="59.8" r="3" fill="#ffd54f" stroke="#e0a800" stroke-width="1"/><circle cx="31" cy="58.8" r="0.9" fill="#fff"/>';
  return '<svg class="pro-cat" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="'+px+'" height="'+px+'" aria-hidden="true" focusable="false" style="display:block;margin:auto;pointer-events:none">'
    + ears + circles(OUT, 1.2) + circles(FUR, 0)
    + '<ellipse cx="14.5" cy="40" rx="4" ry="2.6" fill="#ff8fa6" opacity=".3"/><ellipse cx="49.5" cy="40" rx="4" ry="2.6" fill="#ff8fa6" opacity=".3"/>'
    + muzzle + eye(23, -8) + eye(41, 8) + nose + smile + tongue + collar + '</svg>';
}
function proCatIcon_(px){
  var rm = false; try { rm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch(e){}
  return proCatIconSvg_(px, !rm);
}
// Icon AI (Samoyed) NHÚNG TRONG DÒNG CHỮ (nút/tiêu đề/nhãn "🤖 ..." ở các màn khác): trả về HTML <span> inline-block px×px chứa mèo, hoặc '🤖' nếu hàm vẽ chưa nạp / lỗi (an toàn khi js/38 nạp sau
// các file gọi — chỉ gọi lúc chạy, không lúc nạp). Gắn khoảng cách phải 5px như dấu cách sau emoji; SVG gốc display:block nên bọc span để nằm cùng hàng chữ (vertical-align hạ nhẹ).
function proCatTag_(px){
  px = Math.max(10, Math.min(64, +px || 16));
  try {
    if (typeof proCatIcon_ !== 'function') return '🤖';
    return '<span class="pro-cat-tag" aria-hidden="true" style="display:inline-block;width:' + px + 'px;height:' + px + 'px;vertical-align:-' + Math.round(px * 0.22) + 'px;margin-right:5px">' + proCatIcon_(px) + '</span>';
  } catch (e) { return '🤖'; }
}
// Điền mèo vào các ô giữ chỗ trong HTML TĨNH: <span class="ai-cat-slot" data-px="16">🤖 </span> (vd tab "Zalo AI" ở index.html). Chưa có mèo/lỗi → giữ nguyên 🤖. Gọi nhiều lần vẫn an toàn.
function proCatFill_(root){
  if (typeof document === 'undefined') return 0;
  var base = root || document, n = 0, slots = base.querySelectorAll ? base.querySelectorAll('.ai-cat-slot:not([data-filled])') : [];
  for (var i = 0; i < slots.length; i++){
    var el = slots[i], h = proCatTag_(+el.getAttribute('data-px') || 16);
    if (h && h.charAt(0) === '<'){ el.innerHTML = h; el.setAttribute('data-filled', '1'); n++; }
  }
  return n;
}
// Hiệu ứng khi AI đang trả lời: cả mặt Samoyed lắc lư nhẹ (như vẫy đầu) + thẻ tên ở vòng cổ nhấp nháy cam (class pro-cat-ant); giảm chuyển động → KHÔNG lắc,
// chỉ đổi thẻ tên sang màu cam đứng yên (vẫn có tín hiệu "đang bận" mà không chuyển động). Style chèn 1 lần, tự chứa (không đụng css/*).
function proCatStyle_(){
  if (document.getElementById('pro-cat-style')) return;
  var st = document.createElement('style'); st.id = 'pro-cat-style';
  st.textContent = '@keyframes proCatWag{0%,100%{transform:rotate(-8deg) translateY(0)}25%{transform:rotate(0) translateY(-2px)}50%{transform:rotate(8deg) translateY(0)}75%{transform:rotate(0) translateY(-2px)}}'
    + '@keyframes proCatGlow{0%,100%{opacity:1}50%{opacity:.3}}'
    + '.pro-cat-busy .pro-cat{animation:proCatWag .7s ease-in-out infinite;transform-origin:50% 88%}'
    + '.pro-cat-busy .pro-cat-ant{fill:#ff9800;animation:proCatGlow .7s ease-in-out infinite}'
    + '@media (prefers-reduced-motion:reduce){.pro-cat-busy .pro-cat,.pro-cat-busy .pro-cat-ant{animation:none}}';
  document.head.appendChild(st);
}
function proCatBusy_(on){
  if (typeof document === 'undefined' || !document.getElementById) return;
  ['pro-dock', 'pro-ai'].forEach(function(id){ var el = document.getElementById(id); if (el && el.classList) el.classList.toggle('pro-cat-busy', !!on); });
  var lg = document.getElementById('pro-ai-log');
  if (lg){ if (on) lg.setAttribute('aria-busy', 'true'); else lg.removeAttribute('aria-busy'); }
}
// Dock phải + panel trợ lý
// 💎 Ý nghĩa đá/ngọc admin sửa (⚙ Cấu hình › 🔮): getKnowledge.menhContent → menhApplyContent_. Cache localStorage 30 phút; lỗi mạng/GAS cũ = giữ bản đang có.
var _proMenhBusy_ = false;
function proMenhContentLoad_(){
  if (typeof menhApplyContent_ !== 'function' || typeof gsUrl === 'undefined' || !gsUrl) return Promise.resolve(false);
  var c = null; try { c = JSON.parse(localStorage.getItem('ome_menh_content') || 'null'); } catch(e){ c = null; }
  if (c && c.v && typeof c.v === 'object'){ try { menhApplyContent_(c.v); } catch(e){} if (typeof c.ts === 'number' && Date.now() - c.ts < 1800000) return Promise.resolve(true); }
  if (_proMenhBusy_) return Promise.resolve(false); _proMenhBusy_ = true;
  return fetch(gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=getKnowledge', { redirect:'follow' }).then(function(r){ return r.json(); }).then(function(d){
    if (d && d.menhContent && typeof d.menhContent === 'object' && !Array.isArray(d.menhContent)){ menhApplyContent_(d.menhContent); try { localStorage.setItem('ome_menh_content', JSON.stringify({ ts: Date.now(), v: d.menhContent })); } catch(e){} return true; }
    return false;
  }).catch(function(){ return false; }).then(function(ok){ _proMenhBusy_ = false; return ok; });
}
function proDockEnsure_(){
  if (!proDockOn_() || document.getElementById('pro-dock')) return;
  try { proMenhContentLoad_(); } catch(e){}
  var dock = document.createElement('div'); dock.id = 'pro-dock';
  dock.innerHTML = '<button type="button" id="pro-dock-ai" title="Trợ lý AI — giữ và kéo để di chuyển, bấm đúp để về chỗ cũ" aria-label="Trợ lý AI">' + proCatIcon_(32) + '</button>';
  document.body.appendChild(dock);
  try { proDockDragInit_(dock); } catch(e){ console.warn('[ui-pro] drag', e); }
  dock.querySelector('#pro-dock-ai').onclick = function(){ if (dock._proMovedAt && Date.now()-dock._proMovedAt < 350) return; proAiToggle_(); };   // vừa kéo xong thì không mở panel
  var p = document.createElement('div'); p.id = 'pro-ai';
  p.innerHTML = '<div class="pro-ai-h"><b style="display:inline-flex;align-items:center;gap:6px">' + proCatIcon_(24) + ' Trợ lý AI</b><span class="pro-sp"></span><button type="button" data-ai="menh" title="Tính mệnh theo năm sinh / ngày sinh" aria-label="Tính mệnh" style="font-size:16px">🔮</button><button type="button" data-ai="keys" title="Key AI của tôi (miễn phí)" aria-label="Key AI của tôi" style="font-size:16px">🔑</button><button type="button" data-ai="close" aria-label="Đóng">×</button></div>'
    + '<div class="pro-ai-modes"><button type="button" data-mode="customer">👤 Khách đang mở</button><button type="button" data-mode="sales">📊 Doanh số</button><button type="button" data-mode="price">💰 Giá sản phẩm</button><button type="button" data-mode="stock">📦 Tồn kho</button><button type="button" data-mode="leads">🧊 Khách cần chăm</button><button type="button" data-mode="menh">🔮 Tính mệnh</button><button type="button" data-mode="chiso">🔢 Chỉ số</button></div>'
    + '<div class="pro-ai-range" id="pro-ai-range" style="display:none"></div>'
    + '<div class="pro-ai-note">'+proEsc_(proAiNote_())+'</div>'
    + '<div class="pro-ai-log" id="pro-ai-log"></div><div class="pro-ai-sug" id="pro-ai-sug"></div>'
    + '<label id="pro-ai-combo-wrap" style="display:none;font-size:12px;margin:4px 0;align-items:center;gap:6px"><input type="checkbox" id="pro-ai-combo"> 🎁 Chỉ tìm COMBO (tích để chỉ ra combo có sẵn)</label>'
    + '<div class="pro-ai-in"><textarea id="pro-ai-q" rows="2" maxlength="600" placeholder="Hỏi về khách hoặc doanh số…"></textarea><button type="button" id="pro-ai-send" class="btn primary">Gửi</button></div>';
  document.body.appendChild(p);
  p.onclick = function(e){ var t = e.target; if (!t.closest) return;
    if (t.closest('[data-ai="close"]')) { proAiToggle_(false); return; }
    if (t.closest('[data-ai="menh"]')) { proMenhOpen_(); return; }
    if (t.closest('[data-ai="keys"]')) { proKeysOpen_(); return; }
    var m = t.closest('[data-mode]'); if (m){ proAiMode_(m.getAttribute('data-mode')); return; }
    var cu = t.closest('[data-pro-cust]'); if (cu){ proOpenCustomer_(cu.getAttribute('data-pro-cust')); return; }   // R8d: bấm tên khách trong bảng → mở hồ sơ
    var pc = t.closest('[data-pc]'); if (pc){ var pa = pc.getAttribute('data-pc').split(':'); proPriceChip_(+pa[0], +pa[1]); return; }
    var s = t.closest('[data-sug]'); if (s){ document.getElementById('pro-ai-q').value = s.getAttribute('data-sug'); proAiSend_(); return; }
    if (t.closest('#pro-ai-send')) proAiSend_(); };
  document.getElementById('pro-ai-q').onkeydown = function(e){ if (e.key==='Enter' && !e.shiftKey){ e.preventDefault(); proAiSend_(); } };
  document.addEventListener('keydown', function(e){ if (e.key==='Escape') proAiToggle_(false); });
  try { proCatStyle_(); proCatBusy_(_proDock.busy); } catch(e){}   // dock được tạo lúc AI đang bận (hiếm) vẫn đồng bộ đúng
}
function proOpenCustomer_(phone){ if (!phone || typeof openDp!=='function') return; var ov = document.getElementById('dp-overlay'); if (ov) ov.classList.add('open'); openDp(phone); }   // giống bấm tab hồ sơ ở thanh dưới
function proAiToggle_(force){
  var p = document.getElementById('pro-ai'); if (!p) return;
  var open = typeof force==='boolean' ? force : !p.classList.contains('open');
  p.classList.toggle('open', open);
  document.documentElement.classList.toggle('pro-ai-open', open);   // để khối Chat nội bộ nhỏ (#tc-mini) nhường chỗ, không đè lên ô nhập của AI (css/07-teamchat.css)
  if (open){ var dpOpen = document.getElementById('dp-overlay') && document.getElementById('dp-overlay').classList.contains('open'); proAiMode_(_proDock.mode || (dpOpen ? 'customer' : 'sales')); }
}
function proAiMode_(m){
  if (m !== _proDock.mode){ _proDock.mode = m; _proDock.log = []; }
  var p = document.getElementById('pro-ai'); if (!p) return;
  p.querySelectorAll('[data-mode]').forEach(function(b){ b.classList.toggle('on', b.getAttribute('data-mode')===m); });
  var cw = document.getElementById('pro-ai-combo-wrap'); if (cw) cw.style.display = m==='price' ? 'flex' : 'none';   // ô tích Combo chỉ ở chế độ 💰 Giá sản phẩm
  var qIn = document.getElementById('pro-ai-q'); if (qIn) qIn.placeholder = m==='price' ? 'Hỏi giá sản phẩm… (vd: giá + tên sản phẩm)' : m==='stock' ? 'Gõ mã hàng hoặc tên sản phẩm để xem tồn… (vd: nhẫn thạch anh)' : m==='leads' ? 'Hỏi về khách nóng/ấm/nguội… (vd: ai sắp mất?)' : m==='menh' ? 'Gõ năm sinh (vd 1990) hoặc ngày sinh đầy đủ (vd 15/03/1990)…' : m==='chiso' ? 'Gõ ngày sinh đầy đủ (vd 15/03/1992) để xem chỉ số…' : 'Hỏi về khách hoặc doanh số…';
  proRangeRender_();
  document.getElementById('pro-ai-sug').innerHTML = PRO_AI_SUGGEST[m].map(function(x){ return '<button type="button" class="pro-chip" data-sug="'+proEsc_(x)+'">'+proEsc_(x)+'</button>'; }).join('');
  proAiLogRender_();
}
function proAiLogRender_(){
  var el = document.getElementById('pro-ai-log'); if (!el) return;
  var hint = _proDock.mode==='chiso' ? 'Gõ NGÀY SINH đầy đủ (vd 15/03/1992) để xem CHỈ SỐ: ngày, tháng, năm mỗi cụm cộng về đúng 1 chữ số (chỉ kết quả cuối — đường đời — ra 11, 22, 33, 44 mới giữ), kèm CHỈ SỐ ĐƯỜNG ĐỜI và CHỈ SỐ NĂM 2027 (= đường đời + năm thế giới). Tính tại chỗ, không dùng AI, không gửi dữ liệu đi đâu.' : _proDock.mode==='menh' ? 'Gõ NĂM SINH (vd 1990) hoặc NGÀY SINH đầy đủ (vd 15/03/1990) để xem mệnh, nạp âm, màu hợp / sinh / nên tránh và câu gửi khách. Tính theo ÂM LỊCH, không dùng AI, không gửi dữ liệu đi đâu. Chỉ có năm thì sinh tháng 1–2 dương lịch cần thêm ngày sinh để biết trước/sau Tết.' : _proDock.mode==='leads' ? 'Hỏi về khách nóng / ấm / nguội trong phạm vi của bạn (nguội = quá 60 ngày chưa chăm). Tính từ số liệu hệ thống, không dùng AI, không gửi dữ liệu đi đâu. Bấm gợi ý bên dưới.' : _proDock.mode==='stock' ? 'Gõ mã hàng hoặc tên sản phẩm (có thể kèm size) để xem TỒN KHO còn bao nhiêu, ở kho nào. Lấy trực tiếp từ bảng tồn kho, không do AI tự nghĩ.' : _proDock.mode==='price' ? 'Gõ tên sản phẩm để tra giá trong bảng giá (có thể kèm chất liệu, size, SAPHIA/RUBY). Giá lấy trực tiếp từ DANH_MUC, không do AI tự nghĩ.' : _proDock.mode==='customer' ? 'Hỏi về khách đang mở trong hồ sơ ('+proEsc_((function(){ try { var c = allCustomers.find(function(x){ return x.phone===currentPhone; }); return c ? c.name : 'chưa mở khách nào'; } catch(e){ return 'chưa mở khách nào'; } })())+').' : 'Hỏi về doanh số theo BÁO CÁO B (Pos). Chọn kỳ bằng thanh lọc phía trên: Hôm nay / Tuần này / Tháng này / Khác… hoặc chọn từ ngày → đến ngày.';
  el.innerHTML = (_proDock.log.length ? '' : '<div class="pro-ai-hint">'+hint+'</div>') + _proDock.log.map(function(m, mi){
    var chips = (m.chips && m.chips.length) ? '<div class="pro-ai-chips">'+m.chips.map(function(c, ci){ return '<button type="button" class="pro-pc'+(c.kind==='reset'?' alt':'')+'" data-pc="'+mi+':'+ci+'">'+proEsc_(c.label)+'</button>'; }).join('')+'</div>' : '';
    return '<div class="pro-ai-m '+m.role+'">'+proAnswerHtml_(m.text)+proImgsHtml_(m.images)+proRichHtml_(m.rich)+(m.html?'<div class="pro-menh" style="font-size:12px;line-height:1.6;margin-top:4px">'+m.html+'</div>':'')+chips+(m.provider?'<div class="pro-ai-by">AI: '+proEsc_(m.provider)+'</div>':'')+'</div>'; }).join('');
  el.scrollTop = el.scrollHeight;
}
function proAiContext_(){
  if (_proDock.mode==='customer'){
    var c = (typeof allCustomers!=='undefined' && typeof currentPhone!=='undefined') ? allCustomers.find(function(x){ return x.phone===currentPhone; }) : null;
    if (!c) return { error:'Chưa mở khách nào — mở hồ sơ một khách rồi hỏi lại.' };
    var D = proProfileData_(c), days = proDaysSinceLastOrder_(c.orders, new Date()), rev = _custRev_(c), now = new Date();
    var leadBlock = '';
    try { if (typeof lsRowScore_==='function' && typeof lsAiBlock_==='function'){ var ls = lsRowScore_(c, now.getTime()); leadBlock = lsAiBlock_(ls, typeof lsNextStep_==='function' ? lsNextStep_(ls, c) : null); } } catch(e){ leadBlock = ''; }
    return { text: proCustomerContext_(c, D, days, rev, now, leadBlock), raw: { c:c, D:D, days:days, rev:rev, now:now } };
  }
  var d = (typeof _ov!=='undefined' && _ov) ? _ov.data : null;
  if (!d || typeof _ovScope!=='function') return { error:'Chưa có số liệu doanh số — mở màn 🏠 Tổng quan để tải trước, rồi hỏi lại.' };
  var sc = _ovScope(d);
  return { text: proSalesContext_(sc, d), raw: { s:sc, d:d } };
}
// Hiện 1 bước: chưa đủ lựa chọn → nút chọn; đủ → giá. Thêm nút "↩ Chọn lại" ở bước giá.
function proPriceShow_(item, sel){
  var nx = proPriceNext_(item, sel), first = !sel || (sel.mat==null && sel.size==null), key = item.name;
  _proDock.items[key] = item;
  if (nx.step==='price'){
    var txt = (first ? proPriceInfoText_(item) + '\n\n' : '') + proPricePriceText_(item, nx.variants, sel);
    _proDock.log.push({ role:'bot', text:txt, chips: first ? [] : [{ kind:'reset', label:'↩ Chọn lại', item:key }], provider:'Bảng giá DANH_MUC (tra trực tiếp, không dùng AI)' });
    return;
  }
  var base = first ? proPriceInfoText_(item) + '\n\n' : item.name + (sel.mat ? ' › '+sel.mat : '') + '\n';
  _proDock.log.push({ role:'bot', text: base + 'Chọn ' + PRO_PRICE_FIELD[nx.step].toLowerCase() + ':',
    chips: nx.options.map(function(o){ return { kind:'opt', field:nx.step, val:o, label:o || PRO_PRICE_EMPTY[nx.step], item:key, sel:{ mat:sel.mat==null?null:sel.mat, size:sel.size==null?null:sel.size } }; }) });
}
async function proPriceChip_(mi, ci){
  if (_proDock.busy) return;
  var m = _proDock.log[mi], c = m && m.chips && m.chips[ci]; if (!c) return;
  if (c.kind==='copy'){ proCopy_(c.text).then(function(ok){ if (typeof toast==='function') toast(ok ? '✓ Đã copy câu gửi khách' : 'Không copy được — bôi đen câu rồi Ctrl+C'); }); return; }
  if (c.kind==='name'){
    _proDock.log.push({ role:'user', text:c.label }); _proDock.busy = true;
    _proDock.log.push({ role:'bot', text:'⏳ Đang lấy thông tin sản phẩm…' }); proAiLogRender_();
    var r = await proPriceItemRequest_(typeof gsUrl!=='undefined' ? gsUrl : '', c.label, fetch);
    _proDock.log.pop();
    if (!r.ok) _proDock.log.push({ role:'bot', text:'⚠ '+r.error });
    else if (!r.found) _proDock.log.push({ role:'bot', text:'Không có dòng chi tiết nào cho "'+c.label+'" trong bảng giá. Thử gõ lại tên sản phẩm.' });
    else proPriceShow_(r, { mat:null, size:null });
    _proDock.busy = false; proAiLogRender_(); return;
  }
  var item = _proDock.items[c.item]; if (!item) return;
  if (c.kind==='reset'){ _proDock.log.push({ role:'user', text:'↩ Chọn lại' }); proPriceShow_(item, { mat:null, size:null }); proAiLogRender_(); return; }
  if (c.kind==='opt'){
    var sel = { mat:c.sel.mat, size:c.sel.size }; sel[c.field] = c.val;
    _proDock.log.push({ role:'user', text:c.label }); proPriceShow_(item, sel); proAiLogRender_();
  }
}
// ═══ TRỢ LÝ AI — 📊 Doanh số tính theo BÁO CÁO B (Pos "dữ liệu đơn") + lọc nhanh Hôm nay/Tuần/Tháng/… hoặc chọn ngày (Duyên 2026-11-09) ═══
// NGUYÊN NHÂN GỐC "hỏi AI ra 0đ": chế độ Doanh số đọc số của màn 🏠 Tổng quan (_ov = orgOverview, kỳ cố định theo Tổng quan, KHÔNG phải Báo cáo B),
// không có ô chọn kỳ nên không đổi được ngày/tháng. Nay gọi thẳng action salesReportB (cùng nguồn Báo cáo B) theo khoảng ngày chọn ở thanh lọc của panel.
var PRO_B_TTL_ = 120000;   // cache 2 phút / mỗi khoảng ngày — hỏi liên tiếp không tính lại B
function proRangeInit_(){
  if (_proDock.range) return _proDock.range;
  var r = (typeof _pkQuickRange==='function') ? _pkQuickRange('thisMonth') : null;
  _proDock.range = { quick:'thisMonth', from: r ? r.from : '', to: r ? r.to : '' };
  return _proDock.range;
}
// Tải B (+ phần Sale 30% đơn quầy giống bảng "Theo Sale" của B). deps tiêm vào để test: { fetchB(action,params), errFn() }
async function proSalesBLoad_(from, to, deps){
  deps = deps || {};
  var fetchB = deps.fetchB || function(a, p){ return _srFetch(a, p); };
  var errFn = deps.errFn || function(){ return (typeof _srState!=='undefined' && _srState.lastFetchError) || ''; };
  var cache = _proDock.bCache || (_proDock.bCache = {}), key = from+'|'+to, hit = cache[key];
  if (hit && Date.now()-hit.t < PRO_B_TTL_) return { ok:true, B:hit.B };
  var d = await fetchB('salesReportB', { dateFrom:from, dateTo:to });
  if (!d || d.error) return { ok:false, error: errFn() || (d && d.error) || 'Không tải được Báo cáo B — thử lại.' };
  var store = null;
  try { var ds = await fetchB('storeCaseReport', { dateFrom:from, dateTo:to, noAcct:'1' }); if (ds && ds.ok!==false && !ds.error) store = ds; } catch(e){ /* đơn quầy lỗi/thiếu quyền: B vẫn tính doanh thu Pos như cũ */ }
  var B = proSalesBBuild_(d, store, from, to);
  cache[key] = { t:Date.now(), B:B };
  return { ok:true, B:B };
}
function proSalesBBuild_(d, storeData, from, to){
  var merged = (typeof _srMergeStoreIntoBySale_==='function') ? _srMergeStoreIntoBySale_(d.bySale||[], storeData) : { rows:(d.bySale||[]).map(function(r){ return Object.assign({}, r); }), storeTotal:0, storeOrders:0 };
  var rows = (merged.rows||[]).filter(function(r){ return (r.giaTri||0)>0 || (r.orders||0)>0; }).sort(function(a,b){ return (b.giaTri||0)-(a.giaTri||0); });
  var orders = Number(d.totalOrders)||0, rev = Number(d.totalGiaTri)||0;
  return { from:from||'', to:to||'', rev:rev, orders:orders, aov: orders ? Math.round(rev/orders) : 0, cod:Number(d.totalCod)||0, storeTotal:merged.storeTotal||0, storeOrders:merged.storeOrders||0, rows:rows };
}
function proSalesBContext_(B){
  var money = proMoney_, top = B.rows.slice(0,15);
  return ['LOẠI: doanh số theo Báo cáo B (Pos "dữ liệu đơn"). Kỳ: '+B.from+' → '+B.to,
    'Tổng: doanh thu (giá trị sau giảm giá) '+money(B.rev)+' | '+B.orders+' đơn | TB/đơn '+money(B.aov)+' | COD '+money(B.cod)+(B.storeTotal ? ' | phần sale đơn quầy '+money(B.storeTotal)+' ('+B.storeOrders+' lượt)' : ''),
    'Tiền đơn nhiều sale đã chia đều cho từng sale, số đơn giữ nguyên.',
    'Top '+top.length+' sale theo doanh thu (tên | doanh thu | đơn | TB đơn):'
  ].concat(top.map(function(r){ return '- '+proClip_(r.name,40)+' | '+money(r.giaTri)+' | '+(r.orders||0)+' | '+money(r.orders ? Math.round(r.giaTri/r.orders) : 0); })).join('\n');
}
function proSalesBIntent_(q){
  var n = proNorm_(q);
  if (/\btop\b|cao nhat|dan dau|xep hang|nhieu nhat|tung sale|theo sale|ai ban/.test(n)) return 'top';
  return proIntent_('sales', q);
}
// Top 3 cao nhất + top 3 thấp nhất (thấp nhất = sale CÓ đơn, xếp tăng dần; không lặp người đã nằm trong top 3 khi ít sale: ≤3 sale → chỉ có 'best').
// rows đã sắp giảm dần theo doanh thu (proSalesBBuild_). Dùng chung cho dòng chữ và biểu đồ thanh của TÓM TẮT.
function proSalesBBestWorst_(rows){
  rows = rows || [];
  var best = rows.slice(0, 3), rest = rows.slice(3).filter(function(r){ return (r.orders||0) > 0; });
  var worst = rest.slice().sort(function(a,b){ return (a.giaTri||0)-(b.giaTri||0); }).slice(0, 3);
  return { best:best, worst:worst };
}
function proRuleSalesB_(intent, B){
  var money = proMoney_, head = 'Báo cáo B (Pos) · '+B.from+' → '+B.to;
  if (!B.orders && !(B.rev>0) && !B.rows.length) return head+':\nKhông có đơn nào trong khoảng này. Chọn kỳ khác ở thanh lọc phía trên (vd Tháng trước).';
  var rows = B.rows, total = rows.reduce(function(s,r){ return s+(r.giaTri||0); },0);
  var line = function(r,i){ return (i+1)+'. '+r.name+' — '+money(r.giaTri)+' · '+(r.orders||0)+' đơn'; };
  var store = B.storeTotal ? ['(Bảng theo sale đã cộng thêm phần sale đơn quầy '+money(B.storeTotal)+'.)'] : [];   // chỉ còn dùng ở intent 'top'; TÓM TẮT đã bỏ câu này (Duyên 16/11)
  if (intent==='summary'){
    var bw = proSalesBBestWorst_(rows), fmt = function(r,i){ return (i+1)+'. '+r.name+' ('+money(r.giaTri)+')'; };
    return [head+':', 'Doanh thu '+money(B.rev)+' · '+B.orders+' đơn · TB/đơn '+money(B.aov)+' · COD '+money(B.cod)+'.']
      .concat(bw.best.length ? ['Top 3 doanh thu tốt nhất: '+bw.best.map(fmt).join(' · ')] : [], bw.worst.length ? ['Top 3 doanh thu thấp nhất: '+bw.worst.map(fmt).join(' · ')] : []).join('\n');
  }
  if (intent==='top') return [head+' — xếp theo doanh thu:'].concat(rows.slice(0,10).map(line), store).join('\n');
  if (intent==='support'){
    var low = rows.filter(function(r){ return (r.orders||0)>0; }).slice().sort(function(a,b){ return (a.giaTri||0)-(b.giaTri||0); }).slice(0,5);
    if (!low.length) return head+':\nChưa có sale nào có đơn trong khoảng này.';
    return [head+' — doanh thu thấp nhất (Báo cáo B chưa có KPI nên xếp theo doanh thu):'].concat(low.map(function(r){ return '• '+r.name+': '+money(r.giaTri)+' · '+(r.orders||0)+' đơn'; })).join('\n');
  }
  if (intent==='notable'){
    var Bl = [];
    if (rows.length){ Bl.push('Dẫn đầu: '+rows[0].name+' ('+money(rows[0].giaTri)+').');
      if (rows.length>2 && total>0 && rows[0].giaTri/total>0.4) Bl.push('Doanh thu tập trung: '+rows[0].name+' chiếm '+Math.round(rows[0].giaTri/total*100)+'% — phụ thuộc nhiều vào 1 người.');
      var ao = rows.filter(function(r){ return (r.orders||0)>=3; }).sort(function(a,b){ return b.giaTri/b.orders - a.giaTri/a.orders; })[0];
      if (ao) Bl.push('TB đơn cao nhất: '+ao.name+' ('+money(Math.round(ao.giaTri/ao.orders))+'/đơn, '+ao.orders+' đơn).'); }
    Bl.push('Cả kỳ '+B.orders+' đơn, TB '+money(B.aov)+'/đơn.');
    return head+':\n'+Bl.slice(0,4).map(function(x){ return '• '+x; }).join('\n');
  }
  return PRO_RULE_HELP;
}
function proRuleSalesBAnswer_(question, B){ var it = proSalesBIntent_(question); return it ? proRuleSalesB_(it, B) : PRO_RULE_HELP; }
// Thanh lọc ngày trong panel (chỉ hiện ở chế độ Doanh số): viên thuốc nhanh dùng chung (qrPillsHtml_ + _pkQuickRange) + 2 ô chọn ngày
function proRangeBarHtml_(){
  var r = proRangeInit_();
  var pills = (typeof qrPillsHtml_==='function') ? qrPillsHtml_(r.quick, 'proAiQuick_(this.value)') : '';
  return pills + '<span class="pro-ai-dates"><input type="date" id="pro-ai-from" value="'+proEsc_(r.from)+'" onchange="proAiDates_()" aria-label="Từ ngày"><span>→</span><input type="date" id="pro-ai-to" value="'+proEsc_(r.to)+'" onchange="proAiDates_()" aria-label="Đến ngày"></span>';
}
function proRangeRender_(){
  var el = document.getElementById('pro-ai-range'); if (!el) return;
  var on = _proDock.mode==='sales'; el.style.display = on ? '' : 'none';
  if (on) el.innerHTML = proRangeBarHtml_();
}
function proRangeSync_(){ var r = proRangeInit_(), f = document.getElementById('pro-ai-from'), t = document.getElementById('pro-ai-to'); if (f) f.value = r.from||''; if (t) t.value = r.to||''; }
function proRangeAsk_(){ if (_proDock.busy) return; var q = document.getElementById('pro-ai-q'); if (!q) return; q.value = 'Tóm tắt doanh số kỳ này'; proAiSend_(); }
function proAiQuick_(key){
  var r = proRangeInit_();
  if (key==='custom'){ r.quick = 'custom'; return; }
  var q = (typeof _pkQuickRange==='function') ? _pkQuickRange(key) : null; if (!q) return;
  r.quick = key; r.from = q.from; r.to = q.to; proRangeSync_(); proRangeAsk_();
}
function proAiDates_(){
  var r = proRangeInit_(), f = document.getElementById('pro-ai-from'), t = document.getElementById('pro-ai-to');
  r.from = (f && f.value) || ''; r.to = (t && t.value) || ''; r.quick = 'custom';
  var g = document.querySelector('#pro-ai-range .qr-pills');
  if (g){ Array.prototype.forEach.call(g.querySelectorAll('button'), function(b){ b.classList.remove('on'); }); var s = g.querySelector('select'); if (s){ s.value = ''; s.classList.remove('on'); } }
  if (r.from && r.to && r.from<=r.to) proRangeAsk_();
}
async function proAiSalesCtx_(){
  var r = proRangeInit_();
  if (!r.from && !r.to){   // để trống cả 2 ngày = tính TOÀN BỘ đơn → quá 55s như lỗi Báo cáo B cũ; tự đặt Tháng này
    var q = (typeof _pkQuickRange==='function') ? _pkQuickRange('thisMonth') : null;
    if (q){ r.quick = 'thisMonth'; r.from = q.from; r.to = q.to; proRangeRender_(); }
  }
  if (r.from && r.to && r.from>r.to) return { error:'Ngày bắt đầu lớn hơn ngày kết thúc — chọn lại khoảng ngày.' };
  var res = await proSalesBLoad_(r.from, r.to);
  if (!res.ok) return { error:res.error };
  return { text: proSalesBContext_(res.B), raw:{ B:res.B } };
}
async function proAiSendSales_(question, q){
  _proDock.log.push({ role:'user', text:question }); q.value = ''; _proDock.busy = true;
  _proDock.log.push({ role:'bot', text:'⏳ Đang tải Báo cáo B…' }); proAiLogRender_();
  var ctx; try { ctx = await proAiSalesCtx_(); } catch(e){ ctx = { error:String(e&&e.message||e) }; }
  _proDock.log.pop();
  if (ctx.error){ _proDock.log.push({ role:'bot', text:'⚠ '+ctx.error }); _proDock.busy = false; proAiLogRender_(); return; }
  if (PRO_AI_ENGINE==='rule'){
    _proDock.log.push({ role:'bot', text:proRuleSalesBAnswer_(question, ctx.raw.B), rich:proRichSalesB_(proSalesBIntent_(question), ctx.raw.B), provider: proSalesBIntent_(question)==='summary' ? '' : 'Quy tắc · Báo cáo B (không dùng AI)' }); _proDock.busy = false; proAiLogRender_(); return;
  }
  var hist = _proDock.log.slice(0,-1).filter(function(m){ return m.text.indexOf('⏳')!==0; });
  _proDock.log.push({ role:'bot', text:'⏳ Đang hỏi AI…' }); proAiLogRender_();
  var r = await proAskRequest_(typeof gsUrl!=='undefined' ? gsUrl : '', proAskPrompt_(ctx.text, question, hist), fetch);
  _proDock.log.pop(); _proDock.log.push(r.ok ? { role:'bot', text:r.text, provider:r.provider } : { role:'bot', text:'⚠ '+r.error });
  _proDock.busy = false; proAiLogRender_();
}
// 2026-11-18 (Duyên: gõ "mặt di lặc" ở tab Doanh số → "chưa hiểu câu này" dù bảng giá có "MẶT CỔ DI LẶC"): NGUYÊN NHÂN GỐC — chỉ tra bảng giá khi câu có chữ "giá" (proPriceIntent_)
// hoặc đang ở tab 💰; các tab khác trả PRO_RULE_HELP. Nay ở chế độ quy tắc, câu mà tab hiện tại KHÔNG hiểu mà trông giống TÊN SẢN PHẨM (2–8 từ, không phải SĐT/số) thì thử tra bảng giá trước.
function proRuleUnderstands_(mode, q){
  if (mode==='sales') return !!proSalesBIntent_(q);
  if (mode==='leads') return !!proLeadsIntent_(q);
  return !!proIntent_(mode, q);
}
function proLooksLikeProduct_(q){
  var n = proNorm_(q).trim();
  if (!n || n.length>80 || /^[\d\s.+()-]+$/.test(n)) return false;
  var w = n.split(/\s+/).length; return w>=2 && w<=8;
}
function proStockIntent_(q){
  var n = proNorm_(q);
  if (/(^|[^a-z])(con hang|het hang|ton kho|ton bao nhieu|check ton|check kho|kiem kho|kiem tra kho)([^a-z]|$)/.test(n)) return true;
  if (/(^|\s)c[òo]n (không|khong|ko)\s*\??$/i.test(String(q).normalize().trim())) return true;
  return /[a-z0-9]{2,}-[a-z0-9]{2,}/.test(n) && /(^|[^a-z])(con|ton)([^a-z]|$)/.test(n);
}
async function proStockRequest_(gsUrl, question, fetchFn, force){   // force=true: tab 📦 Tồn kho → gõ trần tên SP cũng tra (không cần "còn hàng")
  try {
    if (!gsUrl) throw 'chưa có link GAS';
    var r = await fetchFn(gsUrl + '?action=tonKhoAsk&q=' + encodeURIComponent(question.slice(0,200)) + (force ? '&force=1&md=1' : ''));
    var d = await r.json();
    if (d.ok) return d.text || 'Chưa rõ mặt hàng.';
    throw d.error;
  } catch(e){ return '⚠ Không tra được: ' + (e&&e.message||e); }
}
// ── 🔮 TÍNH MỆNH (Duyên 2026-12-10/11, bước 2b): nhập năm sinh hoặc ngày sinh → mệnh theo ÂM LỊCH + nạp âm + màu hợp/sinh/tránh + câu gửi khách (nút Copy).
// Công thức nằm ở js/79-b-menh-tinh.js (nguồn duy nhất: menhParse_/menhTinh_/menhReply_); đây chỉ trình bày. Trả {role,text,chips,provider} để đưa vào nhật ký.
function proMenhAnswer_(question){
  if (typeof menhParse_ !== 'function' || typeof menhTinh_ !== 'function') return { role:'bot', text:'Chưa nạp được thư viện tính mệnh — bấm Ctrl+F5 rồi thử lại.' };
  var p = menhParse_(question);
  if (!p) return { role:'bot', text:'Chưa thấy năm sinh. Gõ năm sinh (vd 1990) hoặc ngày sinh đầy đủ (vd 15/03/1990).' };
  if (!p.hasDate && /\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{4}|\d{4}[\/.\-]\d{1,2}[\/.\-]\d{1,2}/.test(String(question))) return { role:'bot', text:'Ngày sinh không hợp lệ (vd 31/02 không có). Kiểm tra lại ngày/tháng, hoặc chỉ gõ năm sinh.' };   // đừng lặng lẽ bỏ ngày rồi tính theo năm
  var r = menhTinh_(p.year, p.hasDate ? p.month : 0, p.hasDate ? p.day : 0);
  if (!r || !r.ok) return { role:'bot', text:(r && r.error) || 'Không tính được mệnh.' };
  var low = function(a){ return a.join(', ').toLowerCase(); };
  var t = '🔮 ' + (r.hasDate ? 'Sinh ngày ' + r.src : 'Sinh năm ' + r.year) + ' → năm ' + r.canChi + ', MỆNH ' + r.hanh.toUpperCase() + ' (' + r.napAm + ' – ' + r.napAmY + ')';
  if (r.hasDate) t += '\nÂm lịch: ' + r.lunarDate + (r.beforeTet ? ' — sinh TRƯỚC Tết nên tính theo năm âm ' + r.lunarYear + ' (dương ' + r.year + ')' : '');
  t += '\n🎨 Màu tương hợp (cùng mệnh ' + r.hanh + '): ' + low(r.tuongHop) +
       '\n🌱 Màu tương sinh (hành ' + r.hanhSinh + ' sinh ' + r.hanh + '): ' + low(r.tuongSinh) +
       '\n⚠️ Màu nên tránh (hành ' + r.hanhKhac + ' khắc ' + r.hanh + '): ' + low(r.canTranh);
  if (r.needDate) t += '\n(Chỉ có năm sinh: nếu sinh tháng 1–2 dương lịch, cần ngày sinh đầy đủ dd/mm/yyyy để biết trước hay sau Tết.)';
  var reply = typeof menhReply_ === 'function' ? menhReply_(r) : '';
  var da = typeof menhDaReply_ === 'function' ? menhDaReply_(r) : '';   // 💎 gợi ý đá ngọc theo mệnh (Duyên 2026-12-17): hiện câu gợi ý + nút Copy RIÊNG
  if (da) t += '\n💎 Gợi ý đá ngọc: ' + da.split('\n\n💎')[0].replace(/\n/g, ' ');
  var chips = [];
  if (reply) chips.push({ kind:'copy', label:'📋 Copy câu gửi khách', text:reply });
  if (da) chips.push({ kind:'copy', label:'💎 Copy gợi ý đá ngọc', text:da });
  return { role:'bot', text:t, chips: chips, provider:'Tính mệnh theo âm lịch (tính tại chỗ, không dùng AI)' };
}
// 💎 Hỏi Ý NGHĨA đá/ngọc ("ý nghĩa thạch anh tóc vàng", "ngọc bích có tác dụng gì"): tra bảng team chốt ở js/79 (menhDaHoi_/menhDaYNghia_), không gọi AI.
// Trả null nếu câu không phải hỏi ý nghĩa đá/ngọc. Tourmaline có lưu ý tỳ hưu/hồ ly CHỈ hiện cho sale, KHÔNG nằm trong bản copy gửi khách.
function proDaNgocAnswer_(question){
  if (typeof menhDaHoi_ !== 'function' || typeof menhDaYNghia_ !== 'function') return null;
  var list = menhDaHoi_(String(question || '')); if (!list.length) return null;
  var txt = menhDaYNghia_(list), luu = typeof menhDaLuuY_ === 'function' ? menhDaLuuY_(list) : '';
  return { role:'bot', text: txt + (luu ? '\n⚠ ' + luu : ''), chips:[{ kind:'copy', label:'📋 Copy ý nghĩa gửi khách', text:txt }], provider:'Bảng đá ngọc của team (tra trực tiếp, không dùng AI)' };
}
// ── 🔢 CHỈ SỐ (Duyên 2026-12-10): nhập ngày sinh đầy đủ → 3 cụm ngày/tháng/năm, mỗi cụm cộng về 1 số, giữ 11/22/33/44. Công thức ở js/79-c-than-so-hoc.js (chiSoTim_/chiSoText_); đây chỉ trình bày.
function proChiSoAnswer_(question){
  if (typeof chiSoTim_ !== 'function' || typeof chiSoText_ !== 'function') return { role:'bot', text:'Chưa nạp được thư viện chỉ số — bấm Ctrl+F5 rồi thử lại.' };
  var r = chiSoTim_(question);
  if (!r.found) return { role:'bot', text:'Chưa thấy ngày sinh đầy đủ. Gõ ngày/tháng/năm sinh, vd 15/03/1992.' };
  if (!r.ok) return { role:'bot', text:'Ngày sinh không hợp lệ (vd 31/02 không có, năm từ 1900). Kiểm tra lại ngày/tháng/năm.' };
  var t = chiSoText_(r);
  return { role:'bot', text:t, chips:[{ kind:'copy', label:'📋 Copy chỉ số', text:'Chỉ số ngày sinh ' + r.label + ': ' + r.ngay.v + ' · ' + r.thang.v + ' · ' + r.nam.v + ' | đường đời ' + r.duongDoi.v + ' | năm ' + r.namCaNhan.nam + ': ' + r.namCaNhan.v }], provider:'Chỉ số thần số học (tính tại chỗ, không dùng AI)' };
}
function proCopy_(text){
  try { if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function(){ return true; }, function(){ return proCopyOld_(text); }); } catch(e){}
  return Promise.resolve(proCopyOld_(text));
}
function proCopyOld_(text){
  try { var ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(ta); ta.select(); var ok = document.execCommand('copy'); ta.remove(); return !!ok; } catch(e){ return false; }
}
// Hỏi MỆNH theo năm sinh (không cần mở khách): "sinh năm 1990", "1985 mệnh gì", "tuổi 1992 hợp màu gì", hoặc chỉ gõ "1990". Dùng đúng bảng mệnh/màu của hồ sơ khách (menhFromYear / menhBoxHtml, js/04).
function proMenhYear_(question){
  var s = String(question || '');
  var dm = (typeof menhParse_ === 'function') ? menhParse_(s) : null;   // có ngày sinh đầy đủ (15/03/1990, 1990-03-15…) → thay bằng năm để xét phần chữ còn lại
  if (dm && dm.hasDate){ var dt = s.match(/\d{1,4}[\/\-.]\d{1,2}[\/\-.]\d{1,4}/); if (dt) s = s.replace(dt[0], ' ' + dm.year + ' '); }
  var m = s.match(/(?:^|[^\d])((?:19|20)\d{2})(?!\d)/); if (!m) return '';
  var rest = s.replace(m[1], '').replace(/[\s.,!?:;\-–]+/g, ' ').trim().toLowerCase();
  var strip = rest.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  if (!strip || /\b(menh|sinh|tuoi|nam sinh|mau|hop|khac|ngu hanh|kim|moc|thuy|hoa|tho)\b/.test(strip)) return m[1];
  return '';
}
// Ngày sinh đầy đủ trong câu hỏi mệnh → 'YYYY-MM-DD' (để hộp mệnh tính theo âm lịch); không có → ''
function proMenhDate_(question){
  if (typeof menhParse_ !== 'function' || typeof menhIso_ !== 'function') return '';
  return menhIso_(menhParse_(String(question || '')));
}
// Tính mệnh cho nút 🔮: raw = "1990" hoặc "15/03/1990". Trả { ok, error?, warn?, html?, reply? } — thuần, không đụng DOM (test được).
function proMenhCompute_(raw, xungHo){
  if (typeof menhParse_ !== 'function' || typeof menhTinh_ !== 'function' || typeof menhBoxHtml !== 'function') return { ok:false, error:'Chưa tải xong bộ tính mệnh — bấm Ctrl+F5 rồi thử lại.' };
  var txt = String(raw == null ? '' : raw).trim();
  if (!txt) return { ok:false, error:'Nhập năm sinh (VD 1990) hoặc ngày tháng năm sinh (VD 15/03/1990).' };
  var p = menhParse_(txt);
  if (!p) return { ok:false, error:'Chưa thấy năm sinh hợp lệ. Nhập VD 1990 hoặc 15/03/1990.' };
  if (p.year > new Date().getFullYear()) return { ok:false, error:'Năm sinh ' + p.year + ' chưa hợp lệ (từ 1900 đến năm nay).' };
  var r = menhTinh_(p.year, p.month, p.day);
  if (!r.ok) return { ok:false, error:r.error };
  var warn = (!p.hasDate && /\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4}/.test(txt)) ? 'Ngày tháng không hợp lệ nên mình tính theo năm ' + p.year + '.' : '';
  return { ok:true, warn:warn, html:menhBoxHtml(String(p.year), menhIso_(p)), reply:menhReply_(r, { xungHo: xungHo || 'chị' }), da:(typeof menhDaReply_==='function' ? menhDaReply_(r, { xungHo: xungHo || 'chị' }) : '') };
}
function proMenhOpen_(){
  var old = document.getElementById('pro-menh'); if (old) old.remove();
  var ov = document.createElement('div'); ov.id = 'pro-menh';
  ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:12px';
  var inp = 'border:1px solid var(--border);border-radius:8px;padding:7px 9px;background:var(--surface);color:var(--text);font-size:13px';
  ov.innerHTML = '<div style="background:var(--surface);color:var(--text);border-radius:12px;max-width:460px;width:100%;max-height:calc(var(--vh,1vh)*88);overflow:auto;padding:14px 16px;box-shadow:0 10px 40px rgba(0,0,0,.3)">'
    + '<div style="display:flex;align-items:center;margin-bottom:6px"><b style="font-size:15px">🔮 Tính mệnh</b><span style="flex:1"></span><button type="button" data-menh="close" style="border:0;background:none;font-size:22px;cursor:pointer;color:var(--muted)" aria-label="Đóng">×</button></div>'
    + '<div style="font-size:12px;color:var(--muted);margin-bottom:8px">Nhập <b>năm sinh</b> hoặc <b>ngày tháng năm sinh</b> của khách. Có ngày sinh đầy đủ thì tính theo âm lịch (đúng cả người sinh trước Tết).</div>'
    + '<div style="display:flex;gap:6px;flex-wrap:wrap"><input id="pro-menh-in" type="text" inputmode="numeric" maxlength="10" autocomplete="off" placeholder="1990 hoặc 15/03/1990" style="flex:1;min-width:150px;' + inp + '">'
    + '<select id="pro-menh-xh" style="' + inp + '" title="Cách xưng hô trong câu gửi khách"><option>chị</option><option>anh</option><option>bạn</option></select>'
    + '<button type="button" data-menh="go" class="btn primary">Tính</button></div>'
    + '<div id="pro-menh-out" style="margin-top:10px;font-size:12.5px;line-height:1.6"></div>'
    + '<div id="pro-menh-act" style="display:none;margin-top:8px"><div style="font-size:11.5px;color:var(--muted);margin-bottom:3px">Câu gửi khách (sửa được):</div>'
    + '<textarea id="pro-menh-reply" rows="8" style="width:100%;box-sizing:border-box;' + inp + ';font-size:12.5px;line-height:1.5"></textarea>'
    + '<div style="display:flex;align-items:center;gap:8px;margin-top:6px"><button type="button" data-menh="copy" class="btn primary">📋 Sao chép câu gửi khách</button><span id="pro-menh-msg" style="font-size:11.5px"></span></div></div>'
    + '<div id="pro-menh-dact" style="display:none;margin-top:10px;border-top:1px dashed var(--border);padding-top:8px"><div style="font-size:11.5px;color:var(--muted);margin-bottom:3px">💎 Gợi ý đá ngọc theo mệnh — copy RIÊNG (sửa được):</div>'
    + '<textarea id="pro-menh-da" rows="9" style="width:100%;box-sizing:border-box;' + inp + ';font-size:12.5px;line-height:1.5"></textarea>'
    + '<div style="display:flex;align-items:center;gap:8px;margin-top:6px"><button type="button" data-menh="copyda" class="btn primary">💎 Sao chép gợi ý đá ngọc</button><span id="pro-menh-dmsg" style="font-size:11.5px"></span></div></div></div>';
  document.body.appendChild(ov);
  var $ = function(id){ return ov.querySelector('#' + id); };
  function go(){
    var r = proMenhCompute_($('pro-menh-in').value, $('pro-menh-xh').value), out = $('pro-menh-out'), act = $('pro-menh-act');
    $('pro-menh-msg').textContent = '';
    if (!r.ok){ out.innerHTML = '<span style="color:#dc2626">' + proEsc_(r.error) + '</span>'; act.style.display = 'none'; $('pro-menh-dact').style.display = 'none'; return; }
    out.innerHTML = (r.warn ? '<div style="color:#b45309;margin-bottom:4px">⚠ ' + proEsc_(r.warn) + '</div>' : '') + r.html;
    $('pro-menh-reply').value = r.reply; act.style.display = 'block';
    $('pro-menh-da').value = r.da || ''; $('pro-menh-dact').style.display = r.da ? 'block' : 'none'; $('pro-menh-dmsg').textContent = '';
  }
  ov.onclick = function(e){ var t = e.target; if (!t.closest) return;
    if (t === ov || t.closest('[data-menh="close"]')){ ov.remove(); return; }
    if (t.closest('[data-menh="go"]')){ go(); return; }
    var isDa = !!t.closest('[data-menh="copyda"]');
    if (isDa || t.closest('[data-menh="copy"]')){
      var ta = $(isDa ? 'pro-menh-da' : 'pro-menh-reply'), msg = $(isDa ? 'pro-menh-dmsg' : 'pro-menh-msg'), done = function(ok){ msg.style.color = ok ? '#047857' : '#b91c1c'; msg.textContent = ok ? '✓ Đã sao chép — dán vào khung chat' : 'Không sao chép được, hãy bôi đen và Ctrl+C'; };
      try { if (navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(ta.value).then(function(){ done(true); }, function(){ ta.select(); done(document.execCommand && document.execCommand('copy')); }); }
        else { ta.select(); done(document.execCommand && document.execCommand('copy')); } } catch(e2){ done(false); }
    }
  };
  $('pro-menh-in').addEventListener('keydown', function(e){ if (e.key === 'Enter'){ e.preventDefault(); go(); } });
  $('pro-menh-in').focus();
}
// ── HỎI AI KIẾN THỨC → TRẢ MẪU TIN NHẮN (2026-12-10, Duyên: hỏi "tư vấn túi tiền" thì AI gửi lại tin nhắn mẫu tư vấn túi tiền) ──
// Tra thẳng kho Mẫu tin nhắn (đã duyệt) + kho Viết tắt (mẫu quick reply) — KHÔNG gọi AI. Chỉ chạy khi câu hỏi có ý hỏi mẫu/kiến thức (tư vấn, chào, chốt, xử lý từ chối, bảo hành, size… hoặc "là gì/ý nghĩa/công dụng/mẫu/tin nhắn"); câu chỉ có tên sản phẩm vẫn tra bảng giá như cũ.
var PRO_TPL_STOP = ['tu','van','tin','nhan','mau','cho','ve','gui','lai','hay','giup','minh','toi','em','chi','khach','noi','dung','hoi','ai','la','gi','nhu','the','nao','nen','sao','cua','voi','mot','cac','nhung','di','nhe','xin','can','muon','viet','soan','kich','ban','cau','tra','loi','kien','thuc','y','nghia','cong','tac','dung','giai','thich','giong','chot','don','xu','ly','bao','hanh','size','tiep','chao','sau','mua','giuc','chuyen','khoan','dat','suy','nghi','tu choi'];
var PRO_TPL_INTENTS = [
  { re: /\btu van\b/, label: 'tư vấn', ab: /^[1-6]?TV/i },
  { re: /\b(tiep can|chao khach|chao hoi|mo dau)\b/, label: 'tiếp cận / chào', ab: /^[1-6]?TC/i },
  { re: /\b(chot don|chot)\b/, label: 'chốt đơn', ab: /^[1-6]?C\d/i },
  { re: /\b(xu ly|tu choi|dat qua|qua dat|suy nghi|so lua dao)\b/, label: 'xử lý từ chối', ab: /^[1-6]?XL/i },
  { re: /\bbao hanh\b/, label: 'bảo hành', ab: /^[1-6]?BH/i },
  { re: /\b(do size|size|chinh sach)\b/, label: 'size / chính sách', ab: /^[1-6]?(HD|CS)/i },
  { re: /\b(giuc|chuyen khoan)\b/, label: 'giục chuyển khoản', ab: /^[1-6]?G\d/i }
];
function proTplPlan_(question){
  var n = proNorm_(question).replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim(); if (!n) return null;
  n = n.replace(/\btui tien\b/g,'tui').replace(/\bkim tien\b/g,'kim').replace(/\bphong thuy\b/g,' ');
  var intent = null; PRO_TPL_INTENTS.some(function(it){ if (it.re.test(n)){ intent = it; return true; } return false; });
  var knowledge = /\b(mau|tin nhan|kien thuc|y nghia|cong dung|tac dung|la gi|the nao|nhu nao|giai thich|noi gi|noi sao)\b/.test(n);
  if (!intent && !knowledge) return null;
  var vm = n.match(/\bgiong\s*([1-6])\b/), voice = vm ? vm[1] : '1';
  var words = n.split(' ').filter(function(w){ return w && w.length>1 && PRO_TPL_STOP.indexOf(w)<0 && !/^\d+$/.test(w); });
  if (!words.length) return null;
  return { words: words, intent: intent, voice: voice };
}
// deps = { tpls:[mẫu đã duyệt], vts:[viết tắt], search:tplSearch, vtSearch:_tplVtSearch, fold }
function proTplFind_(plan, deps){
  var q = plan.words.join(' '), fold = deps.fold || proNorm_, ws = plan.words.map(fold);
  var strong = function(hay){ var h = fold(hay); return ws.some(function(w){ return h.indexOf(w) >= 0; }); };
  var tpls = (deps.search ? deps.search(deps.tpls || [], q) : []).filter(function(t){ return strong([t.abbr,t.product,t.topic,t.tags,t.title].join(' ')); }).slice(0,3);
  var vts = (deps.vtSearch ? deps.vtSearch(q) : []).filter(function(s){ return strong([s.abbr,s.keyword,s.nhom].join(' ')); });
  var note = '';
  if (plan.intent){ var byI = vts.filter(function(s){ return plan.intent.ab.test(String(s.abbr||'')); }); if (byI.length) vts = byI; else if (vts.length) note = 'Chưa có mẫu "'+plan.intent.label+'" riêng cho từ khoá này — đây là các mẫu liên quan.'; }
  var byV = vts.filter(function(s){ return /^[1-6]/.test(String(s.abbr||'')) ? String(s.abbr).charAt(0)===plan.voice : true; });
  var hasVoice = vts.some(function(s){ return /^[1-6]/.test(String(s.abbr||'')); });
  if (byV.length) vts = byV;
  vts = vts.slice(0,4);
  if (!tpls.length && !vts.length) return null;
  return { tpls: tpls, vts: vts, note: note, voiceShown: hasVoice ? plan.voice : '' };
}
function proTplHtml_(res, resolve){
  var esc = function(x){ return String(x==null?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }, rs = resolve || function(x){ return x; }, h = '';
  var card = function(title, texts){ return '<div style="background:var(--surface);border:1px solid var(--border);border-radius:9px;padding:9px 11px;margin:6px 0"><div style="font-weight:700;font-size:12.5px;margin-bottom:4px">'+esc(title)+'</div>'+texts.map(function(tx){ var t = String(tx||''); return '<div style="display:flex;gap:8px;align-items:flex-start;margin-bottom:4px"><div style="font-size:12.5px;white-space:pre-wrap;flex:1">'+esc(t)+'</div><button type="button" class="btn sm primary" style="flex-shrink:0" onclick="_tplCopyText(decodeURIComponent(\''+encodeURIComponent(t)+'\'),this)">📋 Copy</button></div>'; }).join('')+'</div>'; };
  res.tpls.forEach(function(t){ h += card('💬 '+(t.title||''), [t.content]); });
  res.vts.forEach(function(s){ h += card('⌨️ '+(s.abbr||''), (Array.isArray(s.options)?s.options:[]).slice(0,3).map(rs)); });
  return (res.note ? '<div style="font-size:12px;color:var(--muted);margin-bottom:4px">'+esc(res.note)+'</div>' : '')+h+(res.voiceShown ? '<div style="font-size:11.5px;color:var(--muted)">Đang hiện giọng '+res.voiceShown+' — thêm "giọng 2…6" vào câu hỏi để đổi giọng.</div>' : '');
}
async function proAiSend_(){
  if (_proDock.busy) return;
  var q = document.getElementById('pro-ai-q'), question = (q.value||'').trim(); if (!question) return;
  if (_proDock.mode==='chiso'){   // 🔢 Chỉ số: tính tại chỗ bằng js/79-c, không gọi AI
    _proDock.log.push({ role:'user', text:question }); q.value = '';
    _proDock.log.push(proChiSoAnswer_(question)); proAiLogRender_(); return;
  }
  var daAns = (_proDock.mode==='chiso' || typeof proDaNgocAnswer_ !== 'function') ? null : proDaNgocAnswer_(question);   // 💎 hỏi ý nghĩa đá/ngọc ở MỌI chế độ (trừ 🔢): tra bảng, không đi hỏi giá/AI
  if (daAns){ _proDock.log.push({ role:'user', text:question }); q.value = ''; _proDock.log.push(daAns); proAiLogRender_(); return; }
  if (_proDock.mode==='menh'){   // 🔮 Tính mệnh: tính tại chỗ bằng js/79 (âm lịch), không gọi AI
    _proDock.log.push({ role:'user', text:question }); q.value = '';
    _proDock.log.push(proMenhAnswer_(question)); proAiLogRender_(); return;
  }
  var menhY = _proDock.mode==='stock' ? '' : proMenhYear_(question);   // 📦 Tồn kho: mã hàng toàn số (vd 2020) không bị hiểu thành năm sinh
  if (menhY && typeof menhBoxHtml === 'function'){
    _proDock.log.push({ role:'user', text:question }); q.value = '';
    var okY = typeof menhYearValid === 'function' && menhYearValid(menhY), menhIso = proMenhDate_(question);
    _proDock.log.push(okY ? { role:'bot', text:'', html:menhBoxHtml(menhY, menhIso), provider:'Bảng mệnh theo năm/ngày sinh (tra trực tiếp, không dùng AI)' } : { role:'bot', text:'Năm sinh '+menhY+' chưa hợp lệ (từ 1900 đến năm nay).' });
    proAiLogRender_(); return;
  }
  if (_proDock.mode==='stock' || proStockIntent_(question)){   // chế độ 📦 Tồn kho (nút bấm): mọi câu hỏi đều tra tồn; chế độ khác vẫn tự nhận từ khoá "còn hàng/tồn kho"
    _proDock.log.push({ role:'user', text:question }); q.value = ''; _proDock.busy = true;
    _proDock.log.push({ role:'bot', text:'⏳' }); proAiLogRender_();
    var st = await proStockRequest_(typeof gsUrl!=='undefined' ? gsUrl : '', proScrub_(question), fetch, _proDock.mode==='stock');
    _proDock.log.pop(); _proDock.log.push({ role:'bot', text:st, provider:'Tồn kho' });
    _proDock.busy = false; proAiLogRender_(); return;
  }
  // Hỏi GIÁ: ở chế độ 💰, hoặc câu có từ "giá" mà các chế độ khác "chưa hiểu" → tra thẳng bảng giá (không cần mở khách/Tổng quan)
  if (_proDock.mode==='price' || (proPriceIntent_(question) && !proIntent_(_proDock.mode, question))){
    _proDock.log.push({ role:'user', text:question }); q.value = ''; _proDock.busy = true;
    _proDock.log.push({ role:'bot', text:'⏳ Đang tra bảng giá…' }); proAiLogRender_();
    var comboOnly = _proDock.mode==='price' && !!(document.getElementById('pro-ai-combo') && document.getElementById('pro-ai-combo').checked);
    var pr = await proPriceRequest_(typeof gsUrl!=='undefined' ? gsUrl : '', proScrub_(question), fetch, 30000, comboOnly);
    _proDock.log.pop();
    var pm = { role:'bot', text:proPriceFormat_(pr), images:proComboImages_(pr.combos), provider:comboOnly ? 'Combo có sẵn (tra trực tiếp, không dùng AI)' : 'Bảng giá DANH_MUC (tra trực tiếp, không dùng AI)' };
    if (pr.ok && !pr.found && (pr.suggestions||[]).length){ pm.text = proPriceNotFoundText_(); pm.chips = pr.suggestions.slice(0,8).map(function(n){ return { kind:'name', label:n }; }); }   // gợi ý thành nút bấm → xem thông tin + giá
    _proDock.log.push(pm);
    _proDock.busy = false; proAiLogRender_(); return;
  }
  if (['price','stock','leads','sales'].indexOf(_proDock.mode)<0 && !proRuleUnderstands_(_proDock.mode, question) && typeof tplSearch==='function'){
    var tplan = proTplPlan_(question);
    if (tplan){
      _proDock.busy = true;
      try {
        if (typeof loadMsgTemplates==='function' && (!_msgTplLoadedAt || Date.now()-_msgTplLoadedAt>300000)) await loadMsgTemplates();
        if (typeof loadVietTat==='function' && typeof _vtSt!=='undefined' && !(_vtSt.list||[]).length) await loadVietTat(false);
      } catch(e){}
      var tres = null;
      try { tres = proTplFind_(tplan, { tpls:(typeof _msgTemplates!=='undefined'?_msgTemplates:[]).filter(function(t){ return t.status==='approved'; }), search:tplSearch, vtSearch:typeof _tplVtSearch==='function'?_tplVtSearch:null, fold:typeof _tplFold==='function'?_tplFold:null }); } catch(e){ tres = null; }
      _proDock.busy = false;
      if (tres){
        _proDock.log.push({ role:'user', text:question }); q.value = '';
        _proDock.log.push({ role:'bot', text:'', html:proTplHtml_(tres, typeof _tplVtText==='function'?_tplVtText:null), provider:'Mẫu tin nhắn (tra trực tiếp, không dùng AI)' });
        proAiLogRender_(); return;
      }
    }
  }
  if (PRO_AI_ENGINE==='rule' && _proDock.mode!=='price' && !proRuleUnderstands_(_proDock.mode, question) && proLooksLikeProduct_(question)){
    _proDock.log.push({ role:'user', text:question }); _proDock.busy = true;
    _proDock.log.push({ role:'bot', text:'⏳ Đang tra bảng giá…' }); proAiLogRender_();
    var pr2 = await proPriceRequest_(typeof gsUrl!=='undefined' ? gsUrl : '', proScrub_(question), fetch);
    _proDock.log.pop();
    if (pr2.ok && (pr2.found || (pr2.combos||[]).length)){
      q.value = '';
      _proDock.log.push({ role:'bot', text:proPriceFormat_(pr2), images:proComboImages_(pr2.combos), provider:'Bảng giá DANH_MUC (tra trực tiếp, không dùng AI)' });
      _proDock.busy = false; proAiLogRender_(); return;
    }
    _proDock.log.pop(); _proDock.busy = false; proAiLogRender_();   // không thấy sản phẩm → chạy tiếp luồng cũ (trả gợi ý "chưa hiểu")
  }
  if (_proDock.mode==='leads'){   // R8d: khách nóng/ấm/nguội — luôn tính tại chỗ (quy tắc), không gọi AI
    _proDock.log.push({ role:'user', text:question }); q.value = '';
    var lv = proLeadsIntent_(question), lr;
    try {
      var lst = typeof scopedCustomers==='function' ? scopedCustomers() : [], sm = (lv && typeof lsSummary_==='function') ? lsSummary_(lst, lsSchedByPhone_(typeof schedules!=='undefined' ? schedules : []), Date.now(), 10) : null;
      lr = lv ? (sm ? proLeadsAnswer_(lv, sm, typeof LS_COLD_DAYS!=='undefined' ? LS_COLD_DAYS : 60) : { text:'Chưa tải được bộ chấm điểm khách — tải lại trang (Ctrl+F5).', rich:null }) : { text:PRO_RULE_HELP, rich:null };
    } catch(e){ lr = { text:'⚠ Không tính được: '+String(e&&e.message||e), rich:null }; }
    _proDock.log.push({ role:'bot', text:lr.text, rich:lr.rich, provider:'Quy tắc · điểm khách (không dùng AI)' }); proAiLogRender_(); return;
  }
  if (_proDock.mode==='sales') return proAiSendSales_(question, q);   // Doanh số = Báo cáo B + khoảng ngày chọn
  var ctx = proAiContext_();
  if (ctx.error){ _proDock.log.push({ role:'bot', text:ctx.error }); proAiLogRender_(); return; }
  if (PRO_AI_ENGINE==='rule'){
    _proDock.log.push({ role:'user', text:question }); q.value = '';
    _proDock.log.push({ role:'bot', text:proRuleAnswer_(_proDock.mode, question, ctx.raw), provider:'Quy tắc (không dùng AI)' }); proAiLogRender_(); return;
  }
  _proDock.log.push({ role:'user', text:question }); q.value = ''; _proDock.busy = true;
  _proDock.log.push({ role:'bot', text:'⏳ Đang hỏi AI…' }); proAiLogRender_();
  var hist = _proDock.log.slice(0,-2).filter(function(m){ return m.text.indexOf('⏳')!==0; });
  var r = await proAskRequest_(typeof gsUrl!=='undefined' ? gsUrl : '', proAskPrompt_(ctx.text, question, hist), fetch);
  _proDock.log.pop(); _proDock.log.push(r.ok ? { role:'bot', text:r.text, provider:r.provider } : { role:'bot', text:'⚠ '+r.error });
  _proDock.busy = false; proAiLogRender_();
}
(function(){
  if (typeof document==='undefined' || typeof module!=='undefined') return;
  if (typeof openDp==='function' && !openDp._proTab){ var _o = openDp; openDp = function(){ var r = _o.apply(this, arguments); try { proTabsTrack_(); } catch(e){ console.warn('[ui-pro]',e); } return r; }; openDp._proTab = true; }
  if (typeof closeDp==='function' && !closeDp._proTab){ var _c = closeDp; closeDp = function(){ var r = _c.apply(this, arguments); try { proTabsRender_(); } catch(e){} return r; }; closeDp._proTab = true; }
  var init = function(){ try { proTabsLoad_(); proDockEnsure_(); proTabsRender_(); } catch(e){ console.warn('[ui-pro]',e); } };
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
// ── 🔑 KEY AI CỦA TÔI (Duyên 2026-12-10, AI key free B2b): mỗi người tự dán key miễn phí của mình; ưu tiên key cá nhân → key chung của team. Backend: aiKeyList/aiKeySave/aiKeyDelete/aiKeyTest (cần token).
function proTok_(){ try { return localStorage.getItem('ome_sess_token') || ''; } catch(e){ return ''; } }
async function proKeyCall_(gsUrl, action, body, fetchFn){
  if (!gsUrl) return { ok:false, error:'Chưa kết nối Google Sheets (chưa có link GAS).' };
  try {
    var r = await fetchFn(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify(Object.assign({ action:action, token:proTok_() }, body||{})) });
    var d = await r.json();
    if (d && d.code === 'AUTH') return { ok:false, error:'Phiên đăng nhập hết hạn — đăng nhập lại rồi thử lại.' };
    if (d && /unknown action/i.test(String(d.error||''))) return { ok:false, error:'Backend GAS chưa lên bản có Key AI cá nhân — chờ deploy xong (tab Actions) rồi thử lại.' };
    return d || { ok:false, error:'Không có phản hồi.' };
  } catch(e){ return { ok:false, error:String(e && e.message || e) }; }
}
// Sắp xếp: nhà FREE trước; trong cùng nhóm: nhà đã có key (của tôi → của team) lên trước. Trả thêm nhãn trạng thái.
function proKeyRows_(providers){
  var rank = function(p){ return (p.free ? 0 : 10) + (p.personal ? 0 : (p.team ? 1 : 2)); };
  return (providers||[]).slice().sort(function(a,b){ return rank(a)-rank(b); }).map(function(p){
    var st = p.personal ? 'Đang dùng key của bạn ' + (p.personalMasked||'') : p.team ? 'Đang dùng key chung của team' : 'Chưa có key';
    return Object.assign({}, p, { status: st, tone: p.personal ? 'mine' : p.team ? 'team' : 'none' });
  });
}
function proKeysHtml_(providers){
  var rows = proKeyRows_(providers);
  var tone = { mine:'#047857', team:'#2563eb', none:'#94a3b8' };
  return '<div style="font-size:12px;color:var(--muted);margin-bottom:8px">Dán key AI <b>miễn phí</b> của riêng bạn để dùng không giới hạn theo gói của nhà đó. Chưa có key riêng thì hệ thống dùng key chung của team. <b>Đừng chia sẻ key cho người khác</b>; key chỉ hiện 4 ký tự cuối.</div>' +
    rows.map(function(p){
      var id = proEsc_(p.id);
      return '<div class="pro-key-row" data-prov="'+id+'" style="border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:8px">' +
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><b>'+proEsc_(p.name)+'</b>' +
        (p.free ? '<span style="font-size:10.5px;background:#dcfce7;color:#166534;border-radius:4px;padding:1px 6px">FREE</span>' : '<span style="font-size:10.5px;background:#fee2e2;color:#991b1b;border-radius:4px;padding:1px 6px">TRẢ PHÍ</span>') +
        '<span style="flex:1"></span><a href="'+proEsc_(p.keyUrl||'#')+'" target="_blank" rel="noopener" style="font-size:12px">Lấy key ↗</a></div>' +
        '<div class="pro-key-st" style="font-size:11.5px;color:'+tone[p.tone]+';margin:3px 0 6px">'+proEsc_(p.status)+'</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap"><input type="password" class="pro-key-in" placeholder="Dán key vào đây" autocomplete="off" style="flex:1;min-width:140px;padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface);color:var(--text)">' +
        '<button type="button" class="btn sm" data-keyact="save">Lưu</button><button type="button" class="btn sm" data-keyact="test">Thử</button>' +
        (p.personal ? '<button type="button" class="btn sm" data-keyact="del">Xoá</button>' : '') + '</div>' +
        '<div class="pro-key-msg" style="font-size:11.5px;margin-top:4px"></div></div>';
    }).join('');
}
// ── ⚙ CÀI ĐẶT AI CHO CẢ TEAM (Admin) — Duyên 2026-12-10, AI key free B2c: chọn nhà nào được dùng + thứ tự thử + model, lưu Settings aiProviderOrder / aiModel_<id> (trước phải sửa tay sheet Settings).
// aiProviderOrder RỖNG = dùng mọi nhà có key theo thứ tự mặc định; CÓ giá trị = CHỈ các nhà trong danh sách, đúng thứ tự → luôn bắt buộc chọn ≥1 nhà (không lưu rỗng kẻo vô tình bật cả nhà trả phí).
function proAdmRows_(providers, orderStr){
  var ids = String(orderStr||'').toLowerCase().split(/[\s,;]+/).filter(Boolean), byId = {}, seen = {}, out = [];
  (providers||[]).forEach(function(p){ byId[p.id] = p; });
  if (ids.length){
    ids.forEach(function(id){ if (byId[id] && !seen[id]){ seen[id] = 1; out.push(Object.assign({}, byId[id], { on:true })); } });
    (providers||[]).forEach(function(p){ if (!seen[p.id]) out.push(Object.assign({}, p, { on:false })); });
  } else (providers||[]).forEach(function(p){ out.push(Object.assign({}, p, { on:true })); });
  return out;
}
// rows: [{id,on,model,defaultModel,loadedModel}] theo thứ tự đang hiện → { error } | { order, models:[{key,value}] } (chỉ model đổi so với lúc nạp; model = mặc định → ghi '' để trở về mặc định)
function proAdmCollect_(rows, loadedOrder){
  var on = (rows||[]).filter(function(r){ return r.on; });
  if (!on.length) return { error:'Chọn ít nhất 1 nhà AI.' };
  var order = on.map(function(r){ return r.id; }).join(','), models = [];
  rows.forEach(function(r){
    var m = String(r.model||'').trim(), val = (m === r.defaultModel) ? '' : m, was = (r.loadedModel === r.defaultModel) ? '' : String(r.loadedModel||'');
    if (val !== was) models.push({ key:'aiModel_'+r.id, value:val });
  });
  return { order: order, orderChanged: order !== String(loadedOrder||'').toLowerCase().split(/[\s,;]+/).filter(Boolean).join(','), models: models };
}
function proAdmHtml_(providers, orderStr){
  var rows = proAdmRows_(providers, orderStr);
  return '<div id="pro-adm" data-loaded-order="'+proEsc_(String(orderStr||''))+'" style="border-top:2px solid var(--border);margin-top:12px;padding-top:10px"><b>⚙ Cài đặt AI cho cả team (Admin)</b>' +
    '<div style="font-size:12px;color:var(--muted);margin:4px 0 8px">Tích nhà được dùng, ▲▼ đổi thứ tự thử (nhà đầu lỗi/hết hạn mức thì thử nhà kế). Nhà chưa có key tự bị bỏ qua. Ô model để trống/đúng mặc định = dùng model mặc định.</div>' +
    rows.map(function(p){
      return '<div class="pro-adm-row" data-id="'+proEsc_(p.id)+'" data-free="'+(p.free?'1':'0')+'" data-default="'+proEsc_(p.defaultModel||'')+'" data-loaded="'+proEsc_(p.model||'')+'" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px">' +
        '<input type="checkbox" class="pro-adm-on"'+(p.on?' checked':'')+'><b style="min-width:84px">'+proEsc_(p.name)+'</b>' +
        (p.free ? '<span style="font-size:10.5px;background:#dcfce7;color:#166534;border-radius:4px;padding:1px 6px">FREE</span>' : '<span style="font-size:10.5px;background:#fee2e2;color:#991b1b;border-radius:4px;padding:1px 6px">TRẢ PHÍ</span>') +
        '<button type="button" class="btn sm" data-adm="up">▲</button><button type="button" class="btn sm" data-adm="down">▼</button>' +
        '<input class="pro-adm-model" value="'+proEsc_(p.model||'')+'" placeholder="'+proEsc_(p.defaultModel||'model')+'" style="flex:1;min-width:130px;padding:4px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface);color:var(--text);font-size:12px"></div>';
    }).join('') +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button type="button" class="btn sm" data-adm="free">Chỉ dùng nhà FREE</button><button type="button" class="btn sm" data-adm="save">Lưu cài đặt team</button></div>' +
    '<div id="pro-adm-msg" style="font-size:11.5px;margin-top:4px"></div></div>';
}
function proAdmRead_(root){
  return Array.prototype.map.call(root.querySelectorAll('.pro-adm-row'), function(el){
    return { id: el.getAttribute('data-id'), on: !!el.querySelector('.pro-adm-on').checked, model: el.querySelector('.pro-adm-model').value,
      defaultModel: el.getAttribute('data-default') || '', loadedModel: el.getAttribute('data-loaded') || '' };
  });
}
async function proAdmSave_(gs, root, fetchFn){
  var msg = root.querySelector('#pro-adm-msg'), say = function(t, ok){ msg.style.color = ok ? '#047857' : '#b91c1c'; msg.textContent = t; };
  var res = proAdmCollect_(proAdmRead_(root), root.getAttribute('data-loaded-order'));
  if (res.error){ say(res.error, false); return false; }
  var jobs = []; if (res.orderChanged) jobs.push({ key:'aiProviderOrder', value:res.order }); res.models.forEach(function(m){ jobs.push(m); });
  if (!jobs.length){ say('Không có thay đổi.', true); return true; }
  try {
    for (var i = 0; i < jobs.length; i++){
      var r = await fetchFn(gs, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'setSetting', key:jobs[i].key, value:jobs[i].value, token:proTok_() }) });
      var d = await r.json(); if (d && d.error) throw new Error(d.error);
    }
    root.setAttribute('data-loaded-order', res.order);
    Array.prototype.forEach.call(root.querySelectorAll('.pro-adm-row'), function(el){ el.setAttribute('data-loaded', el.querySelector('.pro-adm-model').value.trim() || el.getAttribute('data-default')); });
    say('✓ Đã lưu cài đặt AI cho cả team ('+jobs.length+' mục).', true); return true;
  } catch(e){ say('Không lưu được: '+String(e && e.message || e), false); return false; }
}
function proAdmClick_(gs, root, btn, fetchFn){
  var act = btn.getAttribute('data-adm'), row = btn.closest('.pro-adm-row');
  if (act === 'up' && row && row.previousElementSibling && row.previousElementSibling.classList.contains('pro-adm-row')) row.parentNode.insertBefore(row, row.previousElementSibling);
  else if (act === 'down' && row && row.nextElementSibling && row.nextElementSibling.classList.contains('pro-adm-row')) row.parentNode.insertBefore(row.nextElementSibling, row);
  else if (act === 'free'){
    Array.prototype.forEach.call(root.querySelectorAll('.pro-adm-row'), function(el){ el.querySelector('.pro-adm-on').checked = el.getAttribute('data-free') === '1'; });
  } else if (act === 'save') return proAdmSave_(gs, root, fetchFn);
}
async function proKeysOpen_(){
  var old = document.getElementById('pro-keys'); if (old) old.remove();
  var ov = document.createElement('div'); ov.id = 'pro-keys';
  ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:12px';
  ov.innerHTML = '<div style="background:var(--surface);color:var(--text);border-radius:12px;max-width:480px;width:100%;max-height:calc(var(--vh,1vh)*88);overflow:auto;padding:14px 16px;box-shadow:0 10px 40px rgba(0,0,0,.3)"><div style="display:flex;align-items:center;margin-bottom:8px"><b style="font-size:15px">🔑 Key AI của tôi</b><span style="flex:1"></span><button type="button" data-keyact="close" style="border:0;background:none;font-size:22px;cursor:pointer;color:var(--muted)" aria-label="Đóng">×</button></div><div id="pro-keys-body">Đang tải…</div></div>';
  document.body.appendChild(ov);
  var gs = typeof gsUrl!=='undefined' ? gsUrl : '';
  var body = ov.querySelector('#pro-keys-body');
  async function load(){
    var r = await proKeyCall_(gs, 'aiKeyList', {}, fetch);
    body.innerHTML = (r && r.ok && r.providers) ? proKeysHtml_(r.providers) : '<div style="color:#b91c1c">'+proEsc_((r && r.error) || 'Không tải được danh sách.')+'</div>';
    if (r && r.ok && r.providers && typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'admin') {   // khung cài đặt team: chỉ Admin
      var ord = '';
      try { var sr = await fetch(gs + (gs.indexOf('?') < 0 ? '?' : '&') + 'action=getSettings&keys=aiProviderOrder', { redirect:'follow' }); var sd = await sr.json(); ord = String((sd && sd.values && sd.values.aiProviderOrder) || ''); } catch(eO){}
      body.insertAdjacentHTML('beforeend', proAdmHtml_(r.providers, ord));
    }
  }
  ov.addEventListener('click', async function(e){
    if (e.target === ov) { ov.remove(); return; }
    var ab = e.target.closest && e.target.closest('[data-adm]'); if (ab){ var ar = ov.querySelector('#pro-adm'); if (ar) proAdmClick_(gs, ar, ab, fetch); return; }
    var b = e.target.closest && e.target.closest('[data-keyact]'); if (!b) return;
    var act = b.getAttribute('data-keyact'); if (act === 'close') { ov.remove(); return; }
    var row = b.closest('.pro-key-row'); if (!row) return;
    var prov = row.getAttribute('data-prov'), inp = row.querySelector('.pro-key-in'), msg = row.querySelector('.pro-key-msg'), key = (inp.value||'').trim();
    var say = function(t, ok){ msg.style.color = ok ? '#047857' : '#b91c1c'; msg.textContent = t; };
    if ((act === 'save') && !key) { say('Dán key trước khi bấm Lưu.', false); return; }
    if (act === 'del' && !confirm('Xoá key cá nhân của nhà này? (sẽ quay về dùng key chung của team nếu có)')) return;
    b.disabled = true; say('Đang xử lý…', true);
    var r = await proKeyCall_(gs, act === 'save' ? 'aiKeySave' : act === 'del' ? 'aiKeyDelete' : 'aiKeyTest', { provider: prov, key: key }, fetch);
    b.disabled = false;
    if (act === 'test') { say(r && r.ok ? '✓ Key dùng được.' : ((r && r.error) || 'Key không dùng được.'), !!(r && r.ok)); return; }
    if (r && r.ok) { await load(); var m2 = body.querySelector('.pro-key-row[data-prov="'+prov+'"] .pro-key-msg'); if (m2){ m2.style.color = '#047857'; m2.textContent = act === 'save' ? '✓ Đã lưu. Bấm Thử để kiểm tra.' : '✓ Đã xoá.'; } }
    else say((r && r.error) || 'Không lưu được.', false);
  });
  load();
}
try { proCatFill_(); if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('DOMContentLoaded', function(){ try { proCatFill_(); } catch (e) {} }); } catch (e) {}
if (typeof module!=='undefined') module.exports = { proTplPlan_, proTplFind_, proTplHtml_, proAdmRows_, proAdmCollect_, proAdmHtml_, proAdmSave_, proAdmClick_, proComboImages_, proImgsHtml_, proRuleUnderstands_, proLooksLikeProduct_, proIntent_, proRuleCustomer_, proRuleSales_, proRuleAnswer_, proNorm_, proTabsAdd_, proTabsRemove_, proScrub_, proClip_, proCustomerContext_, proSalesContext_, proAskPrompt_, proAskRequest_, proAnswerHtml_, proPriceIntent_, proPriceRequest_, proPriceFormat_, proComboText_, proDockClamp_, proPriceItemRequest_, proPriceMoney_, proPriceNext_, proPriceInfoText_, proPricePriceText_, proSalesBLoad_, proSalesBBuild_, proSalesBContext_, proSalesBIntent_, proRuleSalesB_, proRuleSalesBAnswer_, proRichHtml_, proRichSalesB_, proLeadsIntent_, proLeadsAnswer_ };
