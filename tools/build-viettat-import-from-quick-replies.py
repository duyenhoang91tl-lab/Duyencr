# -*- coding: utf-8 -*-
"""Đổi bảng Quick Reply (xlsx 6 giọng, chuẩn hóa) -> file NHẬP cho CRM "Viết tắt" (cũng là kho của Pancake AI + Zalo AI).
Duyên yêu cầu 2026-12-08: đưa form trả lời mẫu vào Pancake AI và CRM mẫu viết tắt.

Dùng:  python3 tools/build-viettat-import-from-quick-replies.py [đường_dẫn_xlsx] [thư_mục_ra]
  mặc định: data/quick_replies_FINAL_chuan_hoa.xlsx  ->  data/viettat-import/

Ra:
  viettat_FINAL_tatca.json     toàn bộ (nhập làm mục CHUNG cho cả team: tài khoản admin)
  viettat_giong1..6.json       mỗi file = 1 giọng + các mục "bản gốc 1 giọng" (nhân viên nhập làm mục RIÊNG của mình)
  doi_chieu_hinh_ghi_am.xlsx   shortcut -> link hình / file ghi âm của tin gốc (kho Viết tắt chỉ nhận ảnh Drive, không nhận link Pancake)
  bao_cao_chuyen_doi.txt       số mục, số tin, chỗ đã đổi biến, kiểm tra giới hạn

Cách nhập: CRM -> tab Zalo AI -> ⌨️ Viết tắt -> Nhập (chọn file .json). OK = mục CHUNG (admin), Hủy = mục RIÊNG.
Đồng bộ với backend (gas_v13.js, saveVietTat_): viết tắt 1 từ không khoảng trắng <=30 ký tự; <=10 nội dung/mục; <=4000 ký tự/nội dung; thư mục <=100 ký tự.
Biến: #{LAST_NAME} -> {tên} (tên gọi = chữ cuối), #{FULL_NAME} -> {tên đầy đủ}. Không sửa chữ nào khác.
"""
import openpyxl, json, re, sys, os, collections, unicodedata
SRC = sys.argv[1] if len(sys.argv) > 1 else 'data/quick_replies_FINAL_chuan_hoa.xlsx'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'data/viettat-import'
os.makedirs(OUT, exist_ok=True)

wb = openpyxl.load_workbook(SRC, read_only=True)
rows = list(wb['quick_replies'].iter_rows(values_only=True))[1:]
muc = {r[0]: r for r in list(wb['muc_luc'].iter_rows(values_only=True))[1:]}   # shortcut, hạng mục, topic, giọng, số tin, ...

VARS = [('#{LAST_NAME}', '{tên}'), ('#{FULL_NAME}', '{tên đầy đủ}'), ('#{FIRST_NAME}', '{tên}')]
nvar = collections.Counter()
def conv(m):
    for a, b in VARS:
        if a in m: nvar[a] += m.count(a); m = m.replace(a, b)
    return m

groups = collections.OrderedDict()
for r in rows: groups.setdefault(r[2], []).append(r)

fold = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', s.lower().replace('đ', 'd')).encode('ascii', 'ignore').decode())
errs, seenfold = [], {}
items = []   # (shortcut, topic, giọng, [texts], rows)
for sc, rs in groups.items():
    texts = [conv((x[3] or '').strip()) for x in rs]
    texts = [t for t in texts if t]
    if not sc or re.search(r'\s', sc) or len(sc) > 30: errs.append(('viết tắt sai: ' + sc))
    if not texts: errs.append('mục rỗng: ' + sc)
    if len(texts) > 10: errs.append('>10 nội dung: ' + sc)
    if any(len(t) > 4000 for t in texts): errs.append('>4000 ký tự: ' + sc)
    k = fold(sc)
    if k in seenfold: errs.append('trùng viết tắt (không phân biệt dấu/hoa): %s ~ %s' % (sc, seenfold[k]))
    seenfold[k] = sc
    topic = (rs[0][1] or '').replace('/', '-').replace('\\', '-').replace('>', '-').strip()[:100]
    items.append((sc, topic, str(muc[sc][3]), texts, rs))

def build(sel):
    folders, fid = [{'id': 'default', 'name': 'Chung'}], {}
    snips = []
    for sc, topic, g, texts, rs in sel:
        if topic not in fid:
            fid[topic] = 'f%d' % (len(fid) + 1); folders.append({'id': fid[topic], 'name': topic})
        snips.append({'id': 's%d' % (len(snips) + 1), 'folderId': fid[topic], 'abbr': sc, 'keyword': topic, 'options': texts})
    return {'folders': folders, 'tombstones': [], 'snippets': snips}

def save(name, sel):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8') as f:
        json.dump(build(sel), f, ensure_ascii=False, indent=1)
    return len(sel), sum(len(i[3]) for i in sel)

rep = ['BÁO CÁO CHUYỂN ĐỔI QUICK REPLY -> VIẾT TẮT (CRM + Pancake AI + Zalo AI)', 'Nguồn: ' + SRC, '']
rep.append('Tổng: %d mục, %d nội dung, %d thư mục' % (len(items), sum(len(i[3]) for i in items), len({i[1] for i in items})))
rep.append('Biến đã đổi: ' + (', '.join('%s x%d' % kv for kv in nvar.items()) or 'không có'))
rep.append('Lỗi giới hạn: ' + ('KHÔNG' if not errs else '%d -> %s' % (len(errs), errs[:10])))
if errs: print('\n'.join(errs)); sys.exit(1)
if len(sys.argv) > 3 and sys.argv[3] == '--only-report': pass
n = save('viettat_FINAL_tatca.json', items); rep.append('viettat_FINAL_tatca.json: %d mục / %d nội dung' % n)
for v in '123456':
    sel = [i for i in items if i[2] == v or i[2] not in '123456']
    n = save('viettat_giong%s.json' % v, sel); rep.append('viettat_giong%s.json: %d mục / %d nội dung (giọng %s + bản gốc 1 giọng)' % ((v,) + n + (v,)))
rep.append('Mục "bản gốc 1 giọng" (chưa có 6 giọng, vd BG): %d mục' % sum(1 for i in items if i[2] not in '123456'))

# đối chiếu hình / ghi âm
o = openpyxl.Workbook(); w = o.active; w.title = 'doi_chieu'
w.append(['shortcut', 'topic', 'tin số', 'link hình (Pancake)', 'file ghi âm (tên)', 'file ghi âm (url)'])
nh = na = 0
for sc, topic, g, texts, rs in items:
    for k, r in enumerate(rs, 1):
        ph = (r[4] or '').strip(); fl = r[6] if r[6] and r[6] != '[]' else ''
        names, urls = [], []
        if fl:
            try: arr = json.loads(fl); names = [a.get('name', '') for a in arr]; urls = [a.get('url', '') for a in arr]
            except Exception: names = [fl]
        if ph or names:
            w.append([sc, topic, k, ph.replace(' ', '\n'), '\n'.join(names), '\n'.join(urls)]); nh += bool(ph); na += bool(names)
for k, x in enumerate([22, 22, 7, 70, 36, 60]): w.column_dimensions['ABCDEF'[k]].width = x
w.freeze_panes = 'A2'
o.save(os.path.join(OUT, 'doi_chieu_hinh_ghi_am.xlsx'))
rep.append('doi_chieu_hinh_ghi_am.xlsx: %d tin có hình, %d tin có ghi âm (phải gắn lại bằng ảnh Drive trong Viết tắt; tên file ghi âm còn từ cấm cần đổi trước khi up)' % (nh, na))
open(os.path.join(OUT, 'bao_cao_chuyen_doi.txt'), 'w', encoding='utf-8').write('\n'.join(rep) + '\n')
print('\n'.join(rep))
