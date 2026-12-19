/* OME — CHUẨN HOÁ TÊN SẢN PHẨM khi sao chép báo giá gửi khách (Duyên 2026-12-19).
 *
 * FILE NÀY CHỈ LÀ HÀM THUẦN (không đụng DOM/chrome/storage) và PHẢI GIỐNG HỆT BYTE ở 2 nơi:
 *   extension-pancake/ome-ten-chuan.js   và   extension-zalo/ome-ten-chuan.js
 * (tools/test-ten-chuan.js kiểm 2 bản bằng nhau). Sửa 1 bản thì chép sang bản kia.
 *
 * Mẫu tên chuẩn: [loại SP] [tên ngắn, KHÔNG từ cấm] [chất liệu] [10k/14k nếu là vàng] [số cuốn]
 *   - loại SP: charm, mặt cổ, nhẫn, lắc, dây tết, chuỗi... (đứng đầu tên, lấy từ tên bảng giá)
 *   - chất liệu: nhiều chất liệu thì sale TÍCH 1 (chỉ lấy 1); chỉ 1 chất liệu thì tự hiện; không có thì không ghi.
 *     RIÊNG cẩm thạch BẮT BUỘC có type a / type b.
 *   - 10k / 14k: chỉ khi là vàng. Số lượng chỉ ghi khi là "cuốn" (3 cuốn, 5 cuốn).
 *   - luôn ẨN: "(mặc định)", "mẫu số N", "N chấu", "size X" — sale tích mới hiện (showMauSo / showSize).
 *   - từ cấm: gọi opts.sanitize (sanitizeProductName_ ở Pancake / sanitizeProductNameZai_ ở Zalo).
 *
 * chuanHoaTen(item, opts) -> { text, warnings: [] }   (text viết thường hết; nơi gọi tự viết hoa chữ đầu nếu muốn)
 *   item: { name, chatLieu, chatLieuOptions[], camThachType:'a'|'b'|'', vang:'10K'|'14K'|'',
 *           kieu (chọn 1 trong "tròn/dẹt"), size, showMauSo, showSize, loai }
 *   opts: { sanitize: (str) => str }
 */
(function (root) {
  'use strict';

  const L = '\\p{L}\\p{N}';
  const wb = (src, flags) => new RegExp('(?<![' + L + '])(?:' + src + ')(?![' + L + '])', flags || 'giu');
  const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const norm = (s) => String(s == null ? '' : s).normalize('NFC');
  const collapse = (s) => s.replace(/\s{2,}/g, ' ').replace(/^[\s,;:\-–\/]+|[\s,;:\-–\/]+$/g, '').trim();

  // Chất liệu hay gặp trong tên bảng giá — dùng để thay TẠI CHỖ khi tên đã có sẵn 1 chất liệu
  // (vd "chuỗi lam thuỷ ..." + sale chọn cẩm thạch -> "chuỗi cẩm thạch type b ...").
  const DEFAULT_MATERIALS = ['ngọc bích', 'lam thuỷ', 'lam thủy', 'cẩm thạch', 'đá mặt trời', 'mặt trời',
    'aqua', 'citrin', 'thạch anh', 'tourmaline', 'moonstone', 'saphia', 'ruby'];

  function typeOf(s) {
    const m = /(?<![\p{L}\p{N}])(?:type|tuyp|typ)\s*([ab])(?![\p{L}\p{N}])/iu.exec(norm(s));
    return m ? m[1].toLowerCase() : '';
  }
  // Lõi chất liệu: viết thường, bỏ "type x", bỏ "ngọc" đứng trước "cẩm thạch".
  function matCore(s) {
    return collapse(norm(s).toLowerCase()
      .replace(/(?<![\p{L}\p{N}])(?:type|tuyp|typ)\s*[ab](?![\p{L}\p{N}])/giu, ' ')
      .replace(/^ngọc\s+(?=cẩm)/, ''));
  }
  const karatOf = (s) => { const m = /(?<![\p{L}\p{N}])(?:vàng\s*)?(10|14|18|24)\s*k(?![\p{L}\p{N}])/iu.exec(norm(s)); return m ? m[1] + 'k' : ''; };

  function chuanHoaTen(item, opts) {
    item = item || {}; opts = opts || {};
    const warnings = [];
    const raw = norm(item.name);

    // --- lấy trước những thứ sẽ bị gỡ khỏi tên (để sale tích thì hiện lại) ---
    const mauSoM = /mẫu\s*số\s*(\d+)/i.exec(raw);
    const mauSo = mauSoM ? mauSoM[1] : '';
    const sizeM = /(?<![\p{L}\p{N}])size\s*([\p{L}\p{N}.,]+)/iu.exec(raw);
    const sizeFromName = sizeM ? sizeM[1] : '';
    const karatName = (/(?<![\p{L}\p{N}])vàng\s*(10|14|18|24)\s*k(?![\p{L}\p{N}])/iu.exec(raw) || [])[1];

    let s = raw;
    // "(4li-5li)" / "4li-5li" -> "4-5 ly"; "(4li)" -> "4 ly"  (phải làm TRƯỚC khi gỡ ngoặc)
    s = s.replace(/\(?\s*(\d+(?:[.,]\d+)?)\s*(?:li|ly)\s*-\s*(\d+(?:[.,]\d+)?)\s*(?:li|ly)\s*\)?/gi, ' $1-$2 ly ')
      .replace(/\(\s*(\d+(?:[.,]\d+)?)\s*(?:li|ly)\s*\)/gi, ' $1 ly ');
    s = s.replace(/\([^)]*\)/g, ' ').replace(/\[[^\]]*\]/g, ' ');       // mọi ngoặc: (mặc định), (ngũ lộc), (mẫu số 10 - 9 chấu)...
    s = s.replace(/\.{2,}|…/g, ' ');
    s = s.replace(wb('mặc\\s*định'), ' ');
    s = s.replace(wb('mẫu\\s*số\\s*\\d+'), ' ').replace(wb('\\d+\\s*chấu'), ' ');
    s = s.replace(wb('size\\s*[\\p{L}\\p{N}.,]+'), ' ');
    s = s.replace(wb('vàng\\s*(?:10|14|18|24)\\s*k'), ' ');
    s = s.replace(wb('vòng\\s+cuốn(?:\\s+nằm)?(?:\\s+(?:ngang|dọc))?'), ' ');   // mô tả kiểu quấn, không phải số cuốn
    s = s.replace(/(?<![\p{L}\p{N}])\d+\s*viên(?![\p{L}\p{N}]).*$/iu, ' ');   // "4 viên đá mặt trời" (chất liệu do sale tích)
    s = s.replace(/^\s*trang sức\s+/i, '');
    // Quy tắc CỨNG (Duyên 2026-12-19: "lộc" là từ cấm), KHÔNG phụ thuộc sheet "Lưu ý từ cấm" có nạp được hay không:
    // thiên lộc -> tl, lộc phúc tình -> lpt, túi tiền -> túi; còn lại mọi "lộc" (tứ lộc, ngũ lộc, phúc lộc, tài lộc...) bị BỎ cả cụm.
    s = s.replace(wb('thiên\\s+lộc'), ' tl ').replace(wb('lộc\\s+phúc\\s+tình'), ' lpt ').replace(wb('túi\\s+tiền'), ' túi ');
    if (typeof opts.sanitize === 'function') s = opts.sanitize(s);          // từ cấm khác theo sheet (nhân duyên, ...)
    s = s.replace(wb('(?:(?:tam|tứ|ngũ|lục|thất|bát|cửu|thập|nhị|phúc|tài|phát|đại|vạn)\\s+)?lộc'), ' ');
    s = collapse(norm(s).toLowerCase());

    // --- "tròn/dẹt": sale chọn 1 ---
    s = s.replace(/(?<![\p{L}\p{N}\/])([\p{L}]{2,})\/([\p{L}]{2,})(?![\p{L}\p{N}\/])/gu, (m, a, b) => {
      const k = norm(item.kieu).toLowerCase().trim();
      if (k && (k === a || k === b)) return k;
      warnings.push('còn lựa chọn "' + a + '/' + b + '" — cần chọn 1');
      return m;
    });

    // --- tuổi vàng (10k/14k): sale tích > chất liệu > tên ---
    const karat = karatOf(item.vang) || karatOf(item.chatLieu) || (karatName ? karatName + 'k' : '');

    // --- chất liệu: lấy đúng 1 ---
    const optList = (item.chatLieuOptions || []).map(String);
    const picked = norm(item.chatLieu).split(',').map((x) => x.trim()).filter(Boolean)
      .filter((x) => !/^(?:vàng\s*)?\d+\s*k$/i.test(x) && !/^\(?\s*mặc\s*định\s*\)?$/i.test(x));   // "Mặc định" chỉ là nhãn danh sách, không phải chất liệu
    if (picked.length > 1) warnings.push('đang tích nhiều chất liệu — chỉ lấy "' + picked[0] + '"');
    let chosen = picked[0] || '';
    if (!chosen && optList.length === 1) chosen = optList[0];
    if (!chosen && optList.length > 1) warnings.push('chưa chọn chất liệu');
    if (!chosen && /cẩm thạch/.test(s)) chosen = 'cẩm thạch';      // tên đã có cẩm thạch -> vẫn bắt buộc type a/b

    let matTxt = '';
    if (chosen) {
      const core = matCore(chosen);
      if (/^cẩm thạch/.test(core)) {
        const t = typeOf(chosen) || typeOf(raw) || String(item.camThachType || '').toLowerCase().replace(/^type\s*/, '');
        const tt = /^[ab]$/.test(t) ? t : '';
        if (!tt) warnings.push('cẩm thạch bắt buộc chọn type A hoặc B');
        matTxt = 'cẩm thạch' + (tt ? ' type ' + tt : '');
      } else matTxt = core;
    }
    if (matTxt) {
      const cands = new Set(DEFAULT_MATERIALS);
      optList.forEach((o) => cands.add(matCore(o)));
      cands.add(matCore(chosen));
      const list = [...cands].filter(Boolean).sort((a, b) => b.length - a.length);
      let done = false;
      for (const c of list) {
        const rest = c.replace(/^(?:đá|ngọc)\s+/, '');
        const core = rest.split(/\s+/).length >= 2 ? rest : c;      // "đá mặt trời" -> khớp cả "mặt trời"; "ngọc bích" giữ nguyên
        const rx = wb('(?:(?:ngọc|đá)\\s+)?' + esc(core).replace(/\s+/g, '\\s+') + '(?:\\s+(?:type|tuyp|typ)\\s*[ab])?', 'iu');
        if (rx.test(s)) { s = s.replace(rx, ' ' + matTxt + ' '); done = true; break; }   // thay TẠI CHỖ chất liệu có sẵn trong tên
      }
      if (!done) {
        const idx = s.search(wb('\\d+(?:[.,]\\d+)?(?:-\\d+(?:[.,]\\d+)?)?\\s*ly|\\d+\\s*cuốn', 'iu'));
        s = idx > 0 ? s.slice(0, idx) + matTxt + ' ' + s.slice(idx) : s + ' ' + matTxt;   // chuỗi: chèn trước "4-5 ly / 5 cuốn"
      }
      s = collapse(s);
    }

    // --- loại sản phẩm (nếu nơi gọi truyền loai mà tên chưa bắt đầu bằng nó) ---
    const loai = norm(item.loai).toLowerCase().trim();
    if (loai && !s.startsWith(loai)) s = collapse(loai + ' ' + s);

    // --- phần đuôi: tuổi vàng, rồi mẫu số / size NẾU sale tích hiện ---
    const tail = [];
    if (karat && !(matTxt && matTxt.indexOf(karat) >= 0)) tail.push(karat);   // chất liệu đã tự ghi tuổi vàng (vd "vàng 18k: vàng hồng") thì khỏi lặp
    if (item.showMauSo && mauSo) tail.push('mẫu số ' + mauSo);
    if (item.showSize) {
      let sz = collapse(norm(item.size).toLowerCase().replace(/\(?\s*mặc\s*định\s*\)?/g, ' ').replace(/^size\s*/, '')) || sizeFromName.toLowerCase();
      if (sz) tail.push(/^\d+(?:[.,]\d+)?$/.test(sz) ? 'size ' + sz : sz);
    }
    return { text: collapse([s].concat(tail).join(' ')), warnings };
  }

  const api = { chuanHoaTen };
  root.OmeTenChuan = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
