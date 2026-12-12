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
if __name__ == '__main__':
    bad = check()
    if bad: sys.exit('Có %d lỗi' % bad)
    if '--check' in sys.argv: print('OK: %d key × %d ngôn ngữ' % (len(ROWS), len(LANGS))); sys.exit(0)
    for l, d in LANGS.items():
        os.makedirs(os.path.join(RES, d), exist_ok=True)
        out = ['<?xml version="1.0" encoding="utf-8"?>', '<!-- TỰ SINH từ android/i18n/t_*.py bằng i18n/gen_strings.py — KHÔNG sửa tay file này. -->', '<resources>']
        for k, v in ROWS.items():
            if l in v: out.append('    <string name="%s"%s>%s</string>' % (k, ' translatable="false" formatted="false"' if k in NOTRANSLATE else '', esc(v[l])))
        out.append('</resources>')
        open(os.path.join(RES, d, 'strings.xml'), 'w', encoding='utf-8').write('\n'.join(out) + '\n')
    print('Đã ghi', len(LANGS), 'file strings.xml,', len(ROWS), 'key')
