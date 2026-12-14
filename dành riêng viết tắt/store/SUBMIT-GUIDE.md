# Hướng dẫn nộp VietTat lên Google Play (làm từng bước, tick từng ô)

> Soạn 14/12/2026. Giao diện Play Console có thể đổi tên mục; ý chính giữ nguyên. Không đảm bảo được duyệt — Trợ năng là mục Google xét kỹ nhất.

## A. Trước khi vào Play Console
- [ ] **Bản build xanh:** GitHub › tab Actions › "Build Android VietTat RIENG" (lần chạy mới nhất xanh). Đỏ → gửi mình log.
- [ ] **Trang chính sách có URL công khai** (Play bắt buộc). `privacy_url` trong app trỏ `https://duyenhoang91tl-lab.github.io/Duyencr/…/store/privacy-policy.html` → cần bật **GitHub Pages**: repo › Settings › Pages › Source: Deploy from branch › `main` / `(root)` › Save, đợi ~2 phút rồi mở thử URL (phải thấy trang, có thanh chọn ngôn ngữ). Repo private thì Pages công khai có thể cần gói trả phí — khi đó báo mình, đổi sang nơi lưu khác (vd Cloudflare Pages) và sửa `privacy_url`.
- [ ] Ảnh chụp màn hình thật (2–8 ảnh/ngôn ngữ, máy thật, tỉ lệ dọc). Gợi ý: danh sách viết tắt · bảng chọn khi gõ tắt · hộp công bố Trợ năng · form sửa · tab Gõ dịch.
- [ ] Icon `store/graphics/icon-512.png`, ảnh bìa `feature-1024x500-en.png` (và `-vi.png` cho listing tiếng Việt).

## B. Tạo tài khoản và app
1. Tài khoản nhà phát triển (phí một lần 25 USD, xác minh danh tính thật). Loại **Cá nhân** là đủ. Tài khoản cá nhân mới có thể phải **thử nghiệm kín (closed test) ≥12 người trong 14 ngày** trước khi được phát hành công khai — hãy xem yêu cầu hiện hành trong Console.
2. Create app › tên **VietTat – Text Shortcuts** (≤30 ký tự), ngôn ngữ mặc định **English (United States)**, loại App, **Free**.
3. Tick các cam kết (Developer Program Policies, US export laws).

## C. Nội dung app (App content)
| Mục | Khai gì |
|---|---|
| Privacy policy | URL trang EN ở mục A |
| App access | Không cần đăng nhập → "All functionality available without special access" |
| Ads | Không có quảng cáo |
| Content rating | Điền bảng câu hỏi: không bạo lực/tình dục/cờ bạc; có tương tác người dùng? **Không** (app không có mạng xã hội) |
| Target audience | **18+** (không nhắm trẻ em) |
| Data safety | Theo bảng ở `PLAY-LISTING.md` mục 4: không thu thập/chia sẻ dữ liệu; dữ liệu nằm trên máy |
| Government apps / Financial / Health | Không |
| **Accessibility API declaration** | Xem mục D |
| News app, COVID | Không |

## D. Khai báo Dịch vụ Trợ năng (quan trọng nhất)
- Mô tả công dụng cốt lõi: *"VietTat lets users define their own text shortcuts. The Accessibility Service reads the text of the field the user is typing in only to match it with the user's own shortcuts, and inserts the content the user picked. It does not store, log or transmit any text or screen content, ignores password fields, and never taps buttons in other apps."*
- Khai rõ app **không phải công cụ trợ năng** (không đánh dấu "isAccessibilityTool").
- **Video** (30–60 giây, quay màn hình máy thật, có thể phụ đề EN) theo thứ tự:
  1. Mở app lần đầu → hiện hộp **công bố nổi bật** (đọc được toàn bộ chữ) → bấm **Đồng ý và tiếp tục**.
  2. Màn Cài đặt › Trợ năng › bật dịch vụ VietTat.
  3. Mở một app chat → gõ một viết tắt → bảng chọn hiện → chọn → chữ được chèn vào ô.
  4. Quay lại app, mở menu › Chính sách quyền riêng tư.
  5. (tuỳ chọn) bật/tắt dịch vụ để chứng minh tắt được.
- Đưa video lên YouTube (Unlisted) và dán link.

## E. Listing
- Mô tả: `PLAY-LISTING.md` mục 2 (EN, VI) và `LISTINGS.md` (es, pt-BR, fr, de, ja, id). Mỗi ngôn ngữ thêm ở **Translations**.
- Developer contact: email `duyenhoang91.tl@gmail.com` (hiển thị công khai); website tuỳ chọn.

## F. Quốc gia & EU
- Production/Testing › **Countries/regions**: chọn các nước muốn bán, **bỏ Việt Nam**.
- Nếu bán ở EU/EEA: Settings › **Trader status** (DSA) khai đúng thực tế; trader sẽ hiện tên/địa chỉ/email/điện thoại công khai ở EU.

## G. Tải bản build
1. Actions › "Build Android VietTat RIENG" › **Run workflow** (nhánh main) để ra file `.aab` đã ký (cần 4 secret `VT_KEYSTORE_BASE64`, `VT_KEYSTORE_PASSWORD`, `VT_KEY_ALIAS`, `VT_KEY_PASSWORD` đã đặt; **giữ kỹ file keystore** — mất là không cập nhật app được).
2. Play App Signing: nên bật (mặc định).
3. Tải `.aab` lên track (Internal/Closed testing trước) › Review › Rollout.

## H. Sau khi nộp
- Duyệt thường mất vài ngày; có thể bị hỏi thêm về Trợ năng — trả lời bằng mô tả ở mục D, đừng thêm tính năng bấm hộ app khác.
- Mỗi lần cập nhật: tăng `versionCode` trong `android/app/build.gradle.kts`.
