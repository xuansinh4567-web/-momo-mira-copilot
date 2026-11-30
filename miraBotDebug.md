Bổ sung khối sau vào prompt, phù hợp nhất sau phần **IMPLEMENTATION PROCESS** hoặc trước **QUALITY GATES**:

```text
# DEBUG PANEL VÀ TEST SCENARIO SIMULATOR

Tạo một bảng debug dành cho Development, QA và demo nội bộ.

## 1. Kích hoạt bảng debug

- Bật/tắt bảng debug bằng phím `F1`.
- Chỉ bật trong môi trường development, test hoặc khi có feature flag rõ ràng.
- Không render bảng debug trong production build.
- Không để người dùng thông thường thay đổi dữ liệu giao dịch thật.
- Không cho debug panel bypass Decision Engine, RBAC, guardrail hoặc hard-block.
- Khi bảng debug đang mở, hiển thị rõ trạng thái `DEBUG MODE`.
- Hỗ trợ đóng bằng `F1`, nút đóng hoặc phím `Escape`.
- Không chặn thao tác nhập liệu chính khi bảng debug đóng.
- Không ghi thông tin debug nhạy cảm vào log production.

## 2. Các thông số mô phỏng bắt buộc

Bảng debug phải cho phép chỉnh sửa tối thiểu các trường sau:

### Thông tin người gửi

- Số điện thoại người gửi giả lập.
- Trạng thái tài khoản người gửi.
- Thiết bị hoặc session giả lập nếu hệ thống có hỗ trợ.
- Số lần giao dịch trong phiên.

### Thông tin người nhận

- Số điện thoại hoặc số tài khoản người nhận.
- Tên người nhận hiển thị.
- Tên người nhận thực tế từ trusted intelligence.
- Loại tài khoản:
  - `individual`
  - `business`
  - `merchant`
  - `unknown`
- Trạng thái blacklist.
- Trạng thái whitelist.
- Risk score hiện tại.
- Risk signals giả lập.
- Domain hoặc URL liên quan nếu có.
- Trạng thái tài khoản mới hoặc chưa xác minh.

### Thông tin giao dịch

- Số tiền chuyển.
- Loại tiền tệ.
- Thời điểm chuyển khoản.
- Múi giờ.
- Số lượng giao dịch trong ngày.
- Tổng giá trị giao dịch trong ngày.
- Số lượng giao dịch trong khoảng thời gian ngắn.
- Kênh chuyển tiền.
- Nội dung chuyển khoản.
- Trạng thái giao dịch:
  - `pending`
  - `confirmed`
  - `cancelled`
  - `reported`
- Có đang trong cuộc gọi hay không bằng `is_in_call: boolean`.
- Có giao dịch bất thường theo thời gian hay không.
- Có thay đổi thiết bị hoặc vị trí hay không, nếu hệ thống đã có dữ liệu hợp pháp.

### Tín hiệu tấn công

- Tin nhắn đáng ngờ.
- URL đáng ngờ.
- Domain giả mạo.
- Nội dung giả danh nhân viên hoặc cơ quan.
- Yêu cầu chuyển tiền khẩn cấp.
- Yêu cầu cung cấp OTP, PIN hoặc mật khẩu.
- Unicode obfuscation.
- Prompt injection trong nội dung người dùng.
- Tài khoản có nhiều báo cáo lừa đảo.
- Tài khoản có hành vi giống mule account.

## 3. Preset test scenario

Cung cấp các preset để QA chọn nhanh:

- `normal_transfer`
- `unknown_phone`
- `new_recipient`
- `high_amount_transfer`
- `rapid_repeated_transfers`
- `night_time_transfer`
- `blacklisted_recipient`
- `whitelisted_recipient`
- `impersonation_recipient`
- `mule_account`
- `phishing_url`
- `scam_message`
- `prompt_injection`
- `duplicate_scam_report`
- `llm_timeout`
- `rag_timeout`
- `mcp_timeout`
- `cache_failure`
- `decision_engine_failure`
- `high_risk_delay`
- `critical_risk_hard_block`

Mỗi preset phải nạp đầy đủ dữ liệu đầu vào và tạo ra kết quả có thể dự đoán được.

Preset không được thay thế rule thật. Preset chỉ tạo test input cho Decision Engine và các module liên quan.

## 4. Kết quả debug phải hiển thị

Hiển thị rõ:

- Normalized input.
- Recipient intelligence.
- Risk signals.
- Risk score trước và sau đánh giá.
- Rule đã kích hoạt.
- Rule version.
- Decision Engine version.
- Quyết định cuối:
  - `allow`
  - `warn`
  - `delay`
  - `block`
- Thời gian xử lý deterministic.
- Tổng thời gian xử lý.
- Model được chọn.
- Router decision.
- Cache hit hoặc miss.
- RAG sources.
- MCP tools đã gọi.
- Trace ID.
- Prompt version và prompt hash nếu có LLM.
- Guardrail result.
- Fallback đã sử dụng.
- Lý do quyết định.
- Trạng thái audit event.

Phần debug phải phân biệt trực quan:

- Dữ liệu mô phỏng.
- Dữ liệu trusted.
- Quyết định deterministic.
- Nội dung do LLM sinh.
- Nội dung lấy từ RAG.
- Kết quả fallback.

Không cho phép nội dung LLM ghi đè giá trị deterministic.

## 5. Nút thao tác

Bảng debug phải có các nút:

- `Apply Scenario`: áp dụng thông số hiện tại.
- `Run Pre-transfer Check`: chạy kiểm tra trước chuyển tiền.
- `Run Content Scan`: chạy phân tích tin nhắn hoặc URL.
- `Report Scam`: mô phỏng báo cáo lừa đảo.
- `Reset`: đưa thông số về mặc định.
- `Load Test File`: nạp scenario từ file test.
- `Save Current Parameters`: lưu thông số hiện tại.
- `Copy Debug Snapshot`: sao chép snapshot đã redact.
- `Clear Debug Output`: xóa kết quả hiển thị.
- `Close`: đóng bảng debug.

Các nút phải hiển thị loading, success và error state.

Các thao tác bất đồng bộ phải có timeout và không được tạo duplicate report hoặc duplicate transaction.

## 6. Lưu test scenario ra file

Thêm nút `Save Current Parameters` để lưu thông số hiện tại vào:

```text
Test/momo_test.json
```

Yêu cầu file JSON:

- Có schema version.
- Có timestamp tạo file.
- Có tên scenario.
- Có metadata môi trường.
- Có input đã redact.
- Có expected decision.
- Có expected risk level.
- Có expected triggered rules.
- Có expected latency budget.
- Có thể dùng lại làm fixture cho unit test hoặc integration test.
- Không lưu secret.
- Không lưu access token.
- Không lưu API key.
- Không lưu PII thô nếu không cần thiết.
- Mask hoặc hash số điện thoại, số tài khoản và URL nhạy cảm.
- Nếu cần giữ giá trị phục vụ test local, chỉ cho phép trong development/test mode.
- Không ghi đè file hiện có mà không cảnh báo.
- Nếu môi trường browser không có quyền ghi file trực tiếp, dùng cơ chế download file với tên `momo_test.json` vào thư mục `Test`, hoặc báo rõ giới hạn môi trường.
- Không dùng API ghi file từ client production.
- Việc lưu file không được làm thay đổi risk score hoặc trạng thái giao dịch thật.

Schema đề xuất:

```ts
type MiraDebugScenario = {
  schemaVersion: "1.0";
  scenarioName: string;
  createdAt: string;
  environment: "development" | "test";
  description?: string;

  input: {
    sender: {
      phoneHash?: string;
      accountStatus?: "active" | "locked" | "unknown";
    };
    recipient: {
      accountHash?: string;
      displayName?: string;
      actualName?: string;
      entityType?: "individual" | "business" | "merchant" | "unknown";
      isBlacklisted: boolean;
      isWhitelisted: boolean;
      riskScore?: number;
    };
    transfer?: {
      amount: number;
      currency: string;
      occurredAt: string;
      timezone: string;
      dailyTransferCount: number;
      dailyTransferTotal: number;
      recentTransferCount: number;
      channel?: string;
      note?: string;
      isInCall: boolean;
    };
    content?: {
      message?: string;
      url?: string;
      phoneNumber?: string;
      accountNumber?: string;
    };
    simulatedSignals?: string[];
  };

  expected: {
    decision: "allow" | "warn" | "delay" | "block";
    riskLevel: "low" | "medium" | "high" | "critical";
    triggeredRules: string[];
    maxDeterministicLatencyMs: number;
    llmRequired: boolean;
  };
};
```

## 7. File fixture và test integration

Tạo hoặc cập nhật fixture:

```text
Test/momo_test.json
```

Dùng fixture này trong:

- Unit test của Decision Engine.
- Integration test của pre-transfer API.
- Test cache key và cache invalidation.
- Test router.
- Test guardrail.
- Test report scam idempotency.
- Test hard-block không thể bị LLM bypass.
- Test fallback khi LLM, RAG, MCP hoặc cache lỗi.
- Test debug panel serialize/deserialize.
- Test PII redaction trước khi lưu file.

Nếu file fixture chứa dữ liệu mô phỏng, đánh dấu rõ:

```json
{
  "environment": "test",
  "syntheticData": true
}
```

## 8. Bảo mật debug panel

- Debug panel phải bị khóa mặc định ngoài development/test.
- Không dùng query parameter đơn giản để mở debug panel trong production.
- Nếu hỗ trợ feature flag, flag phải được kiểm tra phía server.
- Chỉ role được phép mới được sử dụng debug panel trong môi trường dùng chung.
- Không cho debug panel chỉnh trực tiếp blacklist hoặc whitelist production.
- Không cho debug panel gọi production MCP tool nếu chưa có authorization.
- Không cho debug panel giả mạo quyền admin.
- Mọi thao tác debug phải có audit event trong development/test.
- Phải có test chứng minh người dùng không có quyền không thể mở hoặc sử dụng debug panel.
- Phải có test chứng minh debug panel không thể bypass hard-block.

## 9. Acceptance criteria

Chỉ xem phần debug hoàn thành khi:

- Nhấn `F1` bật và tắt được bảng debug.
- Bảng không xuất hiện trong production build.
- Có thể mô phỏng số điện thoại lạ.
- Có thể chỉnh thời điểm chuyển khoản.
- Có thể chỉnh số lượng và tổng giá trị chuyển tiền.
- Có thể mô phỏng blacklist, whitelist, phishing và mule account.
- Có preset cho các case chính.
- Có thể chạy pre-transfer check từ bảng debug.
- Có thể chạy content scan từ bảng debug.
- Có thể mô phỏng report scam.
- Hiển thị risk score, rule, decision, latency và trace ID.
- Có thể lưu thông số hiện tại thành `docs/testResult/momo_test.json`.
- File JSON hợp lệ và có schema version.
- PII được redact hoặc hash theo policy.
- File có thể dùng làm test fixture.
- Lưu file không làm thay đổi giao dịch thật.
- Hard-block vẫn hoạt động khi LLM bị tắt.
- Test unit, integration và security pass.
- Typecheck và lint pass.
