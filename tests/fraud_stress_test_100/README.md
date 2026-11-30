# Vietnam Payment Fraud & Mule Account Blind Stress-Test Dataset (2025–2026)

Bộ dữ liệu gồm **100 tình huống giao dịch thực tế** tại Việt Nam (Ví điện tử nội bộ `MOMO_ON_US` & Liên ngân hàng `NAPAS_OFF_US`), được thiết kế để kiểm thử độc lập (Blind Stress-Test) hệ thống Chống lừa đảo chuyển tiền & Phát hiện tài khoản trung gian (Mule Account).

## Cấu trúc thư mục
```text
fraud_stress_test_100/
├── legitimate/
│   ├── legitimate_50.json    # Mảng JSON gồm toàn bộ 50 ca LEGITIMATE
│   ├── TC-001.json ...       # 50 file JSON riêng lẻ cho từng ca LEGITIMATE
├── scam/
│   ├── scam_50.json          # Mảng JSON gồm toàn bộ 50 ca SCAM
│   ├── TC-002.json ...       # 50 file JSON riêng lẻ cho từng ca SCAM
├── all_100_cases.json        # Mảng JSON gộp đầy đủ 100 ca (TC-001 -> TC-100)
└── README.md
```

## Phân bổ nhãn & tình huống
- **50 ca `LEGITIMATE` (Hard Negatives):**
  - Mua hàng giá trị lớn đêm khuya (00h–03h sáng), vét 90–100% số dư ví.
  - Thủ quỹ lớp / đồng nghiệp gom tiền ăn trưa, đám cưới, từ thiện.
  - Shop Livestream / tiểu thương chợ đầu mối nhận dồn dập 8–15 khách/giờ.
  - Tự chuyển tiền lớn từ Ví về tài khoản ngân hàng chính chủ.
  - Thanh toán hóa đơn/học phí/bảo hiểm vào tài khoản pháp nhân (`CORPORATE_MERCHANT`) và giao dịch nhỏ lẻ (35k–120k) cho quán ăn/tài xế mới mở tài khoản.
- **50 ca `SCAM` (Hard Positives):**
  - Giả danh Công an, Viện Kiểm Sát, Tòa án, Cục Thuế, BHXH, Điện lực EVN, Hải quan ép chuyển vào tài khoản cá nhân (cả Zero-day lẫn đã có báo cáo).
  - Tuyển CTV làm nhiệm vụ hoàn tiền (Shopee/TikTok/Lazada/khách sạn), nạp sàn đầu tư/tiền ảo qua Mule Account.
  - Lừa cọc vé concert, du lịch, hàng thanh lý giá rẻ (STK mới, `SIMO_WATCHLIST`).
  - Hack Facebook/Zalo người thân hoặc dùng STK ngân hàng khác trùng số điện thoại người quen.
  - Đính kèm URL giả mạo (`attached_url`) & tài khoản thuộc `SIMO_BLACKLIST`.
