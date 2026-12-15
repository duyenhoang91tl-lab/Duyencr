/* CỬA VÀO TAB "🎁 COMBO" — file NHỎ nạp ngay; tab Combo (js/93-combo-tab.js, 56 KB) nạp KHI MỞ tab (js/00-lazy.js, module "combo").
 * Tab vẫn nằm sẵn trên thanh tab (LazyJs.tab); mở lần đầu → nạp js/93 → file gọi lại registerExtraTab('combo', …) → vẽ. Không hàm nào của js/93 được file khác gọi.
 * Gỡ stub = đổi thẻ js/93 trong index.html về <script src> thường. Test: tools/test-lazy-modules.js. Tài liệu: docs/crm-kb/15-toc-do-va-on-dinh.md */
LazyJs.tab('combo', 'combo', '🎁 Combo');
