# Plan: Ẩn "Tuổi tài khoản" chi tiết trên UI theo Chính sách Quyền riêng tư (Privacy-by-Design)

> **Mục tiêu:** Tuân thủ [Chính sách Quyền riêng tư MoMo](https://www.momo.vn/chinh-sach-quyen-rieng-tu) & Nghị định 13/2023/NĐ-CP bằng cách **không hiển thị số ngày/tháng/năm tuổi tài khoản cụ thể của người nhận cho người dùng khác xem**, trong khi **giữ nguyên 100% logic chấm điểm ngầm** của MIRA Risk Engine.

---

## 1. Phạm vi thay đổi (Scope)

### 1.1. Giữ nguyên Engine tính điểm ngầm (`src/lib/risk-engine/receiver-centric.ts`)
- **Không thay đổi** công thức tính điểm `sA`, `sB`, `sC`, `floor`, ngưỡng `15 / 90 ngày`, hay `action_tier` (đảm bảo toàn bộ 300 kịch bản benchmark trong `tests/risk-engine/receiver-centric-300.test.ts` pass 100%).
- Chỉ sửa câu chữ trong `evidence_bullets_vi` khi `ZERO_DAY_OR_NEW_RECIPIENT` kích hoạt (~dòng 398-402):
  - Bỏ số ngày cụ thể `(${days} ngày)` / `lần đầu tiên hôm nay`.
  - Đổi thành thông điệp tổng hợp: `'Tài khoản thụ hưởng mới hoạt động gần đây, chưa có lịch sử giao dịch ổn định.'`

### 1.2. Ẩn / Trừu tượng hóa hiển thị trên UI (`src/lib/risk-engine/risk-explainer.ts`)
1. **Trong `buildReceiverGroup`:**
   - Khi `codes.has('ZERO_DAY_OR_NEW_RECIPIENT')` (~dòng 264-269):
     - Đổi `text` thành `'Tài khoản mới hoạt động gần đây, chưa có lịch sử ổn định'` (không nêu số ngày).
   - Khi `codes.has('ESTABLISHED_CORPORATE_FAST_PASS')` (~dòng 287-293):
     - Đổi `text` thành `'Pháp nhân hoạt động ổn định, chưa có báo cáo lừa đảo'`.
   - Khi `days > 90 && intel.active_scam_reports === 0` (~dòng 300-306):
     - Đổi `text` từ `` `Tài khoản hoạt động ${formatAccountAge(days)}, chưa có báo cáo lừa đảo` `` → `'Tài khoản có lịch sử hoạt động ổn định, chưa có báo cáo lừa đảo'`.
2. **Trong `buildDossier` (`facts`) (~dòng 452-456):**
   - **Tài khoản cá nhân an toàn / bình thường (`days > 15` và không có cờ rủi ro):**
     - **Không hiển thị** dòng `{ label: 'Tuổi tài khoản', ... }` trong `facts` (loại bỏ hoàn toàn khỏi bảng hồ sơ người nhận).
   - **Tài khoản mới / có rủi ro (`days <= 15`):**
     - Không hiển thị số ngày cụ thể (`Hôm nay`, `2 ngày`...). Nếu giữ dòng trạng thái trong `facts`, chỉ hiển thị nhãn trừu tượng: `{ label: 'Lịch sử hoạt động', value: 'Mới hoạt động gần đây', tone: 'bad' }` (hoặc ẩn hẳn nếu chỉ muốn giữ chip `'Tài khoản mới'` ở `badge` / `rowFlags.officialHolder`).
   - **Giữ nguyên** `badge` là `{ label: 'Tài khoản mới', tone: 'warn' }` khi `days <= 15` (tương thích test `risk-explainer.test.ts` dòng 78).
3. **Cập nhật `dataNote` (~dòng 505-510):**
   - Bổ sung lưu ý ngắn gọn: `'MIRA đánh giá rủi ro tự động và ẩn chi tiết định danh cá nhân theo Chính sách Quyền riêng tư.'`

### 1.3. Giữ nguyên F1 Debug Panel (QA nội bộ)
- Bảng F1 Debug (`src/components/wallet/MiraDebugPanel.tsx`) phục vụ kiểm thử nội bộ không cần bị ảnh hưởng.

---

## 2. Kiểm thử bắt buộc (Verification)

1. **Cập nhật / bổ sung test trong `tests/risk-engine/risk-explainer.test.ts`:**
   - Verify với tài khoản cá nhân bình thường/quen (`0903888889` hoặc `days > 90`): `explanation.receiver.facts` **không** chứa `label === 'Tuổi tài khoản'`, và `signals` không chứa số năm/tháng/ngày thô mà chứa `'ổn định'`.
   - Verify với tài khoản mới rủi ro (`889900112233`, `days = 1`): `rowFlags.officialHolder?.label` vẫn là `'Tài khoản mới'`, không lộ số ngày cụ thể trong `facts` / `signals` / `engineEvidence`.
2. **Chạy đủ lệnh kiểm tra:**
   - `npm run typecheck` (`tsc --noEmit`)
   - `npm run lint` (`eslint`)
   - `npm test` (`vitest run` — toàn bộ 12+ file test, gồm 300 benchmark)
3. **Lưu ý vận hành:** Sau khi Codex xong, giữ cổng Docker chuẩn là `3001` (`docker compose up -d --build --wait`), không chạy `next dev` ở cổng `3002`.
