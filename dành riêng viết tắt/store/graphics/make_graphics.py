#!/usr/bin/env python3
"""Sinh đồ hoạ cửa hàng Play từ SVG/HTML bằng Playwright: icon-512.png, feature-1024x500-{en,vi}.png.
Chạy: python3 store/graphics/make_graphics.py   (cần playwright + chromium)."""
import os, sys
from playwright.sync_api import sync_playwright
H = os.path.dirname(os.path.abspath(__file__))
def icon_svg(size, rounded=False):
    r = 'rx="%d"' % (size * 0.22) if rounded else ''
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 512 512">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0E7490"/><stop offset="1" stop-color="#14B8A6"/></linearGradient></defs>
<rect width="512" height="512" {r} fill="url(#g)"/>
<path d="M136 120h240a40 40 0 0 1 40 40v130a40 40 0 0 1-40 40H250l-82 64v-64h-32a40 40 0 0 1-40-40V160a40 40 0 0 1 40-40z" fill="#fff"/>
<path d="M276 148 190 280h62l-18 84 94-136h-64z" fill="#0E7490"/>
</svg>'''
COPY = {'en': ('SmartExpand', 'Type a shortcut. Send the full reply.', ['hi', 'Hello {name}! How can I help you today?']),
        'vi': ('Viết Tắt', 'Gõ viết tắt. Gửi trọn câu trả lời.', ['ch', 'Chào {tên} 😊 Mình có thể giúp gì cho bạn ạ?'])}
def feature_html(lang):
    t, sub, (ab, full) = COPY[lang]
    return f'''<html><body style="margin:0;width:1024px;height:500px;font-family:'Roboto','DejaVu Sans',sans-serif;background:linear-gradient(120deg,#0B4F63 0%,#0E7490 45%,#14B8A6 100%);display:flex;align-items:center;overflow:hidden;position:relative">
<div style="position:absolute;right:-120px;top:-140px;width:520px;height:520px;border-radius:50%;background:rgba(255,255,255,.07)"></div>
<div style="margin-left:70px;width:150px;height:150px;border-radius:34px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.28)">{icon_svg(150)}</div>
<div style="margin-left:40px;color:#fff;max-width:420px"><div style="font-size:60px;font-weight:700;line-height:1">{t}</div><div style="font-size:28px;margin-top:16px;opacity:.95;line-height:1.25">{sub}</div></div>
<div style="position:absolute;right:56px;top:120px;width:300px">
<div style="background:rgba(255,255,255,.18);border-radius:18px;padding:14px 18px;color:#fff;font-size:24px;margin-left:60px;text-align:right">{ab}</div>
<div style="margin:12px 0;color:#fff;font-size:30px;text-align:center">↓</div>
<div style="background:#fff;border-radius:18px 18px 18px 4px;padding:16px 18px;color:#134E4A;font-size:22px;line-height:1.3;box-shadow:0 8px 22px rgba(0,0,0,.2)">{full}</div></div></body></html>'''
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={'width': 512, 'height': 512}, device_scale_factor=1)
    pg.set_content(f'<body style="margin:0">{icon_svg(512)}</body>'); pg.screenshot(path=os.path.join(H, 'icon-512.png'), omit_background=False)
    pg2 = b.new_page(viewport={'width': 1024, 'height': 500}, device_scale_factor=1)
    for lang in COPY:
        pg2.set_content(feature_html(lang)); pg2.screenshot(path=os.path.join(H, f'feature-1024x500-{lang}.png'))
    b.close()
print('xong')
