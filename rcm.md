# Đề xuất điều chỉnh công thức chống gian lận chuyển khoản MIRA

Ngày: 29/11/2026. Trạng thái: **Dự thảo để member review, chưa được duyệt và chưa triển khai.**

## 1. Mục tiêu và bằng chứng hiện tại

Giữ kiến trúc 3 trụ cột và 4 mức hành động; sửa các điểm có thể bỏ lọt hoặc giữ tiền không cần thiết. Điểm 0–100 là **điểm quy tắc**, không phải phần trăm xác suất gian lận. Các trọng số dưới đây là giả thuyết kỹ thuật cần kiểm định, không bảo đảm phát hiện mọi hình thức lừa đảo.

Kiểm tra code hiện tại: **24/24 unit test pass**. Các ca bổ sung được chạy trực tiếp qua risk engine cho kết quả:

| Ca kiểm tra | Kết quả hiện tại | Vấn đề cần review |
| --- | --- | --- |
| Ví 5 triệu, chuyển hết 5 triệu cho người lạ, lịch sử max 1,5 triệu, trung bình 185 nghìn, không có cờ bối cảnh | Sender 45 + Context 0 + Receiver 15 = 60, NOTICE | Không có thời gian suy xét dù chuyển toàn bộ số dư |
| Ban đầu 10 triệu, đã chuyển 2 lệnh mỗi lệnh 1,5 triệu trong 30 phút; còn 7 triệu và chuyển thêm 2 triệu | Tổng 60 phút 5 triệu / số dư hiện tại 7 triệu = 71,4%; sàn 80, giữ tiền | Tử số chứa tiền đã trừ, mẫu số là số dư sau khi trừ; tỷ lệ không thể hiện phần số dư ban đầu đã chuyển |
| Chuyển 1 triệu tới chuỗi số nằm trong danh bạ tin cậy | Receiver −25, SAFE trong ca thử | Engine không nhận ngân hàng/kênh nên không phân biệt cùng chuỗi số ở hai tổ chức khác nhau |

Hai ca đầu là bằng chứng tái hiện, không phải đánh giá độ chính xác trên dữ liệu giao dịch thực. Ca thứ hai dùng baseline max 10 triệu, trung bình 2 triệu và 30 giao dịch lịch sử.

## 2. Dữ liệu đầu vào và định danh người nhận

### 2.1. Định danh thống nhất

```text
recipient_key = (channel, institution_id, normalized_account)
```

- `channel`: ví MoMo hoặc ngân hàng.
- `institution_id`: mã tổ chức ổn định; không dùng tên ngân hàng nhập tự do làm khóa.
- `normalized_account`: chuẩn hóa theo quy tắc của kênh, giữ số 0 đầu; không tự bỏ ký tự lạ để biến dữ liệu sai thành tài khoản hợp lệ.
- Dùng cùng khóa cho danh bạ tin cậy, whitelist Ops, blacklist/mule intel và lịch sử chuyển khoản.
- Danh bạ gần đây không tự trở thành danh bạ tin cậy. Whitelist Ops phải thuộc đúng người gửi và có nguồn phê duyệt.
- Dữ liệu cũ chỉ có chuỗi số: chưa đủ căn cứ hưởng giảm điểm khi không xác định được tổ chức/kênh. Cần migration có kiểm thử, không tự suy đoán ngân hàng.

### 2.2. Biến số

| Ký hiệu | Ý nghĩa |
| --- | --- |
| `A` | Số tiền lệnh hiện tại, số nguyên VND, `A > 0` |
| `B` | Số dư khả dụng ngay trước khi xác nhận lệnh hiện tại, không gồm tiền đang giữ |
| `U60` | Tổng tiền các lệnh chuyển tới người nhận chưa tin cậy trong 60 phút trước, chưa gồm lệnh hiện tại |
| `N30` | Số lệnh tương ứng trong 30 phút trước, chưa gồm lệnh hiện tại |
| `E` | `A + U60` nếu người nhận hiện tại chưa đủ điều kiện tin cậy; ngược lại là `A` |
| `V` | `N30 + 1` nếu người nhận hiện tại chưa đủ điều kiện tin cậy; ngược lại là `1` |
| `D` | Tỷ lệ vét ví của lệnh hiện tại: `A / B` |
| `M`, `AVG` | Max và trung bình lịch sử hiệu dụng theo quy tắc cold start bên dưới |

Chỉ chấm điểm sau khi xác thực `B > 0`, `A <= B`, dữ liệu tiền hữu hạn và hợp lệ. Dữ liệu không hợp lệ phải trả lỗi, không ép về 0 rồi trả SAFE.

Quy ước cửa sổ: tính lệnh thành công và tiền đã được đặt giữ còn hiệu lực; bỏ lệnh bị chặn, hủy, hoàn, trùng ID hoặc timestamp trong tương lai. Việc kết thúc giữ tiền phải cập nhật trạng thái để tránh tính nhầm lệnh đã hoàn. Bộ đếm phải dùng dữ liệu giao dịch đáng tin cậy và bao gồm các yêu cầu đồng thời đã được đặt chỗ.

Tin cậy chỉ có hiệu lực khi đúng khóa và intel xác nhận CLEAN còn hiệu lực. Thiếu intel là **UNKNOWN**, không khẳng định CLEAN. Đề xuất UNKNOWN hưởng cùng điểm người chưa tin cậy (+15), không bị chặn chỉ vì thiếu dữ liệu và không được giảm −25. Thời hạn hiệu lực intel cần team chốt theo nguồn dữ liệu.

### 2.3. Sửa tỷ lệ vét ví

**Đề xuất dùng `D = A / B`, không dùng `E / B`.** `E` dùng cho tổng tiền và nhịp chuyển; `D` mô tả riêng phần số dư khả dụng mà lệnh hiện tại lấy đi.

Ví dụ còn 7 triệu, chuyển thêm 2 triệu: `D = 2/7 = 28,6%`, không phải `5/7 = 71,4%`. Nếu cần tính phần số dư đầu cửa sổ đã bị rút, phải dựng lại sổ cái có cả nạp/rút/hoàn/giữ tiền; không dùng phép cộng mẫu số gần đúng.

## 3. Công thức đề xuất

Ký hiệu `clip(x, lo, hi)` là giới hạn x trong khoảng từ lo đến hi. Tất cả điều kiện dùng giá trị chưa làm tròn; chỉ làm tròn để hiển thị.

### 3.1. Cold start và miễn trừ tiền nhỏ

Giữ cold start hiện tại khi có dưới 5 giao dịch lịch sử:

```text
M   = max(max_historical_tx, 3.000.000)
AVG = max(avg_tx_amount, 300.000)
```

Với tài khoản đủ lịch sử: dùng max/trung bình lịch sử hợp lệ, dương. Baseline phải có trước giao dịch đang xét; không đưa chính lệnh này vào baseline rồi mới chấm điểm.

Đề xuất miễn các điểm bất thường Sender cho tiền nhỏ khi đồng thời:

```text
E < 200.000 AND V < 3
AND receiver_status thuộc {CLEAN, UNKNOWN}
AND không có từ khóa cưỡng ép
AND không có cảnh báo phishing còn hiệu lực
```

Miễn trừ này không xóa điểm Context/Receiver và không vô hiệu blacklist/mule. UNKNOWN được miễn Sender nhằm tránh cảnh báo quá mức cho giao dịch nhỏ khi thiếu intel, nhưng vẫn không được hưởng ưu đãi tin cậy.

### 3.2. Sender từ 0 đến 45 điểm

Để giảm phạm vi thay đổi, giữ cách dùng `E / M` và `E / AVG` cho bất thường tổng tiền như hiện tại; sửa riêng tỷ lệ vét ví sang `D`. Đây vẫn là heuristic: tổng 60 phút được so với baseline từng giao dịch, cần đo báo nhầm và chỉ đổi sang baseline cửa sổ khi có đủ dữ liệu.

| Thành phần | Điều kiện | Điểm |
| --- | --- | --- |
| Vượt max lịch sử | `E/M <= 1`; `1 < E/M <= 1,5`; `1,5 < E/M <= 3`; `E/M > 3` | 0; 10; 18; 25 |
| Bất thường mạnh | `E >= 10*AVG` hoặc (`A >= 500.000` và `D >= 0,70`) | 20 |
| Bất thường vừa, chỉ khi không thuộc mức mạnh | `E >= 5*AVG` hoặc (`A >= 500.000` và `D >= 0,45`) | 12 |
| Nhịp chuyển cao | Người nhận chưa đủ điều kiện tin cậy và `V >= 3` | 25 |

```text
S_sender = miễn_trừ ? 0 : min(45, điểm_vượt_max + điểm_bất_thường + điểm_nhịp)
```

### 3.3. Context từ 0 đến 35 điểm

Giữ trọng số hiện tại:

| Tín hiệu | Điểm |
| --- | --- |
| Đang gọi điện; nếu không, vừa kết thúc trong 5 phút | 25; 20, không cộng cả hai |
| Ngoài giờ hoạt động | 15 |
| Dán tài khoản hoặc cảnh báo phishing trong 30 phút | 10, không cộng trùng |
| Từ khóa cưỡng ép trong nội dung hiện có | 10 |

```text
S_context = min(35, tổng điểm tín hiệu)
```

Với người nhận tin cậy, giữ ngoại lệ bỏ qua cuộc gọi gia đình bình thường. Tính lại điểm cuộc gọi nếu có cưỡng ép, ngoài giờ, dán/phishing hoặc `A >= 500.000 và D >= 0,85`. Không dùng ghi âm/nội dung cuộc gọi; tuân thủ RULE-03.

Ngoài giờ phải suy ra từ thời gian, múi giờ và baseline; không phụ thuộc người dùng bật nút. Phân biệt rõ cờ mô phỏng với tín hiệu thực. Tín hiệu không thu thập được phải được ghi nhận là thiếu, tránh tuyên bố rằng không có rủi ro.

### 3.4. Receiver từ −25 đến 45 điểm

| Trạng thái | Điểm và chính sách |
| --- | --- |
| BLACKLISTED | Chặn ngay, tổng 100, không bị danh bạ ghi đè |
| SUSPECTED_MULE | 35 nếu đúng khóa từng được tin cậy; 45 nếu chưa tin cậy; luôn có sàn 80 |
| CLEAN, đủ điều kiện tin cậy | −25 nếu không có dấu hiệu chiếm đoạt/cưỡng ép |
| CLEAN hoặc UNKNOWN, chưa đủ điều kiện tin cậy | +15 |

Đề xuất đình chỉ giảm −25, đưa về 0, khi `cưỡng ép AND (cuộc gọi gần đây/đang gọi OR ngoài giờ OR dán/phishing OR E/M > 1)` hoặc `S_sender >= 35 AND S_context >= 25`. Xác định điều kiện tin cậy ban đầu trước khi tính Context để tránh vòng lặp giữa các trụ cột.

### 3.5. Sàn hành động và điểm cuối

Gọi `T` là người nhận đủ điều kiện tin cậy trước khi xét đình chỉ giảm điểm; `CALL` là đang gọi hoặc vừa kết thúc trong 5 phút. Tất cả sàn áp dụng đồng thời, lấy mức cao nhất.

| Điều kiện | Sàn | Thay đổi |
| --- | --- | --- |
| BLACKLISTED | 100, chặn | Giữ |
| SUSPECTED_MULE | 80 | Giữ |
| `NOT T AND CALL AND E >= 200.000` | 65 | Giữ |
| `NOT T AND A >= 500.000 AND D >= 0,85` | 65 | **Mới:** chuyển gần hết ví cho người lạ cần thời gian suy xét dù thiếu tín hiệu cuộc gọi |
| `NOT T AND cưỡng ép AND (CALL OR phishing_30m)` | 65 | **Mới:** tiền nhỏ không bỏ qua tổ hợp thao túng rõ ràng |
| `NOT T AND A >= 500.000 AND D >= 0,70 AND (CALL OR phishing_30m)` | 80 | **Mới:** vét ví kèm tín hiệu thao túng mạnh |
| `NOT T AND V >= 3 AND (E/M > 1 OR bất_thường_vừa OR bất_thường_mạnh OR (V >= 5 AND E >= 500.000))` | 65 | Giữ cấu trúc, dùng định nghĩa vét ví đã sửa |
| `NOT T AND V >= 3 AND ((A >= 500.000 AND D >= 0,70) OR (V >= 10 AND E >= 500.000))` | 80 | Giữ cấu trúc, dùng định nghĩa vét ví đã sửa |

```text
raw_score = clip(S_sender + S_context + S_receiver, 0, 100)
final_score = max(raw_score, tất_cả_sàn_kích_hoạt)
```

Giữ phân loại: 0–34 SAFE, 35–64 NOTICE, 65–79 WAKE_UP_PROMPT, 80–100 CRITICAL_ESCROW_HOLD; BLACKLISTED luôn là BLOCKED_BLACKLIST.

Sàn mới 65 cho vét ví không tự động giữ tiền. Đánh đổi cần duyệt: người dùng mua hàng hợp lệ bằng gần hết số dư cũng phải suy xét 30 giây. Mốc 85% là đề xuất ban đầu, chưa được hiệu chỉnh bằng dữ liệu thực.

## 4. Điều kiện thực thi để điểm số có tác dụng

1. Chấm lại ngay khi xác nhận, dùng số dư, intel và bộ đếm mới nhất; kiểm tra lại sau màn cảnh tỉnh. Không dùng bản đánh giá cũ để bỏ qua blacklist mới cập nhật.
2. Kiểm tra số dư, đặt giữ/trừ tiền và ghi giao dịch trong cùng thao tác nguyên tử phía server, có chống lặp yêu cầu. Tính điểm ở client chỉ phục vụ hiển thị mô phỏng.
3. 65–79: đợi đủ 30 giây, người dùng xác nhận chủ động và chấm lại trước khi cho chuyển. Người dùng thừa nhận bị thao túng thì chuyển sang luồng bảo vệ.
4. 80 trở lên: đặt giữ có mã giao dịch, thời điểm hết hạn, lý do và trạng thái. Chuyển vụ việc cho Guard; có hành động hủy/hoàn hoặc duyệt giải ngân, mỗi hành động chỉ ghi sổ một lần.
5. Hết 15 phút phải có quyết định trạng thái rõ ràng. **Đề xuất an toàn để team duyệt:** nếu chưa được xác minh, hủy lệnh và hoàn số dư khả dụng, không tự giải ngân cho người nhận nghi vấn; giữ lại hồ sơ review. Chính sách này chưa tồn tại trong code hiện tại.
6. LLM chỉ giải thích, nhận diện ngữ cảnh bổ trợ và sinh câu hỏi; không cộng trừ tiền, hạ hard gate hay tự quyết định giải ngân. Timeout/lỗi LLM không làm mất kết quả rule engine.

## 5. Bộ ca chấp nhận cần bổ sung

Các kết quả “đề xuất” dưới đây chưa phải test đã chạy với implementation mới.

| Ca | Kỳ vọng sau điều chỉnh |
| --- | --- |
| Chuyển 5 triệu/5 triệu cho người lạ, không có cờ bối cảnh, baseline như §1 | Ít nhất 65, WAKE_UP_PROMPT; không tự giữ chỉ vì vét ví |
| Chuyển ít nhất 500 nghìn, lấy 70% số dư cho người lạ, kèm CALL | Ít nhất 80, CRITICAL_ESCROW_HOLD |
| Ca 3 lệnh tổng 5 triệu, còn 7 triệu trước lệnh cuối 2 triệu, baseline như §1 | `D=28,6%`, Sender 25, Receiver 15, tổng 40 NOTICE; không kích sàn vét ví |
| 20 lệnh tổng 5 triệu tới người chưa tin cậy trong 30 phút | Ít nhất 80 theo sàn nhịp chuyển; sửa mẫu số không làm mất chống chia nhỏ |
| Chuyển 150 nghìn cho người lạ, có từ khóa cưỡng ép và CALL | Không miễn Sender; sàn ít nhất 65 dù tổng tiền dưới 200 nghìn |
| Chuyển 100 nghìn thông thường, người mới UNKNOWN, không có cờ | Miễn Sender, Receiver 15, SAFE; không gắn nhãn CLEAN |
| Cùng chuỗi số, khác ngân hàng hoặc kênh | Không hưởng giảm điểm của người quen ở tổ chức khác |
| Người quen đúng khóa nhưng mới bị blacklist/mule | Chặn 100 hoặc giữ ít nhất 80; không giảm −25 |
| Chuyển cho gia đình đúng khóa, ban ngày, cuộc gọi thông thường | Giữ hành vi không cảnh báo quá mức theo test hiện có |
| A âm, 0, NaN, vô cực, vượt số dư; baseline không hợp lệ | Lỗi validation, không tạo giao dịch và không trả SAFE giả |
| Ngưỡng 199.999/200.000, 499.999/500.000; D ngay dưới/đúng 45%, 70%, 85%; V 2/3, 4/5, 9/10 | Phân nhánh đúng các dấu `<`, `>=`; không làm tròn trước so sánh |
| Lệnh đồng thời hoặc gửi lại cùng yêu cầu | Không trừ tiền hai lần, không vượt số dư, bộ đếm không bỏ sót |
| Intel đổi sang blacklist trong 30 giây cảnh tỉnh | Chặn khi xác nhận cuối, không chuyển theo kết quả cũ |
| Hold được duyệt/hủy/hết hạn; xử lý lại cùng sự kiện | Giải ngân hoặc hoàn đúng một lần, số dư giữ không âm |

## 6. Phạm vi sửa nếu được duyệt

| Khu vực | Nội dung cần đồng bộ |
| --- | --- |
| `src/lib/risk-engine/three-pillars.ts`, `constants.ts` | D mới, miễn trừ, trust/UNKNOWN, các sàn và cờ giải thích |
| `src/lib/risk-engine/wallet-adapter.ts` | Khóa người nhận, tổng/counter cửa sổ, baseline và validation |
| `src/types/mira.ts`, `src/types/wallet.ts` | Định danh tổ chức/kênh, trạng thái UNKNOWN, vòng đời hold |
| `src/lib/db/seed-data.ts`, `src/data/mock-wallet.ts`, `src/lib/wallet-storage.ts` | Fixtures đúng khóa; đọc/migrate dữ liệu cũ, không tự cấp trust |
| `src/components/wallet/WalletFlowModal.tsx` và nơi cập nhật ví/lịch sử | Truyền đúng khóa, chấm lại, hiển thị lý do và trạng thái giữ/hoàn |
| `tests/risk-engine/*` và kiểm thử luồng giao dịch | Thêm ca ở §5, giữ regression hiện tại, bổ sung kiểm thử tích hợp cho hold và xác nhận |
| SRS, capability spec, use cases, traceability | Ghi thay đổi RULE-04..07, RULE-09, RULE-12 và AC liên quan sau khi BA duyệt; không coi dự thảo này là baseline mới |

Việc đưa quyết định giao dịch lên server và hoàn thiện Guard/hold là phần tích hợp riêng, không thể đạt bằng thay vài hằng số. Phạm vi tối thiểu của một bản demo sửa công thức là tính điểm + truyền khóa + fixture/migration + kiểm thử; phải ghi rõ các giới hạn tích hợp còn lại.

## 7. Các quyết định member cần chốt

- Có chấp nhận thêm 30 giây cho người lạ nhận ít nhất 500 nghìn và ít nhất 85% số dư không?
- Có chấp nhận sàn 80 khi vét ít nhất 70% kèm cuộc gọi/phishing, dù người nhận chưa có intel xấu không?
- UNKNOWN không được giảm điểm nhưng vẫn được miễn Sender cho giao dịch nhỏ thông thường: có phù hợp mức chấp nhận báo nhầm không?
- Chốt nguồn/thời hạn intel, quyền cấp trust và chính sách hold hết hạn trước khi tích hợp thực tế.
- Đặc tả hiện có dùng cả `max(amount, rolling_60m_to_untrusted)` và `amount + prior_60m_untrusted_sum`: cần thống nhất rolling đã gồm lệnh hiện tại hay chưa. Đề xuất dùng rõ `E=A+U60`, `U60` luôn chưa gồm lệnh hiện tại.

Trước khi khẳng định hiệu quả, cần dữ liệu có nhãn để đo precision/recall, tỷ lệ giao dịch hợp lệ bị cảnh tỉnh/giữ và tổn thất bỏ lọt theo từng nhóm người dùng. Chưa có dữ liệu này nên chưa đề xuất chỉ tiêu phần trăm hay tuyên bố “không khóa oan”.

## 8. Nguồn đối chiếu

- [Engine hiện tại](src/lib/risk-engine/three-pillars.ts), [hằng số](src/lib/risk-engine/constants.ts), [adapter](src/lib/risk-engine/wallet-adapter.ts).
- [Luồng chuyển tiền và hold](src/components/wallet/WalletFlowModal.tsx), [lưu trạng thái ví](src/lib/wallet-storage.ts).
- [Đặc tả hiện tại, mục 5](docs/02-CAPABILITY-MAP-AND-SPEC.md), [SRS](docs/requirements/MoMo_MIRA_Requirements_v1.0.md), [use cases](docs/specs/README.md).

Tài liệu được đề xuất từ code, đặc tả và kết quả kiểm tra trong workspace; chưa có nghiên cứu bên ngoài, hiệu chỉnh bằng dữ liệu thật hoặc kiểm thử hệ thống tiền thật.
