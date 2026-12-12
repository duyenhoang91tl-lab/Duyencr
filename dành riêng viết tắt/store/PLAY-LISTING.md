# Hồ sơ đăng CH Play — VietTat (bản độc lập, phát hành quốc tế)

> Tài liệu làm việc cho người đăng. Các giới hạn/điều kiện của Google Play thay đổi — **luôn đối chiếu lại trong Play Console** trước khi nộp.

## 1. Tài khoản & app
- Tài khoản nhà phát triển Google Play (phí đăng ký một lần; cần xác minh danh tính/địa chỉ theo quốc gia bạn chọn). Tài khoản **cá nhân** mới thường phải chạy **thử nghiệm kín (closed testing) với số người thử tối thiểu trong 14 ngày liên tục** trước khi xin lên bản chính thức — kiểm tra con số hiện hành trong Console.
- Tạo app: ngôn ngữ mặc định **English (United States)**, thêm bản dịch cho **7 ngôn ngữ còn lại: vi, es-419/es-ES, pt-BR, fr-FR, de-DE, ja-JP, id** (mô tả từng ngôn ngữ ở `store/LISTINGS.md`; chuỗi trong app đã có đủ 8 ngôn ngữ); loại **App**, miễn phí.
- `applicationId` = `com.duyen.vietatriengtu` (đổi trong `android/app/build.gradle.kts` **trước** khi tạo app trên Play; sau đó không đổi được).
- Mỗi bản phát hành: tăng `versionCode`; tải **AAB** (workflow "Build Android VietTat RIENG" → chạy tay → artifact `VietTatRieng-release-aab`); bật **Play App Signing**.

## 2. Thông tin cửa hàng
**Danh mục:** Productivity (Năng suất). **Thẻ:** keyboard shortcuts, text expander, quick replies.

**Title (≤30):** `VietTat – Text Shortcuts`
**Short description (≤80):** `Type a shortcut in any chat app and insert saved text, photos or voice clips.`

**Full description (EN, ≤4000):**
```
Answer faster in any chat app. Save the replies you send again and again, give each one a short abbreviation, and VietTat offers it the moment you type it.

HOW IT WORKS
1. Create a shortcut, e.g. "hi" → "Hello! How can I help you today?"
2. In WhatsApp, Messenger, Zalo, SMS or any other chat, type "hi".
3. A picker opens. Tap what you want — text, photos or voice clips — and insert it.

FEATURES
• Text, photos and voice clips in one shortcut; pick several at once
• Folders and sub-folders to keep hundreds of replies organised
• Variables: {name} = contact name, {date} date, {time} time, {weekday} weekday, {tomorrow} tomorrow
• Works offline; everything is stored on your phone
• Export and import your shortcuts as a file (back up or move to a new phone)
• Optional: connect your own server to share a team list (HTTPS)
• No ads. No tracking. No account.

ACCESSIBILITY SERVICE — PLEASE READ
VietTat uses Android's Accessibility Service to see what you type in a text field so it can recognise your shortcut, and to insert the content you choose. It ignores password fields. It never saves, logs or sends what you type or what is on your screen. You are asked for permission inside the app before anything is enabled, and you can switch it off any time in Settings > Accessibility.

PRIVACY
All data stays on your device unless you connect your own server. See the privacy policy linked on this page.
```

**Short description (VI):** `Gõ viết tắt trong mọi app chat để chèn nhanh chữ, hình, ghi âm đã lưu.`
**Mô tả đầy đủ (VI):**
```
Trả lời nhanh trong mọi app chat. Lưu những câu bạn hay gửi, đặt cho mỗi câu một từ viết tắt, và Viết Tắt hiện ngay nội dung khi bạn gõ.

CÁCH DÙNG
1. Tạo viết tắt, ví dụ "ch" → "Chào bạn! Mình có thể giúp gì ạ?"
2. Ở Zalo, Messenger, SMS… gõ "ch".
3. Màn chọn hiện ra. Chạm để chọn chữ, hình hoặc ghi âm rồi chèn.

TÍNH NĂNG
• Một viết tắt gồm chữ, hình, ghi âm; chọn nhiều thứ cùng lúc
• Thư mục mẹ/con để quản lý hàng trăm câu trả lời
• Biến: {tên} tên khách, {ngày}, {giờ}, {thứ}, {ngày mai}
• Chạy offline, dữ liệu nằm trên điện thoại
• Xuất/nhập file để sao lưu hoặc chuyển máy
• Tuỳ chọn: kết nối máy chủ riêng (HTTPS) để dùng chung danh sách trong nhóm
• Không quảng cáo, không theo dõi, không cần tài khoản

DỊCH VỤ TRỢ NĂNG — XIN ĐỌC
Viết Tắt dùng Dịch vụ Trợ năng của Android để nhìn chữ bạn gõ trong ô nhập, nhận ra viết tắt và chèn nội dung bạn chọn. Ô mật khẩu bị bỏ qua. App không lưu, không ghi nhật ký, không gửi đi những gì bạn gõ hay nội dung màn hình. App hỏi xin phép ngay trong ứng dụng trước khi bật, và bạn tắt được bất cứ lúc nào ở Cài đặt > Trợ năng.
```
(Đã đếm: EN 1.405 ký tự, VI 1.077 ký tự — dưới giới hạn 4000; title 24/30, short EN 77/80, short VI 70/80.)

**Chính sách quyền riêng tư (URL):** `https://duyenhoang91tl-lab.github.io/Duyencr/d%C3%A0nh%20ri%C3%AAng%20vi%E1%BA%BFt%20t%E1%BA%AFt/store/privacy-policy.html` — **mở thử trong trình duyệt trước khi nộp** (cần GitHub Pages đang bật cho repo). Nếu muốn URL gọn hơn, chép file sang chỗ có đường dẫn không dấu và sửa `privacy_url` trong `strings.xml`.

**Đồ hoạ cần chuẩn bị (chưa có — phải tạo):** icon 512×512 PNG; ảnh bìa (feature graphic) 1024×500; tối thiểu 2 ảnh chụp điện thoại (nên 4–8): màn danh sách, màn chọn nội dung khi gõ tắt, hộp công bố Trợ năng, form sửa. Chụp bản **tiếng Anh** cho listing EN.

### Chính sách pháp lý đa ngôn ngữ (`store/legal/`)
- 8 trang: `privacy-policy.html` (EN) + `legal/{vi,es,pt-BR,fr,de,ja,id}.html` (chính sách quyền riêng tư + điều khoản sử dụng + 10 cam kết; có quyền theo vùng GDPR/UK GDPR, CCPA/CPRA, LGPD, PIPEDA/Luật 25 Québec, Úc, APPI, UU PDP Indonesia, PDP Việt Nam, COPPA).
- **Trước khi nộp:** chạy `python3 store/fill-legal.py --name "<tên nhà phát triển>" --email "<email liên hệ>" --country "<quốc gia>" --law "<luật điều chỉnh>"` rồi `--check` (phải không còn token `[[...]]`). Mỗi listing ngôn ngữ trỏ tới trang cùng ngôn ngữ; ô Privacy policy trong Console cần 1 URL (dùng trang EN, trang này có thanh chọn ngôn ngữ).
- Bản dịch do AI soạn — **nên nhờ người bản ngữ/luật sư xem** trước khi coi là văn bản pháp lý chính thức. Nhà phát triển ở DE/AT/CH cần thêm **Impressum** (địa chỉ pháp lý) theo luật địa phương.

### Khai báo DSA (EEA/UK) và quốc gia phát hành
- Nếu phát hành ở EU/EEA: Play Console › Settings › **Trader status** — khai báo là **trader** (có hoạt động thương mại/mục đích kinh doanh) hoặc **non-trader**; trader phải cung cấp tên, địa chỉ, email, điện thoại (hiển thị công khai trên trang app ở EU). Khai đúng thực tế; hỏi người có chuyên môn nếu chưa chắc.
- Countries/regions: chọn nước muốn bán; có thể **bỏ Việt Nam**. Với mỗi nước chọn, chính sách quyền riêng tư phải đúng luật nước đó (đã có các mục vùng).

## 3. Khai báo Dịch vụ Trợ năng (Play Console › App content)
Bản đọc chính sách Google (đã kiểm tra 03/12/2026): app này **không phải công cụ trợ năng** (không dành cho người khuyết tật) nên:
- **KHÔNG** bật `isAccessibilityTool`; khai báo là app thường dùng API cho **chức năng của app** (app functionality).
- Công bố phải nằm **trong app**, hiện khi dùng bình thường, có đồng ý rõ ràng → đã làm (`A11yDisclosure`: tự hiện lần đầu, nút "Bật", và menu ⋮ › "Accessibility permission" để mở lại).
- **Video bắt buộc** (≤ vài phút, quay máy thật): (1) mở app lần đầu → hiện công bố → **Đồng ý** → vào Cài đặt Trợ năng bật dịch vụ → gõ viết tắt trong app chat → chèn; (2) **Từ chối** → thấy thông báo; (3) cách **gọi lại** màn công bố (menu ⋮).
- Trả lời "có thu thập/chia sẻ dữ liệu cá nhân qua API không": theo định nghĩa Google, "thu thập" = dữ liệu rời khỏi máy tới bạn/bên thứ ba. Dịch vụ xử lý chữ **ngay trên máy**, không gửi đi → trả lời đúng sự thật theo định nghĩa trong form; nếu phân vân, chọn cách khai báo thận trọng hơn.

## 4. Data safety (gợi ý, đối chiếu mã ngày 03/12/2026)
| Câu hỏi | Trả lời |
|---|---|
| App có thu thập/chia sẻ dữ liệu người dùng bắt buộc? | **Không** thu thập, không chia sẻ (không SDK, không máy chủ của nhà phát triển) |
| Dữ liệu mã hoá khi truyền? | Có — chỉ https; chỉ khi người dùng tự nối máy chủ |
| Người dùng yêu cầu xoá dữ liệu? | Dữ liệu chỉ ở trên máy: xoá trong app hoặc gỡ app |
| Âm thanh (ghi âm) | Chỉ ghi khi người dùng bấm Ghi âm, lưu trên máy, **không gửi** cho nhà phát triển |
| Ảnh/tệp | Người dùng tự chọn bằng bộ chọn hệ thống, lưu trên máy |
| Quảng cáo / phân tích | Không |
Tab ✍ Gõ dịch: văn bản xử lý **trên máy** bằng ML Kit; chỉ có mạng khi **tải gói ngôn ngữ** (từ Google, không kèm nội dung gõ). Khai "không thu thập" vẫn đúng theo định nghĩa, nhưng nên nêu trong chính sách (đã có).
Lưu ý: nếu sau này thêm máy chủ của chính bạn, đăng nhập, phân tích hay quảng cáo → **phải khai báo lại** Data safety và sửa chính sách.

## 5. Quyền & nội dung khác
- `RECORD_AUDIO`: tính năng ghi âm đính kèm viết tắt (tuỳ chọn, xin quyền khi dùng). `INTERNET`: chỉ khi nối máy chủ.
- Không có quyền vị trí/danh bạ/SMS/lưu trữ rộng. Ảnh/tệp lấy qua bộ chọn hệ thống.
- **Content rating:** làm bảng câu hỏi (không bạo lực/nội dung người lớn → thường Everyone/PEGI 3). **Target audience:** 18+ (tránh vào chương trình "Families").
- **Ads:** không. **Government/Financial/Health apps:** không.
- Quốc gia phát hành: chọn các nước bạn muốn (có thể **bỏ Việt Nam** theo ý bạn ở phần Countries/regions).

## 6. Rủi ro bị từ chối — nói thẳng
1. **Tự bấm nút ảnh của app khác** (`ExpanderService`, khi gửi nhiều hình) là phần Play dễ coi là "thao tác thay người dùng". Hợp lệ hơn nếu chỉ chạy sau khi người dùng bấm Chèn/Gửi (đã làm và đã nêu trong công bố), nhưng đây là điểm rủi ro nhất. **Phương án an toàn:** bản đầu đăng Play có thể **tắt tự-bấm** (chỉ chèn chữ + mở bảng chia sẻ cho hình) rồi bật lại sau khi đã được duyệt — cần sửa code, mình làm khi bạn muốn.
2. Play giới hạn Trợ năng cho app không phải công cụ trợ năng; **có thể** bị yêu cầu giải thích thêm/video lại. Đã chuẩn bị công bố + chính sách + video để giảm rủi ro, không đảm bảo được duyệt.
3. **Chưa build/chạy thử trên máy thật** trong phiên làm việc này (không có Android SDK). Phải: chạy workflow, cài APK, thử trên Android 15/16 (giao diện toàn màn hình mặc định ở targetSdk 36; bàn phím che ô nhập; menu ⋮; công bố).
4. **Đã làm (12/2026):** toàn bộ chữ giao diện đã nằm trong `strings.xml` 8 ngôn ngữ (sinh từ `android/i18n/t_*.py` bằng `python3 android/i18n/gen_strings.py`; thêm chuỗi mới = sửa bảng rồi chạy lại, `--check` kiểm đủ ngôn ngữ + tham số). Còn tiếng Việt: hộp chẩn đoán (chỉ bản debug) và nhật ký lỗi. Bản dịch do AI — nên có người bản ngữ rà, nhất là công bố Trợ năng.
5. App còn nhắc "Zalo/Messenger/Pancake/CRM" trong một số thông báo chẩn đoán; không vi phạm nhưng nên làm gọn.

## 7. Checklist trước khi bấm Gửi duyệt
- [ ] Workflow Build Android VietTat RIENG xanh (APK debug cài được; AAB release ký được)
- [ ] Thử máy thật: lần đầu mở → công bố → Đồng ý → bật Trợ năng → gõ tắt ở app chat → chèn chữ/hình/ghi âm
- [ ] Thử Từ chối công bố, thử mở lại từ menu
- [ ] Thử offline (tắt mạng) và thử nối máy chủ https hợp lệ / sai (báo lỗi)
- [ ] URL chính sách quyền riêng tư mở được
- [ ] Icon 512, ảnh bìa 1024×500, ≥2 ảnh chụp cho từng ngôn ngữ listing (đổi ngôn ngữ máy để chụp)
- [ ] `fill-legal.py --check` sạch; 8 trang pháp lý mở được; Trader status (DSA) đã khai nếu bán ở EU; thử đổi ngôn ngữ máy sang es/pt/fr/de/ja/id xem UI không bị cắt chữ
- [ ] Data safety + Khai báo Trợ năng + Content rating + Target audience đã điền
- [ ] Video khai báo Trợ năng đã tải lên
- [ ] Đã tăng `versionCode`; đã lưu khóa upload (`upload.jks`) ở 2 nơi an toàn
