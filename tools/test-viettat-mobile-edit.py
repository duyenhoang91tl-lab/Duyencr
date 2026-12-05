#!/usr/bin/env python3
# Test trinh duyet viettat.html (may chu gia): sua muc, them ghi am, chon anh Drive sau dang nhap. Can playwright.
import asyncio, json, os, base64
from playwright.async_api import async_playwright
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SN = {'id': 'vt_9', 'abbr': 'vong', 'keyword': 'k', 'nhom': 'A', 'options': ['mot', 'hai'], 'scope': 'me', 'images': [{'id': 'OLDIMGAAAAAAAAAAAA', 'name': 'cu'}], 'audios': [{'id': 'OLDAUDAAAAAAAAAAAA', 'name': 'cu.m4a'}]}
async def main():
    saved, logins = [], []
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 390, 'height': 800}, service_workers='block'); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        async def route(rt):
            q = rt.request; u = q.url
            if u.startswith('https://app.test/viettat.html'): return await rt.fulfill(body=open(R + '/viettat.html', encoding='utf-8').read(), content_type='text/html; charset=utf-8')
            if 'script.google' in u:
                if q.method == 'POST':
                    d = json.loads(q.post_data)
                    if d['action'] == 'webLogin': logins.append(d['username']); return await rt.fulfill(json={'ok': True, 'token': 'TK'})
                    if d['action'] == 'vietTatUploadAudio': return await rt.fulfill(json={'ok': True, 'id': 'NEWAUDAAAAAAAAAAAA', 'name': d['name']})
                    saved.append(d['snippet']); return await rt.fulfill(json={'ok': True, 'id': 'vt_9'})
                if 'plibDriveScan' in u: return await rt.fulfill(json={'ok': True, 'folders': [{'id': 'F1', 'name': 'Vong'}]})
                if 'plibFolderImages' in u: return await rt.fulfill(json={'ok': True, 'items': [{'fileId': 'DRVIMGAAAAAAAAAAAA', 'name': 'd.jpg', 'size': 9}, {'fileId': 'BIGIMGAAAAAAAAAAAA', 'name': 'big.jpg', 'size': 9000000}]})
                return await rt.fulfill(json={'ok': True, 'snippets': [SN]})
            await rt.abort()
        await pg.route('**/*', route)
        await pg.add_init_script("localStorage.setItem('vt_name','Duyen')")
        await pg.goto('https://app.test/viettat.html'); await pg.click('.sn'); await pg.click('#sh-edit')
        await pg.wait_for_selector('#addv-wrap:not([hidden])')
        await pg.set_input_files('#av-afile', [{'name': 'moi.m4a', 'mimeType': 'audio/mp4', 'buffer': b'abc'}])
        await pg.wait_for_function("document.querySelectorAll('#av-auds div').length==2")
        await pg.click('#av-drv'); await pg.fill('#pk-u', 'duyen'); await pg.fill('#pk-p', 'x'); await pg.click('#pk-login button')
        await pg.click('[data-f="F1"]'); await pg.click('.pk-c[data-id="BIGIMGAAAAAAAAAAAA"]'); await pg.click('.pk-c[data-id="DRVIMGAAAAAAAAAAAA"]')
        await pg.screenshot(path='/tmp/dt-pick.png'); await pg.click('#pk-ok'); await pg.click('#av-save'); await pg.wait_for_timeout(500)
        s = saved[-1] if saved else {}
        got = (s.get('id'), s.get('abbr'), s.get('options'), [x['id'][:6] for x in s.get('images', [])], [x['id'][:6] for x in s.get('audios', [])])
        print(got, 'login', logins, 'errors', errs)
        assert got == ('vt_9', 'vong', ['mot', 'hai'], ['OLDIMG', 'DRVIMG'], ['OLDAUD', 'NEWAUD']) and not errs
        assert 'x' not in (await pg.evaluate("Object.values(localStorage)"))
        print('OK'); await b.close()
asyncio.run(main())
