/* CỬA VÀO "ĐƠN CÁC KÊNH" — file NHỎ nạp ngay; phần nặng (7 file, 98 KB: js/100-a…f-kenh-*, js/101-kenh-flow-config) nạp KHI MỞ (js/00-lazy.js, module "kenh").
 *  • Tab "📦 Đơn các kênh" vẫn nằm trên thanh tab như cũ (LazyJs.tab đăng ký ngay bằng hàm vẽ giả); mở lần đầu → nạp module → module gọi lại registerExtraTab('kenhboard', …) → vẽ.
 *  • 3 cửa vào gọi từ file khác: openKenhFlowConfig + openOrderStatusFlow (Cài đặt → Luồng lên đơn / Luồng trạng thái đơn, js/29-sidenav), _knOpenDetail (bấm thông báo mở đơn, js/39-fn-notify).
 * Gỡ stub = đổi 7 thẻ type="text/lazy" trong index.html về <script src> thường. Test: tools/test-lazy-modules.js. Tài liệu: docs/crm-kb/15-toc-do-va-on-dinh.md */
LazyJs.tab('kenh', 'kenhboard', '📦 Đơn các kênh');
LazyJs.stub('kenh', ['openKenhFlowConfig', 'openOrderStatusFlow', '_knOpenDetail']);
