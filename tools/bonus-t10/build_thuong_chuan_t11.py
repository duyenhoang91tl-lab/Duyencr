#!/usr/bin/env python3
"""Dung 2 file THUONG CHUAN (online = chinh thuc, offline = thu viec) cho 1 thang, dung layout 2 file KT (Thuong_online.xlsx / Thuong_offline.xlsx).
Dung: python3 build_thuong_chuan_t11.py <bonus-result.json> <orders.json> <Thuong_online.xlsx> <Thuong_offline.xlsx> <ra_online.xlsx> <ra_offline.xlsx> [thang=11]
Nguon: bonus-result.json tu calc_bonus.js <work> <thang> (engine = ham _computeBonusData_ cua CRM). KHONG commit file ra (co tien tung nguoi).
Cach lam: giu NGUYEN bang quy tac (cot M:V), dong thang khac (T10, T12...) KT da dien giu nguyen; dong cua <thang> bi thay bang dong CHUAN (moi dong = 1 sale x 1 khoan thuong,
tien da chia deu theo so sale tren the Pos). Cot Muc thuong = CONG THUC tra bang quy tac (INDEX/MATCH) x SL / so sale chia.
Them sheet: Tong theo sale (SUMIFS), Can check tay (don engine khong tu tinh duoc), Doi chieu KT tu dien (so voi dong thang do KT sale tu dien)."""
import sys, re, json, copy, collections, warnings
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment
warnings.filterwarnings('ignore')
RES, ORD, KT_ON, KT_OFF, OUT_ON, OUT_OFF = sys.argv[1:7]
MONTH = int(sys.argv[7]) if len(sys.argv) > 7 else 11
CHECK_DT = sys.argv[8] if len(sys.argv) > 8 else ''   # (tuy chon) file co sheet 'Base' -> liet ke don Base >=10tr chua co dong tren Pos
res = json.load(open(RES, encoding='utf8')); orders = {o['id']: o for o in json.load(open(ORD, encoding='utf8'))}
NAME = {'huyenmaii1990': 'Mai Huyền', 'minhquach1995': 'Minh Quách', 'dungnguyen1995': 'Dung', 'thuyha88': 'Thúy Hà', 'biichnguyen1993': 'Bích', 'nonghong88': 'Hồng',
        'giangnguyen1990': 'Giang', 'mainguyen97': 'Mai', 'tuoipham1993': 'Tươi', 'thuydinh95': 'Thủy', 'ninhnga99': 'Ngà', 'phuongthao2000': 'Phương Thảo',
        'anhtrinh1995': 'Anh Trinh', 'thuNH1986': 'Thu', 'dungNTK1987': 'Dung NTK', 'anhNP1999': 'Anh NP', 'trangNH2005': 'Trang', 'yenNTH2004': 'Yến',
        'ninhLTK1984': 'NinhLTK', 'menbui2002': 'Mến', 'ngocNB2003saleoff': 'Nguyễn Bích Ngọc'}
def disp(acc): return 'Nguyễn Bích Ngọc' if acc == 'ngocNB2003saleoff' else '%s (%s)' % (NAME.get(acc, acc), acc)   # kem ten tai khoan de khong nham 2 nguoi cung ten goi
def abbr(prog, offline, detail=''):
    p = prog
    if 'Bậc số đơn' in p:
        m = re.search(r'bậc từ (\d+) đơn', detail or '')
        return ('%s đơn' % m.group(1)) if m else None
    for pat, ab in [(r'combo 2', '10tr'), (r'combo 3', '15tr'), (r'combo 4', '20tr'), (r'Bill vòng mix charm.*15tr', 'V15tr'), (r'Bill vòng mix charm.*20tr', 'V20tr'),
                    (r'Moon', 'THM' if offline else 'THMoon'), (r'Tourmaline \(Hồng', 'THT'), (r'Aquamarine', 'THA'), (r'Tourmaline cao cấp.*31tr', 'T31'), (r'Tourmaline cao cấp.*21tr', 'T21'),
                    (r'Bậc số đơn', None), (r'(\d+)\s*triệu/ngày', None), (r'đạt từ (\d+)tr', None)]:
        if re.search(pat, p):
            if ab: return ab
            m = re.search(r'(\d+)\s*triệu/ngày', p) or re.search(r'đạt từ (\d+)tr', p)
            if m: return m.group(1) + 'tr'
            return None
    return None
def codes(s):
    return set((m.group(1) + 'T' + m.group(2)).upper() for m in re.finditer(r'(?<![A-Za-z0-9])(?:NG)?(\d+)\s*T\s*(\d{1,2})(?!\d)', str(s or ''), re.I))
def num(s):
    m = re.findall(r'\d{4,}', s or ''); return m
rows = {'on': [], 'off': []}; recs = []
for s in res['bySale']:
    acc = s['name']; off = (acc == 'ngocNB2003saleoff')
    for it in s['items']:
        o = orders.get(it.get('orderId') or '', {}); d = it['detail'] or ''
        mn = re.search(r'chia đều (\d+) sale', d); n = int(mn.group(1)) if mn else 1
        sc = it['scope']; ab = abbr(it['program'], off, d)
        sl = None; kval = None; sp = ''; ma = ''
        if sc == 'Theo sản phẩm':
            sl = int(re.search(r'SL:\s*(\d+)', d).group(1)); sp = o.get('sanPham', ''); kval = o.get('giaTriDon')
        elif sc == 'Theo đơn':
            sl = it.get('nSP'); sp = o.get('sanPham', '')
            m = re.search(r'\(đơn (\d+)\)', d) or re.search(r'Giá trị đơn (\d+)', d); kval = int(m.group(1)) if m else o.get('giaTriDon')
        elif sc == 'Theo ngày (doanh số)':
            sp = 'Thưởng doanh số ngày'; m = re.search(r'Doanh số ngày (\d+)', d); kval = int(m.group(1)) if m else None
        else:
            sp = 'Thưởng số đơn/ngày — ' + d
        if it.get('orderId'):
            first = str(it.get('counter') or it.get('maDonPos') or '').split('\n')[0].strip()
            ma = first
        y, mo, dd = it['date'].split('-')
        if int(mo) != MONTH: continue
        recs.append(dict(acc=acc, off=off, day=int(dd), ab=ab, amount=it['amount'], n=n, sl=sl, ma=ma, sp=(sp or '')[:200], k=kval, scope=sc, prog=it['program'], oid=it.get('orderId') or '',
                         codes=codes((it.get('maDonPos') or '') .split('\n')[0] + ' ' + (it.get('counter') or ''))))
for r in recs: (rows['off'] if r['off'] else rows['on']).append(r)
for k in rows: rows[k].sort(key=lambda r: (r['day'], r['acc'], r['ma']))
bad = [r for r in recs if not r['ab']]
assert not bad, 'khong map duoc viet tat: %s' % [(b['prog']) for b in bad][:3]

H = PatternFill('solid', fgColor='1F3A5F'); Y = PatternFill('solid', fgColor='FFF3CD')
FA = Font(name='Arial', size=10); FB = Font(name='Arial', size=10, bold=True); FH = Font(name='Arial', size=10, bold=True, color='FFFFFF')
def hdr(ws, cols, widths):
    for i, (c, w) in enumerate(zip(cols, widths), 1):
        h = ws.cell(row=1, column=i, value=c); h.font = FH; h.fill = H; h.alignment = Alignment(wrap_text=True, vertical='center'); ws.column_dimensions[h.column_letter].width = w
    ws.row_dimensions[1].height = 32

def build(src, out, kind):
    wb = openpyxl.load_workbook(src); ws = wb.active; sh = "'%s'" % ws.title; offline = kind == 'off'
    # bang quy tac N3:U15 (dung de tra muc thuong)
    last_rule = max(r for r in range(3, 40) if ws.cell(r, 14).value)
    tbl = {}
    for r in range(3, last_rule + 1):
        k = ws.cell(r, 14).value
        if k and k not in tbl: tbl[str(k).strip()] = ws.cell(r, 21).value
    rng_n, rng_u = '$N$3:$N$%d' % last_rule, '$U$3:$U$%d' % last_rule
    # doc dong da co (B:K) + style mau
    sty = {c: copy.copy(ws.cell(3, c)._style) for c in range(2, 12)}
    keep, kt_month = [], []
    cached = openpyxl.load_workbook(src, data_only=True).active; changed = []; max0 = ws.max_row
    for r in range(3, ws.max_row + 1):
        v = [ws.cell(r, c).value for c in range(2, 12)]
        if not any(v[i] is not None for i in (1, 2, 3, 4, 6, 7, 8, 9)): continue   # dong chi co cong thuc mau o cot G = dong trong
        if v[3] == MONTH:
            v = list(v)
            if isinstance(v[5], str) and v[5].startswith('='): v[5] = tbl.get(str(v[4] or '').strip())   # KT dung cong thuc tra bang (khong co gia tri luu san) -> tra lai bang quy tac
            kt_month.append(v)
        else: keep.append((r, v))
    for r in range(3, ws.max_row + 1):
        for c in range(2, 12): ws.cell(r, c).value = None
    new = []
    for old, v in keep: new.append(('keep', old, v))
    for rc in rows[kind]: new.append(('std', None, rc))
    # sap: thang cu truoc (giu thu tu), dong chuan sau dong thang < MONTH, dong thang > MONTH cuoi
    before = [x for x in new if x[0] == 'keep' and (x[2][3] or 0) < MONTH or (x[0] == 'keep' and x[2][3] is None)]
    after = [x for x in new if x[0] == 'keep' and (x[2][3] or 0) > MONTH]
    std = [x for x in new if x[0] == 'std']
    order = before + std + after; r = 3; stt = 0; fmls = 0
    for typ, old, v in order:
        stt += 1
        if typ == 'keep':
            vals = list(v)
            if isinstance(vals[4], str) and False: pass
            for c, x in enumerate(vals, 2):
                if c == 7 and isinstance(x, str) and x.startswith('='):
                    x = '=IFERROR(INDEX(%s,MATCH(F%d,%s,0)),"")' % (rng_u, r, rng_n); oldv = cached.cell(old, 7).value
                    if oldv in (None, '') and ws.cell(r, 6).value is not None: changed.append((r, vals[1], vals[4], oldv))
                ws.cell(r, c).value = x
        else:
            rc = v
            ws.cell(r, 3).value = disp(rc['acc']); ws.cell(r, 4).value = rc['day']; ws.cell(r, 5).value = MONTH; ws.cell(r, 6).value = rc['ab']
            base = tbl.get(rc['ab']); prod = rc['scope'] == 'Theo sản phẩm'
            expect = base * (rc['sl'] if prod else 1) / rc['n'] if base is not None else None
            if expect is not None and abs(expect - rc['amount']) <= 1:
                f = '=INDEX(%s,MATCH(F%d,%s,0))' % (rng_u, r, rng_n)
                if prod: f += '*J%d' % r
                if rc['n'] > 1: f += '/%d' % rc['n']
                ws.cell(r, 7).value = f; fmls += 1
            else:
                ws.cell(r, 7).value = rc['amount']   # khong khop bang quy tac -> giu so engine (hiem; xem ghi chu cuoi file)
            ws.cell(r, 8).value = rc['ma'] or None; ws.cell(r, 9).value = rc['sp'] or None; ws.cell(r, 10).value = rc['sl'] if rc['scope'] != 'Theo ngày (doanh số)' and rc['scope'] != 'Theo ngày (số đơn)' else None
            ws.cell(r, 11).value = rc['k']
        ws.cell(r, 2).value = stt
        for c in range(2, 12):
            ws.cell(r, c)._style = copy.copy(sty[c])
            if typ == 'std': ws.cell(r, c).fill = PatternFill(fill_type=None)
        r += 1
    last = r - 1
    for rr in range(r, max(max0, r) + 1):
        ws.cell(rr, 7).value = '=IFERROR(INDEX(%s,MATCH(F%d,%s,0)),"")' % (rng_u, rr, rng_n); ws.cell(rr, 7)._style = copy.copy(sty[7])
    hard = [x for x in std if not (x[2]['ab'] in tbl)]
    # ---- sheet tong theo sale
    t = wb.create_sheet('Tổng theo sale T%d' % MONTH); hdr(t, ['Tên Sale', 'Tổng thưởng T%d (đ)' % MONTH, 'Số khoản thưởng'], [34, 22, 18])
    names = sorted(set(disp(x[2]['acc']) for x in std), key=lambda n: -sum(x[2]['amount'] for x in std if disp(x[2]['acc']) == n))
    for i, n in enumerate(names, 2):
        t.cell(i, 1, n); t.cell(i, 2, '=SUMIFS(%s!$G$3:$G$%d,%s!$C$3:$C$%d,A%d,%s!$E$3:$E$%d,%d)' % (sh, last, sh, last, i, sh, last, MONTH))
        t.cell(i, 3, '=COUNTIFS(%s!$C$3:$C$%d,A%d,%s!$E$3:$E$%d,%d)' % (sh, last, i, sh, last, MONTH))
    n = len(names) + 2; t.cell(n, 1, 'TỔNG').font = FB; t.cell(n, 2, '=SUM(B2:B%d)' % (n - 1)).font = FB; t.cell(n, 3, '=SUM(C2:C%d)' % (n - 1)).font = FB
    for row in t.iter_rows(min_row=2, max_col=3):
        for c in row:
            if c.font != FB: c.font = FA
    for i in range(2, n + 1): t.cell(i, 2).number_format = '#,##0'
    t.cell(n + 2, 1, 'Ghi chú: mỗi dòng thưởng = 1 sale × 1 khoản; đơn nhiều sale đã chia đều theo số sale trên thẻ Pos (ghi trong công thức cột G, vd /2). Nguồn: dữ liệu gốc CRM (dltăă.xlsx) + engine thưởng CRM.').font = Font(name='Arial', size=9, italic=True, color='666666')
    t.freeze_panes = 'A2'
    # ---- check tay (chi file online; offline chi sale thu viec)
    c = wb.create_sheet('Cần check tay'); hdr(c, ['Sale', 'Ngày', 'Mã đơn', 'Lý do cần check', 'Ghi chú Pos'], [30, 12, 26, 70, 60])
    rv = [x for x in res['review'] if (x['sale'] == 'ngocNB2003saleoff') == offline]
    for i, x in enumerate(sorted(rv, key=lambda z: (z['date'], z['sale'])), 2):
        for j, val in enumerate([disp(x['sale']), x['date'], x.get('counter') or '', '; '.join(x['reasons']), (x.get('ghiChu') or '').replace('\n', ' ')[:200]], 1):
            c.cell(i, j, val).font = FA; c.cell(i, j).fill = Y
    c.cell(len(rv) + 3, 1, 'Số dòng cần check tay: %d (engine không tự quyết được — cần xem đơn trên Pos/Base).' % len(rv)).font = FB
    # ---- doi chieu KT tu dien (thang MONTH)
    d = wb.create_sheet('Đối chiếu KT tự điền'); hdr(d, ['Kết quả', 'Mã đơn / Ngày', 'KT (sale tự điền) — loại', 'KT — mức thưởng (đ)', 'KT — tên sale', 'Chuẩn — tổng thưởng (đ)', 'Chuẩn — chi tiết'], [18, 22, 22, 18, 34, 18, 70])
    groups = collections.OrderedDict()
    for x in std:
        rc = x[2]; key = (rc['oid'] or ('D%d|%s' % (rc['day'], rc['ab'])), rc['ab'])
        g = groups.setdefault(key, dict(codes=set(rc['codes']), tot=0, who=[], day=rc['day'], ab=rc['ab'], oid=rc['oid'])); g['tot'] += rc['amount']; g['who'].append(NAME.get(rc['acc'], rc['acc']))
    used = set(); outrows = []
    def kcode(v): return codes(v[6])
    for v in kt_month:
        cs = kcode(v); cls = str(v[4] or '').strip(); amt = v[5]
        if not cs:   # dong khong co ma don: thuong ngay (doanh so/so don) -> doi chieu theo (ngay, loai)
            hit = [k for k, g in groups.items() if g['day'] == v[2] and g['ab'] == cls and not g['oid']]
            for k in hit: used.add(k)
            std_t = sum(groups[k]['tot'] for k in hit)
            outrows.append(('Khớp' if hit and amt == std_t else ('KT dư' if not hit else 'Lệch tiền'), 'Ngày %s' % v[2], cls, amt, str(v[1] or '').strip(), std_t or None, '; '.join('%s: %d' % (','.join(groups[k]['who']), groups[k]['tot']) for k in hit)))
            continue
        hit = [k for k, g in groups.items() if g['oid'] and (cs & g['codes'])]
        for k in hit: used.add(k)
        std_t = sum(groups[k]['tot'] for k in hit)
        kq = 'KT dư (chuẩn không có)' if not hit else ('Khớp' if (amt or 0) == std_t else 'Lệch tiền')
        outrows.append((kq, ', '.join(sorted(cs)), cls, amt, str(v[1] or '').strip(), std_t or None, '; '.join('%s %s: %s' % (groups[k]['ab'], ','.join(groups[k]['who']), groups[k]['tot']) for k in hit)))
    for k, g in groups.items():
        if k not in used: outrows.append(('Chuẩn có, KT chưa điền', (g['oid'] and ', '.join(sorted(g['codes']))) or 'Ngày %d' % g['day'], g['ab'], None, '', g['tot'], ','.join(g['who'])))
    order_k = {'Lệch tiền': 0, 'KT dư (chuẩn không có)': 1, 'KT dư': 1, 'Chuẩn có, KT chưa điền': 2, 'Khớp': 3}
    outrows.sort(key=lambda z: order_k.get(z[0], 9))
    for i, rr in enumerate(outrows, 2):
        for j, val in enumerate(rr, 1):
            cell = d.cell(i, j, val); cell.font = FA
            if j in (4, 6): cell.number_format = '#,##0'
            if rr[0] != 'Khớp': cell.fill = Y
    cnt = collections.Counter(z[0] for z in outrows); k0 = len(outrows) + 3
    d.cell(k0, 1, 'Tổng kết').font = FB
    for i, (kq, nn) in enumerate(sorted(cnt.items()), 1): d.cell(k0 + i, 1, kq).font = FA; d.cell(k0 + i, 2, nn).font = FA
    d.cell(k0 + len(cnt) + 2, 1, 'Lưu ý: so theo mã đơn (tổng tiền cả đơn, cộng tất cả sale) vì KT ghi 1 dòng/đơn còn chuẩn tách từng sale. KT làm tròn/ghi tay nên "Lệch tiền" cần xem từng dòng.').font = Font(name='Arial', size=9, italic=True, color='666666')
    d.freeze_panes = 'A2'; d.auto_filter.ref = 'A1:G%d' % (len(outrows) + 1)
    # ---- don co tren Base nhung chua co dong tren Pos (engine chi tinh don co san pham tren Pos)
    if CHECK_DT and not offline:
        posc = set(); 
        for o in orders.values(): posc |= codes(str(o.get('ghiChu') or '').split('\n')[0])
        miss = []
        for r0 in openpyxl.load_workbook(CHECK_DT, read_only=True, data_only=True)['Base'].iter_rows(min_row=2, values_only=True):
            cn = str(r0[20] or '').strip().upper(); st = str(r0[7] or '')
            m0 = re.match(r'^(\d+)T(\d{1,2})/', cn)
            if not m0 or int(m0.group(2)) != MONTH or re.search(r'th[aấ]t b[aạ]i|h[uủ]y', st, re.I): continue
            val = r0[17] if isinstance(r0[17], (int, float)) else 0
            if val >= 10e6 and (m0.group(1) + 'T' + m0.group(2)) not in posc: miss.append((cn, str(r0[0])[:16], st, str(r0[13] or ''), val))
        e = wb.create_sheet('Đơn Base chưa có Pos'); hdr(e, ['Mã đơn Base', 'Ngày tạo Base', 'Trạng thái Base', 'Sale bán (Base)', 'Tổng giá trị (đ)'], [20, 18, 16, 40, 18])
        for i, mm in enumerate(sorted(miss), 2):
            for j, val in enumerate(mm, 1):
                cc = e.cell(i, j, val); cc.font = FA; cc.fill = Y
                if j == 5: cc.number_format = '#,##0'
        e.cell(len(miss) + 3, 1, 'Đơn Base ≥10tr (không Thất bại/Hủy) chưa có dòng trên Pos "dữ liệu đơn" nên engine chưa tính thưởng (không biết sản phẩm). Có thể Pos chưa kịp nhập — xuất lại sau khi Pos đủ.').font = Font(name='Arial', size=9, italic=True, color='666666')
        print('don Base chua co Pos (>=10tr):', len(miss))
    wb.save(out)
    print(kind, '| dong chuan:', len(std), '| dong KT cu T%d bi thay:' % MONTH, len(kt_month), '| cong thuc G:', fmls, '| G cung so:', len(std) - fmls, '| tong:', sum(x[2]['amount'] for x in std), '| check tay:', len(rv), '| doi chieu:', dict(cnt))
build(KT_ON, OUT_ON, 'on'); build(KT_OFF, OUT_OFF, 'off')
