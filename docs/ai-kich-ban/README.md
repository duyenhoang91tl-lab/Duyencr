# Kịch bản mẫu cho AI học văn phong (2026-12-10)

AI đọc kịch bản từ sheet **`FAQ`** trong file CareData (cột: STT | Tên SP | Trạng thái | CÂU HỎI (tình huống khách) | CÂU TRẢ LỜI (kịch bản mẫu)). Mẫu import: `mau-import-FAQ.csv` (đã có kịch bản "vàng bị phai màu" của Duyên).

## Cách hoạt động (gas_v13.js `_faqRank_`, `_faqBlock_`)
- Mỗi lần gọi AI: so tin khách với CỘT CÂU HỎI của từng kịch bản (khớp NGUYÊN TỪ, từ hiếm tính điểm cao hơn từ phổ biến như "vàng", cặp từ liền nhau được cộng thêm), lấy tối đa 3 kịch bản sát nhất, mỗi kịch bản đưa tối đa 1.400 ký tự vào prompt.
- Khi có kịch bản khớp mạnh: AI được yêu cầu bám đúng giọng/xưng hô và cấu trúc tư vấn đầy đủ (trấn an → giải thích → giải pháp/chính sách → khẳng định uy tín), 2–4 đoạn, ~220 từ. Không khớp mạnh: giữ hành vi cũ (1 câu ≤150 từ).
- **Cột CÂU HỎI nên viết là TÌNH HUỐNG khách** (vd "Khách bảo vàng bị phai màu, xỉn, đổi màu") và lặp các cách nói khác của khách — đây là cột quyết định kịch bản có được chọn hay không.
- Chỉnh văn phong chung (không cần sửa code): Settings, khoá `aiStyleGuide` (để trống = dùng mặc định).
- Test: `node tools/test-faq-rank.js` (có thử 3.000 kịch bản < 2 giây).
