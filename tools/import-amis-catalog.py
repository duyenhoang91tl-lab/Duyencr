#!/usr/bin/env python3
# Chuyển file mẫu AMIS "Mẫu xuất HĐ" (.xls) -> data/amis-catalog.json
# Dùng: python3 tools/import-amis-catalog.py "<đường dẫn file .xls>"   (cần: pip install xlrd)
# Chỉ lấy DANH MỤC (vật tư, kho, mã thống kê) — KHÔNG lấy dòng chứng từ mẫu (có SĐT khách thật).
import sys, json, xlrd
src = sys.argv[1]
wb = xlrd.open_workbook(src)
def s(v):
    if isinstance(v, float) and v == int(v): v = int(v)
    return str(v).strip()
vt = wb.sheet_by_name('Danh mục vật tư'); items = []; seen = {}; dup = []
for r in range(1, vt.nrows):
    row = [s(vt.cell_value(r, c)) for c in range(7)]
    if not row[0]: continue
    rec = {'code': row[0], 'name': row[1], 'dvt': row[2], 'tkDoanhThu': row[3], 'tkCK': row[4], 'tkGiaVon': row[5], 'tkKho': row[6]}
    if row[0] in seen: dup.append(row[0]); continue
    seen[row[0]] = 1; items.append(rec)
kh = wb.sheet_by_name('Danh mục kho'); kho = []
for r in range(3, kh.nrows):
    code = s(kh.cell_value(r, 2))
    if code: kho.append({'code': code, 'name': s(kh.cell_value(r, 3)), 'nguon': s(kh.cell_value(r, 4)), 'ghiChu': s(kh.cell_value(r, 5))})
mt = wb.sheet_by_name('Danh mục MTK'); mtk = []; nguon = []
for r in range(3, mt.nrows):
    code = s(mt.cell_value(r, 1))
    if code: mtk.append({'code': code, 'name': s(mt.cell_value(r, 2)), 'status': s(mt.cell_value(r, 3))})
    n = s(mt.cell_value(r, 6))
    if n: nguon.append({'nguon': n, 'mtk': s(mt.cell_value(r, 7)), 'status': s(mt.cell_value(r, 8))})
out = {'_note': 'Sinh tu tools/import-amis-catalog.py tu file mau AMIS. KHONG sua tay.', 'items': items, 'kho': kho, 'mtk': mtk, 'nguon': nguon}
json.dump(out, open('data/amis-catalog.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('vat tu', len(items), 'trung ma bo qua', len(dup), dup[:5], '| kho', len(kho), '| mtk', len(mtk), '| nguon', len(nguon))
print('thieu TK doanh thu:', sum(1 for i in items if not i['tkDoanhThu']), '| thieu TK gia von:', sum(1 for i in items if not i['tkGiaVon']))
