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
RES, ORD, KT_ON, KT_OFF, OUT = sys.argv[1:6]
MONTH = int(sys.argv[6]) if len(sys.argv) > 6 else 11
CHECK_DT = sys.argv[7] if len(sys.argv) > 7 else ''   # (tuy chon) file co sheet 'Base' -> liet ke don Base >=10tr chua co dong tren Pos
res = json.load(open(RES, encoding='utf8')); orders = {o['id']: o for o in json.load(open(ORD, encoding='utf8'))}
NAME = {'ninhnga99': 'Mai Ninh', 'biichnguyen1993': 'Nguyễn Thị Bích', 'thuydinh95': 'O16 Thuydinh1995', 'phuongthao2000': 'O13 phuongthao2000', 'anhtrinh1995': 'Trịnh Phương Anh',
        'dungnguyen1995': 'Dung Nguyen', 'ninhLTK1984': 'Le Ninh', 'thuyha88': 'Thúy Hà', 'minhquach1995': 'Minh Quách', 'tuoipham1993': 'Tươi', 'menbui2002': 'Mến',
        'ngocNB2003saleoff': 'Nguyễn Bích Ngọc', 'yenNTH2004': 'Nguyễn Thị Hải Yến', 'thuongBT': 'Bùi  Thươngg', 'anhNP1999': 'Nguyễn Phương Anh', 'mainguyen97': 'Nguyễn Thị Tuyết Mai'}   # tên hiển thị như CRM (Duyên đã đặt); tài khoản khác giữ nguyên tài khoản
import os
PROB = set(json.load(open(os.environ.get('PROB_JSON', '/dev/null'))).keys()) if os.environ.get('PROB_JSON') else {'ngocNB2003saleoff'}
def disp(acc): return NAME.get(acc, acc)
def abbr(prog, offline, detail=''):
    p = prog
    if 'Đơn đầu tiên' in p: return 'Đơn đầu'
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
    acc = s['name']; off = acc in PROB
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


from openpyxl import Workbook
H = PatternFill('solid', fgColor='1F3A5F'); Y = PatternFill('solid', fgColor='FFF3CD'); G = PatternFill('solid', fgColor='E8F0FE')
FA = Font(name='Arial', size=10); FB = Font(name='Arial', size=10, bold=True); FH = Font(name='Arial', size=10, bold=True, color='FFFFFF'); FN = Font(name='Arial', size=9, italic=True, color='666666')
def hdr(ws, cols, widths):
    for i, (c, w) in enumerate(zip(cols, widths), 1):
        h = ws.cell(row=1, column=i, value=c); h.font = FH; h.fill = H; h.alignment = Alignment(wrap_text=True, vertical='center'); ws.column_dimensions[h.column_letter].width = w
    ws.row_dimensions[1].height = 32
def rules(path):
    w = openpyxl.load_workbook(path).active; out = []
    for r in range(3, 40):
        if w.cell(r, 14).value: out.append((str(w.cell(r, 14).value).strip(), w.cell(r, 15).value, w.cell(r, 21).value))
    return out
R_ON, R_OFF = rules(KT_ON), rules(KT_OFF)
wb = Workbook(); m = wb.active; m.title = 'Thưởng T%d chuẩn' % MONTH
# ---- sheet Quy tac (2 bang)
q = wb.create_sheet('Quy tắc'); hdr(q, ['Viết tắt', 'Nội dung thưởng', 'Mức thưởng (đ)', '', 'Viết tắt', 'Nội dung thưởng', 'Mức thưởng (đ)'], [12, 36, 16, 3, 12, 36, 16])
q.cell(1, 1).value = 'ONLINE / CHÍNH THỨC — Viết tắt'; q.cell(1, 5).value = 'OFFLINE / THỬ VIỆC — Viết tắt'
for i, (a, n_, u) in enumerate(R_ON, 2):
    q.cell(i, 1, a).font = FA; q.cell(i, 2, n_).font = FA; c = q.cell(i, 3, u); c.font = Font(name='Arial', size=10, color='0000FF'); c.number_format = '#,##0'
for i, (a, n_, u) in enumerate(R_OFF, 2):
    q.cell(i, 5, a).font = FA; q.cell(i, 6, n_).font = FA; c = q.cell(i, 7, u); c.font = Font(name='Arial', size=10, color='0000FF'); c.number_format = '#,##0'
q.cell(max(len(R_ON), len(R_OFF)) + 4, 1, 'Nguồn: 2 file KT Thưởng_online / Thưởng_offline (chữ xanh = số nhập tay từ bảng KT). Cột Mức thưởng ở sheet chính tra bảng này.').font = FN
ON_N, ON_U = "'Quy tắc'!$A$2:$A$%d" % (len(R_ON) + 1), "'Quy tắc'!$C$2:$C$%d" % (len(R_ON) + 1)
OF_N, OF_U = "'Quy tắc'!$E$2:$E$%d" % (len(R_OFF) + 1), "'Quy tắc'!$G$2:$G$%d" % (len(R_OFF) + 1)
tb_on = {}; tb_off = {}
for a, n_, u in R_ON: tb_on.setdefault(a, u)
for a, n_, u in R_OFF: tb_off.setdefault(a, u)
# ---- sheet chinh
hdr(m, ['STT', 'Tên Sale', 'Ngày nhận thưởng', 'Tháng thưởng', 'Phân loại thưởng', 'Mức thưởng (đ)', 'Mã đơn', 'Sản phẩm', 'Số lượng SP', 'Giá trị đơn (đ)', 'Bảng áp dụng'], [6, 32, 11, 9, 14, 15, 26, 60, 10, 16, 16])
std = sorted(recs, key=lambda r: (r['day'], r['acc'], r['ma'])); fm = 0
for i, rc in enumerate(std, 1):
    r = i + 1; off = rc['off']; tb = tb_off if off else tb_on; nn, uu = (OF_N, OF_U) if off else (ON_N, ON_U)
    base = tb.get(rc['ab']); prod = rc['scope'] == 'Theo sản phẩm'
    expect = base * (rc['sl'] if prod else 1) / rc['n'] if base is not None else None
    vals = [i, disp(rc['acc']), rc['day'], MONTH, rc['ab']]
    if expect is not None and abs(expect - rc['amount']) <= 1:
        f = '=INDEX(%s,MATCH(E%d,%s,0))' % (uu, r, nn) + ('*I%d' % r if prod else '') + ('/%d' % rc['n'] if rc['n'] > 1 else ''); fm += 1
    else: f = rc['amount']
    vals += [f, rc['ma'] or None, rc['sp'] or None, rc['sl'] if rc['scope'] not in ('Theo ngày (doanh số)', 'Theo ngày (số đơn)') else None, rc['k'], 'Thử việc (offline)' if off else 'Chính thức (online)']
    for c, v in enumerate(vals, 1):
        x = m.cell(r, c, v); x.font = FA
        if c in (6, 10): x.number_format = '#,##0'
n = len(std) + 2; m.cell(n, 2, 'TỔNG').font = FB; t_ = m.cell(n, 6, '=SUM(F2:F%d)' % (n - 1)); t_.font = FB; t_.number_format = '#,##0'
m.cell(n + 2, 2, 'Mỗi dòng = 1 sale × 1 khoản thưởng; đơn nhiều sale chia đều theo số sale trên thẻ Pos (vd /2 trong công thức). Ngày tính = ngày lên đơn trên Base.').font = FN
m.freeze_panes = 'C2'; m.auto_filter.ref = 'A1:K%d' % (n - 1)
# ---- tong theo sale
t = wb.create_sheet('Tổng theo sale'); hdr(t, ['Tên Sale', 'Bảng áp dụng', 'Tổng thưởng T%d (đ)' % MONTH, 'Số khoản'], [34, 20, 20, 10])
names = sorted(set((disp(r['acc']), r['off']) for r in recs), key=lambda z: -sum(r['amount'] for r in recs if disp(r['acc']) == z[0]))
sh = "'Thưởng T%d chuẩn'" % MONTH
for i, (nm, off) in enumerate(names, 2):
    t.cell(i, 1, nm).font = FA; t.cell(i, 2, 'Thử việc (offline)' if off else 'Chính thức (online)').font = FA
    t.cell(i, 3, '=SUMIFS(%s!$F$2:$F$%d,%s!$B$2:$B$%d,A%d)' % (sh, n - 1, sh, n - 1, i)).number_format = '#,##0'; t.cell(i, 4, '=COUNTIFS(%s!$B$2:$B$%d,A%d)' % (sh, n - 1, i))
k = len(names) + 2; t.cell(k, 1, 'TỔNG').font = FB; t.cell(k, 3, '=SUM(C2:C%d)' % (k - 1)).font = FB; t.cell(k, 3).number_format = '#,##0'; t.cell(k, 4, '=SUM(D2:D%d)' % (k - 1)).font = FB
for row in t.iter_rows(min_row=2, max_row=k - 1):
    for c in row: c.font = FA
t.freeze_panes = 'A2'
# ---- can check tay
c = wb.create_sheet('Cần check tay'); hdr(c, ['Sale', 'Ngày', 'Mã đơn', 'Lý do cần check', 'Ghi chú Pos'], [30, 12, 26, 70, 60])
rv = sorted(res['review'], key=lambda z: (z['date'], z['sale']))
for i, x in enumerate(rv, 2):
    for j, val in enumerate([disp(x['sale']), x['date'], x.get('counter') or '', '; '.join(x['reasons']), (x.get('ghiChu') or '').replace('\n', ' ')[:200]], 1):
        c.cell(i, j, val).font = FA; c.cell(i, j).fill = Y
c.cell(len(rv) + 3, 1, 'Số dòng cần check tay: %d (engine không tự quyết được).' % len(rv)).font = FB
# ---- sale tu dien (THAM KHAO) + doi chieu
ws0 = openpyxl.load_workbook(KT_ON).active; kt = []
for r in range(3, ws0.max_row + 1):
    v = [ws0.cell(r, cc).value for cc in range(2, 12)]
    if v[3] == MONTH and any(v[i] is not None for i in (1, 2, 4, 6)):
        v = list(v)
        if isinstance(v[5], str) and v[5].startswith('='): v[5] = tb_on.get(str(v[4] or '').strip())
        kt.append(v)
groups = collections.OrderedDict()
for rc in std if False else recs:
    key = (rc['oid'] or ('D%d|%s' % (rc['day'], rc['ab'])), rc['ab'])
    g = groups.setdefault(key, dict(codes=set(rc['codes']), tot=0, who=[], day=rc['day'], ab=rc['ab'], oid=rc['oid'])); g['tot'] += rc['amount']; g['who'].append(NAME.get(rc['acc'], rc['acc']))
used = set(); out = []
for v in kt:
    cs = codes(v[6]); cls = str(v[4] or '').strip(); amt = v[5]
    if not cs:
        hit = [k_ for k_, g in groups.items() if g['day'] == v[2] and g['ab'] == cls and not g['oid']]
    else: hit = [k_ for k_, g in groups.items() if g['oid'] and (cs & g['codes'])]
    for k_ in hit: used.add(k_)
    st = sum(groups[k_]['tot'] for k_ in hit)
    kq = 'Chuẩn không có' if not hit else ('Khớp' if (amt or 0) == st else 'Lệch tiền')
    out.append((kq, ', '.join(sorted(cs)) or 'Ngày %s' % v[2], cls, amt, str(v[1] or '').strip(), str(v[7] or '').strip(), st or None, '; '.join('%s %s: %s' % (groups[k_]['ab'], ','.join(groups[k_]['who']), groups[k_]['tot']) for k_ in hit)))
for k_, g in groups.items():
    if k_ not in used: out.append(('Sale chưa điền', (g['oid'] and ', '.join(sorted(g['codes']))) or 'Ngày %d' % g['day'], g['ab'], None, '', '', g['tot'], ','.join(g['who'])))
od = {'Lệch tiền': 0, 'Chuẩn không có': 1, 'Sale chưa điền': 2, 'Khớp': 3}; out.sort(key=lambda z: od[z[0]])
d = wb.create_sheet('Sale điền (tham khảo)'); hdr(d, ['So với chuẩn', 'Mã đơn / Ngày', 'Sale điền — loại', 'Sale điền — mức (đ)', 'Sale điền — tên', 'Sale điền — sản phẩm', 'Chuẩn — tổng (đ)', 'Chuẩn — chi tiết'], [18, 22, 16, 16, 30, 24, 16, 60])
for i, rr in enumerate(out, 2):
    for j, val in enumerate(rr, 1):
        x = d.cell(i, j, val); x.font = FA
        if j in (4, 7): x.number_format = '#,##0'
        if rr[0] != 'Khớp': x.fill = Y
cn = collections.Counter(z[0] for z in out); k = len(out) + 3
d.cell(k, 1, 'Tổng kết').font = FB
for i, (a, b) in enumerate(sorted(cn.items()), 1): d.cell(k + i, 1, a).font = FA; d.cell(k + i, 2, b).font = FA
d.cell(k + len(cn) + 2, 1, 'CHỈ THAM KHẢO (do sale tự điền, có thể thiếu/sai). Số chuẩn nằm ở sheet chính. "Sale chưa điền" = chuẩn có thưởng nhưng sale không ghi.').font = FN
d.freeze_panes = 'A2'; d.auto_filter.ref = 'A1:H%d' % (len(out) + 1)
# ---- don Base chua co Pos
if CHECK_DT:
    posc = set()
    for o in orders.values(): posc |= codes(str(o.get('ghiChu') or '').split('\n')[0])
    miss = []
    for r0 in openpyxl.load_workbook(CHECK_DT, read_only=True, data_only=True)['Base'].iter_rows(min_row=2, values_only=True):
        cn_ = str(r0[20] or '').strip().upper(); st = str(r0[7] or ''); m0 = re.match(r'^(\d+)T(\d{1,2})/', cn_)
        if not m0 or int(m0.group(2)) != MONTH or re.search(r'th[aấ]t b[aạ]i|h[uủ]y', st, re.I): continue
        val = r0[17] if isinstance(r0[17], (int, float)) else 0
        if val >= 10e6 and (m0.group(1) + 'T' + m0.group(2)) not in posc: miss.append((cn_, str(r0[0])[:16], st, str(r0[13] or ''), val))
    e = wb.create_sheet('Đơn Base chưa có Pos'); hdr(e, ['Mã đơn Base', 'Ngày tạo Base', 'Trạng thái', 'Sale bán (Base)', 'Giá trị (đ)'], [20, 18, 16, 40, 16])
    for i, mm in enumerate(sorted(miss), 2):
        for j, val in enumerate(mm, 1):
            x = e.cell(i, j, val); x.font = FA; x.fill = Y
            if j == 5: x.number_format = '#,##0'
    e.cell(len(miss) + 3, 1, 'Đơn Base ≥10tr chưa có dòng Pos nên chưa tính thưởng (chưa biết sản phẩm). Xuất lại khi Pos đủ.').font = FN
DACHINH = os.environ.get('DACHINH', ''); PENDING = os.environ.get('PENDING', '')
if DACHINH:
    dd = openpyxl.load_workbook(DACHINH, data_only=True).worksheets[0]
    ref = collections.defaultdict(collections.Counter); refd = collections.Counter()
    for r in range(2, dd.max_row + 1):
        if not isinstance(dd.cell(r, 1).value, int): continue
        cs = sorted(codes(dd.cell(r, 7).value)); v = dd.cell(r, 6).value or 0; cl = dd.cell(r, 5).value
        if cs: ref[cs[0]][cl] += v
        else: refd[(dd.cell(r, 3).value, cl)] += v
    ours = collections.defaultdict(collections.Counter)
    for rc in recs:
        if rc['codes']: ours[sorted(rc['codes'])[0]][rc['ab']] += rc['amount']
    cmp_ = wb.create_sheet('So với bản đã chỉnh'); hdr(cmp_, ['Mã đơn', 'Bản đã chỉnh (đ)', 'Bản đã chỉnh — loại', 'Bản chuẩn này (đ)', 'Bản chuẩn — loại', 'Chênh (đ)'], [16, 16, 22, 16, 30, 12])
    rows_ = []
    for c_ in sorted(set(ref) | set(ours), key=lambda z: int(re.match(r'\d+', z).group())):
        a = round(sum(ref[c_].values())); b = round(sum(ours[c_].values()))
        if abs(a - b) > 2: rows_.append((c_, a, ', '.join('%s %d' % (k, round(v)) for k, v in ref[c_].items()), b, ', '.join('%s %d' % (k, round(v)) for k, v in ours[c_].items()), b - a))
    for i, rr in enumerate(rows_, 2):
        for j, val in enumerate(rr, 1):
            x = cmp_.cell(i, j, val); x.font = FA; x.fill = Y
            if j in (2, 4, 6): x.number_format = '#,##0'
    cmp_.cell(len(rows_) + 3, 1, 'Chỉ liệt kê đơn lệch. Chênh dương = chuẩn mới cao hơn bản đã chỉnh. Phần lớn là đơn bản đã chỉnh thiếu do CRM bỏ (số lượng lỗi định dạng ngày trên Pos) hoặc luật combo/giá nhẫn.').font = FN
    cmp_.freeze_panes = 'A2'
if PENDING:
    pd_ = json.load(open(PENDING, encoding='utf8')); p = wb.create_sheet('Chờ xác nhận'); hdr(p, ['Sale / mã đơn', 'Ngày', 'Khoản thưởng', 'Số tiền (đ)', 'Lý do chưa tính vào tổng'], [30, 12, 44, 14, 70])
    k_ = 2
    for nm, tot, its in pd_:
        for (dt, pr, am, cn2) in its:
            for j, val in enumerate([nm + ' ' + cn2, dt, pr, am, 'Tài khoản không có trong đội sale CRM T11 và không có trong bảng sale tự điền — Duyên xác nhận có tính không'], 1):
                x = p.cell(k_, j, val); x.font = FA; x.fill = Y
                if j == 4: x.number_format = '#,##0'
            k_ += 1
    for j, val in enumerate(['Ngà (Mai Ninh) — 904T11', '', 'T21 nhẫn Tourmaline cao cấp', 100000, 'Pos ghi sản phẩm là MẶT CỔ tour cao cấp (33,5tr) chứ không phải nhẫn → theo quy tắc "đúng nhẫn" không tính; bảng điền ghi T31, bản đã chỉnh ghi T21 (nhẫn 27,5tr). Xác nhận đơn này có nhẫn không'], 1):
        x = p.cell(k_, j, val); x.font = FA; x.fill = Y
        if j == 4: x.number_format = '#,##0'
    p.freeze_panes = 'A2'
wb.save(OUT); print('dong:', len(std), 'cong thuc:', fm, 'tong:', sum(r['amount'] for r in recs), dict(cn))
