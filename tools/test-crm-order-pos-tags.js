// Test gắn thẻ Pos ô "NV chăm sóc" + "Marketer" (js/99-f-crm-order-pos-tags.js) trên Chromium thật. Chạy: node tools/test-crm-order-pos-tags.js (cần playwright)
const path = require('path'), { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
(async () => {
  const br = await chromium.launch(), pg = await br.newPage({ viewport: { width: 1200, height: 900 } }), errs = [];
  pg.on('pageerror', e => errs.push(e.message));
  await pg.setContent('<meta charset="utf-8"><style>:root{--border:#ddd;--muted:#666}body{font-family:sans-serif}</style><div id="tab-taodon"><div id="xt-wrap-taodon"></div></div>');
  await pg.evaluate(() => {
    window.gsUrl = 'https://gs/exec'; window.currentUser = { name: 'Admin' }; window.registerExtraTab = () => {}; window.toasts = []; window.toast = m => toasts.push(m);
    window.SALE_PERSON_TAGS = { 'Thu Thủy': ['thuthuy95'] };
    window.fetch = async u => ({ json: async () => /salesReportOptions/.test(u) ? { saleB: ['dungnguyen1995', 'bichnguyen1993', 'anhNP1999'], marketer: ['Mkt Hà', 'Mkt Lan'] } : {} });
  });
  // ĐÚNG thứ tự nạp của index.html (có js/99-f-crm-order-pick.js): trước đây thiếu file này nên không phát hiện dropdown đè mất chip
  for (const f of ['js/99-d-crm-order.js', 'js/99-f-crm-order-pick.js', 'js/99-f-crm-order-pos-tags.js']) await pg.addScriptTag({ path: path.join(root, f) });
  await pg.evaluate(() => _coRender());
  const val = k => pg.evaluate(k => _co[k], k);
  await pg.click('#co-f-careName');
  await pg.waitForSelector('#co-taglist-careName >> text=dungnguyen1995');
  ok(!(await pg.textContent('#co-taglist-careName')).includes('Mkt Hà'), 'ô chăm sóc không gợi ý tên marketer');
  await pg.fill('#co-f-careName', 'dung'); await pg.press('#co-f-careName', 'Enter');
  ok(await val('careName') === 'dungnguyen1995', 'gõ + Enter gắn thẻ khớp');
  await pg.fill('#co-f-careName', 'bich'); await pg.click('#co-taglist-careName >> text=bichnguyen1993');
  ok(await val('careName') === 'dungnguyen1995, bichnguyen1993', 'bấm gợi ý gắn thẻ thứ 2');
  await pg.click('[aria-label="Gỡ thẻ dungnguyen1995"]');
  ok(await val('careName') === 'bichnguyen1993', '✕ gỡ thẻ');
  await pg.click('#co-f-marketer');
  ok((await pg.textContent('#co-taglist-marketer')).indexOf('Mkt Hà') === 0, 'ô marketer đưa tên marketer lên trước');
  await pg.fill('#co-f-marketer', 'mkt ha'); await pg.press('#co-f-marketer', 'Enter');
  await pg.fill('#co-f-marketer', 'người mới'); await pg.click('#co-f-note');
  ok(await val('marketer') === 'Mkt Hà, người mới', 'tìm không dấu + gõ tay rồi rời ô vẫn lưu');
  ok(await pg.locator('#co-f-careName[data-cop], #co-f-marketer[data-cop], #co-f-tags[data-cop]').count() === 0, 'nạp cùng file dropdown: 3 ô vẫn là chip, không bị dropdown đè');
  // ô Thẻ: chip, gợi ý gồm thẻ Pos, bỏ "@", gắn nhiều thẻ, gõ tay, tối đa 300 ký tự
  await pg.click('#co-f-tags'); await pg.waitForSelector('#co-taglist-tags >> text=anhNP1999');
  await pg.fill('#co-f-tags', '@anh'); await pg.press('#co-f-tags', 'Enter');
  ok(await val('tags') === 'anhNP1999', 'ô Thẻ: gõ @anh + Enter gắn thẻ Pos (bỏ @)');
  await pg.fill('#co-f-tags', 'bich'); await pg.click('#co-taglist-tags >> text=bichnguyen1993');
  await pg.fill('#co-f-tags', '@khách VIP'); await pg.click('#co-f-note');
  ok(await val('tags') === 'anhNP1999, bichnguyen1993, khách VIP', 'ô Thẻ: nhiều thẻ + gõ tay rời ô vẫn lưu, không còn @');
  await pg.click('#co-tags-tags [aria-label="Gỡ thẻ bichnguyen1993"]');
  { const v = await val('tags'); ok(v === 'anhNP1999, khách VIP', 'ô Thẻ: ✕ gỡ thẻ, thực tế: ' + JSON.stringify(v)); }
  await pg.fill('#co-f-tags', 'y'.repeat(400));
  ok((await val('tags')).length <= 300 && (await val('tags')).length > 80, 'ô Thẻ: tối đa 300 ký tự (không bị cắt ở 80)');
  await pg.fill('#co-f-tags', '');
  const P = await pg.evaluate(() => _coPayload(_co));
  ok(P.tags === 'anhNP1999, khách VIP', 'payload thẻ đúng chuỗi');
  ok(P.careName === 'bichnguyen1993' && P.marketer === 'Mkt Hà, người mới', 'payload gửi đúng chuỗi');
  await pg.evaluate(() => _coRender());
  ok(await pg.locator('#co-tags-marketer > span').count() === 2 && await pg.locator('#co-tags-tags > span').count() === 2, 'vẽ lại form vẫn còn thẻ (cả ô Thẻ)');
  await pg.fill('#co-f-marketer', 'x'.repeat(100));
  ok((await val('marketer')).length <= 80, 'không vượt 80 ký tự');
  await pg.fill('#co-f-marketer', '');
  await pg.evaluate(() => { _co = _coBlank(); _coRender(); });
  ok(await pg.locator('#co-tags-marketer > span').count() === 0 && await pg.locator('#co-tags-tags > span').count() === 0, 'đơn mới xoá thẻ cũ');
  if (process.env.SHOT) {
    await pg.evaluate(() => { _co.careName = 'bichnguyen1993, anhNP1999'; _coRender(); });
    await pg.click('#co-f-marketer');
    await pg.locator('#co-f-note').scrollIntoViewIfNeeded();
    await pg.screenshot({ path: process.env.SHOT });
  }
  ok(!errs.length, 'không lỗi JS ' + errs.join('; '));
  await br.close();
})();
