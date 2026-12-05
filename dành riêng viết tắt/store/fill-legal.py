#!/usr/bin/env python3
"""Điền thông tin nhà phát triển vào các trang pháp lý (privacy-policy.html + legal/*.html) rồi kiểm tra còn token nào sót.

Cách dùng (chạy trong thư mục này):
  python3 fill-legal.py --name "Tên cá nhân/công ty" --email "ban@example.com" --country "Vietnam" --law "Vietnam"
  python3 fill-legal.py --check        # chỉ kiểm tra: thoát mã 1 nếu còn [[TOKEN]] chưa điền (dùng trước khi nộp Play)

Lưu ý: --law là TÊN nơi tài phán bằng tiếng Anh (vd "Vietnam", "England and Wales", "the State of Delaware, USA"); bản EN ghép thành
"the laws of <law>", các bản dịch ghi nguyên tên đó sau nhãn "Luật áp dụng". Đặt email THẬT, hộp thư có người đọc (Play + luật yêu cầu đầu mối liên hệ).
"""
import argparse, glob, os, re, sys, html

HERE = os.path.dirname(os.path.abspath(__file__))
FILES = [os.path.join(HERE, 'privacy-policy.html')] + sorted(glob.glob(os.path.join(HERE, 'legal', '*.html')))
TOK = re.compile(r'\[\[[A-Z_]+\]\]')

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--name'); ap.add_argument('--email'); ap.add_argument('--country'); ap.add_argument('--law')
    ap.add_argument('--check', action='store_true')
    a = ap.parse_args()
    if not a.check:
        vals = {'[[DEVELOPER_NAME]]': a.name, '[[CONTACT_EMAIL]]': a.email, '[[DEVELOPER_COUNTRY]]': a.country, '[[GOVERNING_LAW]]': a.law}
        if a.email and not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', a.email):
            sys.exit('Email không hợp lệ: ' + a.email)
        for f in FILES:
            t = open(f, encoding='utf-8').read(); o = t
            for k, v in vals.items():
                if v: t = t.replace(k, html.escape(v, quote=False) if k != '[[CONTACT_EMAIL]]' else v)
            if t != o: open(f, 'w', encoding='utf-8').write(t); print('đã điền:', os.path.relpath(f, HERE))
    left = {}
    for f in FILES:
        for k in set(TOK.findall(open(f, encoding='utf-8').read())): left.setdefault(k, []).append(os.path.basename(f))
    if left:
        for k, fs in sorted(left.items()): print('CÒN SÓT', k, 'trong', len(fs), 'trang:', ', '.join(fs))
        sys.exit(1)
    print('OK: không còn token nào.')

main()
