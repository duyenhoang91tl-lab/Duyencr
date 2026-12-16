#!/usr/bin/env python3
"""Sinh res/values*/strings.xml từ các bảng dịch i18n/t_*.py (mỗi bảng: ROWS = {key: {lang: text}}).
Chạy:  python3 i18n/gen_strings.py        (ghi file)    |    python3 i18n/gen_strings.py --check   (kiểm đủ 8 ngôn ngữ + khớp %1$s/%1$d giữa các bản)
Ngôn ngữ: en (mặc định, values/), vi, es, pt (values-pt-rBR), fr, de, ja, id (values-in). Key trong NOTRANSLATE chỉ cần bản en."""
import sys, glob, os, re, importlib.util
HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, '..', 'app', 'src', 'main', 'res')
LANGS = {'en': 'values', 'vi': 'values-vi', 'es': 'values-es', 'pt': 'values-pt-rBR', 'fr': 'values-fr', 'de': 'values-de', 'ja': 'values-ja', 'id': 'values-in'}
NOTRANSLATE = {'privacy_url'}
ROWS = {}
for f in sorted(glob.glob(os.path.join(HERE, 't_*.py'))):
    sp = importlib.util.spec_from_file_location(os.path.basename(f)[:-3], f); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m)
    for k, v in m.ROWS.items():
        if k in ROWS: sys.exit('Trùng key: ' + k)
        ROWS[k] = v
def esc(s):
    s = s.replace('&', '&amp;').replace('<', '&lt;').replace('\\', '\\\\').replace("'", "\\'").replace('"', '\\"').replace('\n', '\\n')
    return '@' + s[1:] if False else (('\\' + s) if s.startswith(('@', '?')) else s)
def fmt_args(s): return sorted(re.findall(r'%\d\$[sd]', s))
def check():
    bad = 0
    for k, v in ROWS.items():
        need = ['en'] if k in NOTRANSLATE else list(LANGS)
        for l in need:
            if l not in v or not v[l].strip(): print('THIẾU', k, l); bad += 1
        if 'en' in v:
            for l in need:
                if l in v and fmt_args(v[l]) != fmt_args(v['en']): print('LỆCH tham số', k, l, fmt_args(v[l]), fmt_args(v['en'])); bad += 1
    return bad
def render(l):
    out = ['<?xml version="1.0" encoding="utf-8"?>', '<!-- TỰ SINH từ android/i18n/t_*.py bằng i18n/gen_strings.py — KHÔNG sửa tay file này. -->', '<resources>']
    for k, v in ROWS.items():
        if l in v: out.append('    <string name="%s"%s>%s</string>' % (k, ' translatable="false" formatted="false"' if k in NOTRANSLATE else '', esc(v[l])))
    out.append('</resources>')
    return '\n'.join(out) + '\n'
def verify():
    """Mọi strings.xml trên đĩa PHẢI đúng bằng bản sinh từ t_*.py. Lệch = có người sửa tay strings.xml (sẽ bị ghi đè/mất ở lần sinh sau) hoặc quên cập nhật bảng dịch."""
    bad = 0
    for l, d in LANGS.items():
        f = os.path.join(RES, d, 'strings.xml')
        have = open(f, encoding='utf-8').read() if os.path.exists(f) else ''
        want = render(l)
        if have == want: continue
        bad += 1
        hk = set(re.findall(r'<string name="([^"]+)"', have)); wk = set(re.findall(r'<string name="([^"]+)"', want))
        print('LỆCH', d + '/strings.xml:', 'có trong xml nhưng KHÔNG có trong bảng dịch:', sorted(hk - wk) or '-', '| có trong bảng dịch nhưng thiếu trong xml:', sorted(wk - hk) or '-', '| (nếu cả hai "-" thì nội dung chữ khác nhau)')
    if bad: print('=> Sửa ở i18n/t_*.py rồi chạy: python3 android/i18n/gen_strings.py  (KHÔNG sửa tay strings.xml)')
    return bad
if __name__ == '__main__':
    bad = check()
    if bad: sys.exit('Có %d lỗi' % bad)
    if '--check' in sys.argv: print('OK: %d key × %d ngôn ngữ' % (len(ROWS), len(LANGS))); sys.exit(0)
    if '--verify' in sys.argv:
        if verify(): sys.exit(1)
        print('OK: strings.xml khớp 100%% với bảng dịch (%d key × %d ngôn ngữ)' % (len(ROWS), len(LANGS))); sys.exit(0)
    for l, d in LANGS.items():
        os.makedirs(os.path.join(RES, d), exist_ok=True)
        open(os.path.join(RES, d, 'strings.xml'), 'w', encoding='utf-8').write(render(l))
    print('Đã ghi', len(LANGS), 'file strings.xml,', len(ROWS), 'key')
