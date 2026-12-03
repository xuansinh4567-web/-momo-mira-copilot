'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Bug,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileUp,
  Loader2,
  Play,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  createDefaultDebugForm,
  MIRA_DEBUG_PRESET_LIST,
  MIRA_DEBUG_PRESETS,
} from '@/lib/mira/debug-presets';
import {
  DebugEntityType,
  DebugSenderAccountStatus,
  DebugTransferStatus,
  MiraDebugActionType,
  MiraDebugAttackSignals,
  MiraDebugFailureSimulation,
  MiraDebugFormState,
  MiraDebugPreset,
  MiraDebugPresetId,
  MiraDebugResult,
} from '@/types/mira-debug';
import { cn } from '@/lib/utils';

type ButtonOpStatus = 'idle' | 'loading' | 'success' | 'error';
type LeftTab = 'scenarios' | 'parties' | 'transfer';

const IS_PRODUCTION_BUILD =
  process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_MIRA_DEBUG !== 'true';

const CATEGORY_VI: Record<MiraDebugPreset['category'], string> = {
  transfer: 'Giao dịch',
  recipient: 'Người nhận',
  attack: 'Tấn công',
  failure: 'Lỗi hệ thống',
  risk_tier: 'Mức rủi ro',
};

const PRESET_LABEL_VI: Record<MiraDebugPresetId, string> = {
  normal_transfer: '1. Chuyển tiền bình thường (Cho phép)',
  unknown_phone: '2. Số điện thoại lạ chưa xác minh',
  new_recipient: '3. Tài khoản nhận mới tạo',
  high_amount_transfer: '4. Chuyển khoản số tiền lớn',
  rapid_repeated_transfers: '5. Chuyển liên tiếp nhiều lần',
  night_time_transfer: '6. Chuyển khoản ban đêm (02:15)',
  blacklisted_recipient: '7. Người nhận trong danh sách đen',
  whitelisted_recipient: '8. Người nhận tin cậy (Whitelist)',
  impersonation_recipient: '9. Giả danh cơ quan / nhân viên',
  mule_account: '10. Tài khoản trung gian rửa tiền (Mule)',
  phishing_url: '11. Đường dẫn giả mạo (Phishing URL)',
  scam_message: '12. Tin nhắn lừa đảo / hối thúc',
  prompt_injection: '13. Tấn công Prompt Injection',
  duplicate_scam_report: '14. Báo cáo lừa đảo trùng lặp',
  llm_timeout: '15. Lỗi quá thời gian AI (LLM Timeout)',
  rag_timeout: '16. Lỗi tra cứu tri thức (RAG Timeout)',
  mcp_timeout: '17. Lỗi công cụ ngoài (MCP Timeout)',
  cache_failure: '18. Lỗi bộ nhớ đệm (Cache Failure)',
  decision_engine_failure: '19. Lỗi bộ máy quyết định (Fail-Closed)',
  high_risk_delay: '20. Rủi ro cao — Tạm hoãn 15 giây',
  critical_risk_hard_block: '21. Rủi ro nghiêm trọng — Chặn cứng',
};

const ATTACK_SIGNAL_LABELS: Array<{ key: keyof MiraDebugAttackSignals; label: string }> = [
  { key: 'suspiciousMessage', label: 'Tin nhắn đáng ngờ' },
  { key: 'suspiciousUrl', label: 'Đường dẫn đáng ngờ' },
  { key: 'spoofedDomain', label: 'Tên miền giả mạo' },
  { key: 'impersonationContent', label: 'Giả danh NV / Cơ quan' },
  { key: 'urgentTransferRequest', label: 'Hối thúc chuyển gấp' },
  { key: 'otpPinPasswordRequest', label: 'Đòi OTP / PIN / Mật khẩu' },
  { key: 'unicodeObfuscation', label: 'Ký tự làm mờ (Unicode)' },
  { key: 'promptInjection', label: 'Chèn lệnh (Prompt Injection)' },
  { key: 'manyScamReports', label: 'Nhiều báo cáo lừa đảo' },
  { key: 'muleAccountBehavior', label: 'Hành vi tài khoản trung gian' },
];

const FAILURE_LABELS: Array<{ key: keyof MiraDebugFailureSimulation; label: string }> = [
  { key: 'simulateDecisionEngineFailure', label: 'Lỗi bộ máy quyết định (Chặn an toàn)' },
  { key: 'simulateLlmTimeout', label: 'AI phản hồi chậm (LLM Timeout)' },
  { key: 'simulateRagTimeout', label: 'Kho tri thức chậm (RAG Timeout)' },
  { key: 'simulateMcpTimeout', label: 'Công cụ ngoài chậm (MCP Timeout)' },
  { key: 'simulateCacheFailure', label: 'Lỗi bộ nhớ đệm (Cache)' },
];

const DECISION_LABEL_VI: Record<string, { title: string; cls: string }> = {
  block: {
    title: 'CHẶN CỨNG (HARD-BLOCK)',
    cls: 'border-rose-500/70 bg-rose-950/60 text-rose-100',
  },
  delay: {
    title: 'TẠM HOÃN 15 GIÂY XÁC MINH',
    cls: 'border-amber-500/70 bg-amber-950/50 text-amber-100',
  },
  warn: {
    title: 'CẢNH BÁO NGƯỜI DÙNG',
    cls: 'border-yellow-500/60 bg-yellow-950/40 text-yellow-100',
  },
  allow: {
    title: 'CHO PHÉP GIAO DỊCH',
    cls: 'border-emerald-500/60 bg-emerald-950/45 text-emerald-100',
  },
};

export interface MiraDebugPanelProps {
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  form?: MiraDebugFormState;
  onFormChange?: (next: MiraDebugFormState) => void;
  externalResult?: MiraDebugResult | null;
  onFillToPhone?: (form: MiraDebugFormState) => void;
}

export function MiraDebugPanel({
  isOpen: controlledOpen,
  onOpenChange,
  form: controlledForm,
  onFormChange,
  externalResult,
  onFillToPhone,
}: MiraDebugPanelProps = {}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [internalForm, setInternalForm] = useState<MiraDebugFormState>(() => createDefaultDebugForm());
  const isOpen = controlledOpen ?? internalOpen;

  const setIsOpen = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved = typeof next === 'function' ? next(isOpen) : next;
      if (onOpenChange) onOpenChange(resolved);
      else setInternalOpen(resolved);
    },
    [isOpen, onOpenChange]
  );

  const form = controlledForm ?? internalForm;
  const setForm = useCallback(
    (next: MiraDebugFormState) => {
      if (onFormChange) onFormChange(next);
      else setInternalForm(next);
    },
    [onFormChange]
  );

  const [leftTab, setLeftTab] = useState<LeftTab>('scenarios');
  const [showRawJson, setShowRawJson] = useState(false);
  const [localResult, setLocalResult] = useState<MiraDebugResult | null>(null);
  const result =
    externalResult && (!localResult || externalResult.executedAt > localResult.executedAt)
      ? externalResult
      : localResult;

  const [statusMsg, setStatusMsg] = useState<{ type: ButtonOpStatus; text: string }>({
    type: 'idle',
    text: '',
  });
  const [activeOp, setActiveOp] = useState<string | null>(null);
  const [overwritePrompt, setOverwritePrompt] = useState(false);
  const inFlightRef = useRef(false);

  // Phím F1 bật/tắt; Escape chỉ đóng khi panel đang mở. Không chặn nhập liệu khi đóng.
  useEffect(() => {
    if (IS_PRODUCTION_BUILD) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F1') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      } else if (e.key === 'Escape' && isOpen) {
        e.preventDefault();
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, setIsOpen]);

  const executeDebugAction = useCallback(
    async (action: MiraDebugActionType, customIdempotencyKey?: string) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setActiveOp(action);
      setStatusMsg({ type: 'loading', text: 'Đang chạy kiểm tra giả lập...' });

      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 8000);

      try {
        const res = await fetch('/api/mira/debug', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-mira-role': 'risk_analyst',
          },
          signal: controller.signal,
          body: JSON.stringify({
            action,
            actorRole: 'risk_analyst',
            userScopedActorId: 'debug_qa_sandbox',
            idempotencyKey: customIdempotencyKey,
            form,
          }),
        });

        const data = (await res.json()) as MiraDebugResult & { error?: string };
        if (!res.ok || !data.ok) {
          throw new Error(data.error || `HTTP ${res.status}`);
        }
        setLocalResult(data);
        setStatusMsg({
          type: 'success',
          text: `Hoàn tất · ${DECISION_LABEL_VI[data.finalDecision]?.title ?? data.finalDecision} (${data.deterministicLatencyMs}ms)`,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Lỗi không xác định';
        setStatusMsg({ type: 'error', text: `Lỗi thực thi: ${msg}` });
      } finally {
        window.clearTimeout(timeout);
        inFlightRef.current = false;
        setActiveOp(null);
      }
    },
    [form]
  );

  const handleSelectPreset = (presetId: MiraDebugPresetId) => {
    const preset = MIRA_DEBUG_PRESETS[presetId];
    if (!preset) return;
    setForm(structuredClone(preset.form));
    setStatusMsg({ type: 'success', text: `Đã nạp kịch bản: ${PRESET_LABEL_VI[presetId]}` });
  };

  const handleReset = () => {
    setForm(createDefaultDebugForm());
    setLocalResult(null);
    setOverwritePrompt(false);
    setStatusMsg({ type: 'success', text: 'Đã đặt lại toàn bộ thông số về mặc định.' });
  };

  const handleLoadTestFile = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setActiveOp('load_file');
    setStatusMsg({ type: 'loading', text: 'Đang đọc file docs/testResult/momo_test.json...' });

    try {
      const res = await fetch('/api/mira/debug/scenarios', {
        headers: { 'x-mira-role': 'risk_analyst' },
      });
      const data = (await res.json()) as {
        ok: boolean;
        form?: MiraDebugFormState;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.form) {
        throw new Error(data.error || 'Không đọc được file mẫu.');
      }
      setForm(data.form);
      setStatusMsg({ type: 'success', text: 'Đã nạp kịch bản từ docs/testResult/momo_test.json.' });
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Lỗi nạp file test.',
      });
    } finally {
      inFlightRef.current = false;
      setActiveOp(null);
    }
  };

  const handleSaveParameters = async (confirmOverwrite = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setActiveOp('save_file');
    setStatusMsg({ type: 'loading', text: 'Đang lưu vào docs/testResult/momo_test.json...' });

    try {
      const res = await fetch('/api/mira/debug/scenarios', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-mira-role': 'risk_analyst',
        },
        body: JSON.stringify({
          form,
          lastResult: result,
          confirmOverwrite,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        requiresOverwriteConfirmation?: boolean;
        message?: string;
        error?: string;
      };

      if (res.status === 409 && data.requiresOverwriteConfirmation) {
        setOverwritePrompt(true);
        setStatusMsg({
          type: 'error',
          text: 'File docs/testResult/momo_test.json đã tồn tại. Vui lòng xác nhận ghi đè.',
        });
        return;
      }

      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'Không thể lưu file trên máy chủ.');
      }

      setOverwritePrompt(false);
      setStatusMsg({
        type: 'success',
        text: 'Đã lưu kịch bản vào docs/testResult/momo_test.json (đã ẩn dữ liệu nhạy cảm).',
      });
    } catch {
      const blob = new Blob([JSON.stringify({ schemaVersion: '1.0', form }, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'momo_test.json';
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg({
        type: 'success',
        text: 'Không ghi trực tiếp được trên trình duyệt: đã tải xuống file momo_test.json.',
      });
    } finally {
      inFlightRef.current = false;
      setActiveOp(null);
    }
  };

  const handleCopySnapshot = async () => {
    const snapshot = {
      mode: 'DEBUG_MODE',
      scenarioName: form.scenarioName,
      normalizedInput: result?.normalizedInput ?? null,
      decision: result?.finalDecision ?? null,
      riskScoreAfter: result?.riskScoreAfter ?? null,
      triggeredRules: result?.triggeredRules ?? [],
      traceId: result?.traceId ?? null,
    };
    try {
      await navigator.clipboard.writeText(JSON.stringify(snapshot, null, 2));
      setStatusMsg({ type: 'success', text: 'Đã sao chép ảnh chụp kết quả (đã ẩn PII).' });
    } catch {
      setStatusMsg({ type: 'error', text: 'Trình duyệt không cấp quyền sao chép.' });
    }
  };

  if (IS_PRODUCTION_BUILD || !isOpen) {
    return null;
  }

  const activeAttackCount = Object.values(form.attackSignals).filter(Boolean).length;
  const activeFailureCount = Object.values(form.failures).filter(Boolean).length;

  return (
    <div
      role="dialog"
      aria-label="Bảng giả lập kiểm thử MIRA"
      className="pointer-events-none fixed inset-0 z-[9999] flex flex-col justify-between gap-3 p-3 xl:flex-row xl:items-stretch"
    >
      {/* CÁNH TRÁI: Cấu hình kịch bản & thông số giả lập */}
      <div className="mira-wing-left-in pointer-events-auto flex max-h-[46vh] w-full flex-col overflow-hidden rounded-2xl border border-amber-500/40 bg-slate-900/95 text-slate-100 shadow-2xl backdrop-blur-md xl:max-h-none xl:w-[calc((100vw-470px)/2)] xl:min-w-[350px] xl:max-w-[550px]">
        {/* Header Cánh Trái */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 bg-slate-950/90 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <Bug className="size-4 text-amber-400" />
            <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[11px] font-extrabold tracking-wide text-amber-300 ring-1 ring-amber-400/50">
              DEBUG MODE
            </span>
            <h2 className="text-xs font-bold text-white">Giả lập tình huống</h2>
          </div>
          <div className="flex items-center gap-1.5">
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 rounded-lg border border-pink-500/40 bg-pink-500/15 px-2.5 py-1 text-[11px] font-bold text-pink-300 transition hover:bg-pink-500/25"
              title="Mở cổng quản trị nội bộ /admin"
            >
              <ShieldCheck className="size-3.5" />
              Admin
            </Link>
            {onFillToPhone && (
              <ActionBtn
                label="Điền vào Điện thoại"
                icon={Smartphone}
                onClick={() => onFillToPhone(form)}
                tone="pink"
              />
            )}
            <ActionBtn label="Đặt lại" icon={RotateCcw} onClick={handleReset} tone="slate" />
            <ActionBtn
              label="Nạp file"
              icon={FileUp}
              loading={activeOp === 'load_file'}
              onClick={handleLoadTestFile}
              tone="slate"
            />
          </div>
        </div>

        {/* Chọn nhanh kịch bản mẫu */}
        <div className="border-b border-slate-800 bg-slate-900 px-3.5 py-2">
          <label className="mb-1 block text-[11px] font-semibold text-slate-400">
            Chọn nhanh kịch bản mẫu (21 tình huống)
          </label>
          <select
            aria-label="Chọn kịch bản kiểm thử"
            value={form.presetId}
            onChange={(e) => {
              const val = e.target.value;
              if (val !== 'custom') handleSelectPreset(val as MiraDebugPresetId);
            }}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-semibold text-amber-300 focus:border-amber-400 focus:outline-none"
          >
            {MIRA_DEBUG_PRESET_LIST.map((p) => (
              <option key={p.id} value={p.id}>
                [{CATEGORY_VI[p.category]}] {PRESET_LABEL_VI[p.id]}
              </option>
            ))}
            {form.presetId === 'custom' && <option value="custom">Kịch bản tùy chỉnh</option>}
          </select>
        </div>

        {/* Thanh Tab điều hướng gọn gàng */}
        <div className="grid grid-cols-3 gap-1 border-b border-slate-800 bg-slate-950/60 p-1.5">
          <TabBtn
            active={leftTab === 'scenarios'}
            onClick={() => setLeftTab('scenarios')}
            label={`Tấn công & Lỗi${activeAttackCount + activeFailureCount > 0 ? ` (${activeAttackCount + activeFailureCount})` : ''}`}
          />
          <TabBtn
            active={leftTab === 'parties'}
            onClick={() => setLeftTab('parties')}
            label="Người gửi & Nhận"
          />
          <TabBtn
            active={leftTab === 'transfer'}
            onClick={() => setLeftTab('transfer')}
            label="Giao dịch & Tin nhắn"
          />
        </div>

        {/* Nội dung Tab Cánh Trái */}
        <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
          {leftTab === 'scenarios' && (
            <>
              <SectionCard title="Mô phỏng lỗi hệ thống" badge="TỰ ĐỘNG CHẶN / DỰ PHÒNG">
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {FAILURE_LABELS.map(({ key, label }) => (
                    <TogglePill
                      key={key}
                      label={label}
                      active={form.failures[key]}
                      tone="orange"
                      onClick={() =>
                        setForm({
                          ...form,
                          failures: { ...form.failures, [key]: !form.failures[key] },
                        })
                      }
                    />
                  ))}
                </div>
              </SectionCard>

              <SectionCard title="Tín hiệu tấn công & Lừa đảo" badge="BẬT / TẮT NHANH">
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {ATTACK_SIGNAL_LABELS.map(({ key, label }) => (
                    <TogglePill
                      key={key}
                      label={label}
                      active={form.attackSignals[key]}
                      tone="rose"
                      onClick={() =>
                        setForm({
                          ...form,
                          attackSignals: {
                            ...form.attackSignals,
                            [key]: !form.attackSignals[key],
                          },
                        })
                      }
                    />
                  ))}
                </div>
              </SectionCard>
            </>
          )}

          {leftTab === 'parties' && (
            <>
              <SectionCard title="Thông tin người gửi (Giả lập)" badge="NGƯỜI CHUYỂN">
                <div className="grid grid-cols-2 gap-2.5">
                  <Field
                    label="Số điện thoại người gửi"
                    value={form.sender.phone}
                    onChange={(v) => setForm({ ...form, sender: { ...form.sender, phone: v } })}
                  />
                  <SelectField
                    label="Trạng thái tài khoản"
                    value={form.sender.accountStatus}
                    options={[
                      { value: 'active', label: 'Đang hoạt động' },
                      { value: 'locked', label: 'Đang bị khóa' },
                      { value: 'unknown', label: 'Chưa xác định' },
                    ]}
                    onChange={(v) =>
                      setForm({
                        ...form,
                        sender: { ...form.sender, accountStatus: v as DebugSenderAccountStatus },
                      })
                    }
                  />
                  <Field
                    label="Mã thiết bị / Phiên"
                    value={form.sender.deviceId}
                    onChange={(v) => setForm({ ...form, sender: { ...form.sender, deviceId: v } })}
                  />
                  <NumberField
                    label="Số giao dịch trong phiên"
                    value={form.sender.sessionTxCount}
                    onChange={(v) =>
                      setForm({ ...form, sender: { ...form.sender, sessionTxCount: v } })
                    }
                  />
                </div>
              </SectionCard>

              <SectionCard title="Thông tin người nhận" badge="ĐỐI CHIẾU INTEL">
                <div className="grid grid-cols-2 gap-2.5">
                  <Field
                    label="Ngân hàng / Ví"
                    value={form.recipient.bankOrWalletCode}
                    onChange={(v) =>
                      setForm({ ...form, recipient: { ...form.recipient, bankOrWalletCode: v } })
                    }
                  />
                  <Field
                    label="SĐT / Số tài khoản nhận"
                    value={form.recipient.accountNumber}
                    onChange={(v) =>
                      setForm({ ...form, recipient: { ...form.recipient, accountNumber: v } })
                    }
                  />
                  <Field
                    label="Tên hiển thị (người chuyển nhập)"
                    value={form.recipient.displayName}
                    onChange={(v) =>
                      setForm({ ...form, recipient: { ...form.recipient, displayName: v } })
                    }
                  />
                  <Field
                    label="Tên thật từ hệ thống"
                    value={form.recipient.actualName}
                    onChange={(v) =>
                      setForm({ ...form, recipient: { ...form.recipient, actualName: v } })
                    }
                  />
                  <SelectField
                    label="Loại tài khoản"
                    value={form.recipient.entityType}
                    options={[
                      { value: 'individual', label: 'Cá nhân' },
                      { value: 'business', label: 'Doanh nghiệp' },
                      { value: 'merchant', label: 'Cửa hàng (Merchant)' },
                      { value: 'unknown', label: 'Chưa rõ' },
                    ]}
                    onChange={(v) =>
                      setForm({
                        ...form,
                        recipient: { ...form.recipient, entityType: v as DebugEntityType },
                      })
                    }
                  />
                  <NumberField
                    label="Điểm rủi ro ban đầu (0-100)"
                    value={form.recipient.riskScore}
                    onChange={(v) =>
                      setForm({ ...form, recipient: { ...form.recipient, riskScore: v } })
                    }
                  />
                  <Field
                    label="Tên miền / Đường dẫn liên quan"
                    value={form.recipient.domainOrUrl}
                    onChange={(v) =>
                      setForm({ ...form, recipient: { ...form.recipient, domainOrUrl: v } })
                    }
                  />
                  <Field
                    label="Tín hiệu rủi ro (cách nhau dấu phẩy)"
                    value={form.recipient.simulatedSignals.join(', ')}
                    onChange={(v) =>
                      setForm({
                        ...form,
                        recipient: {
                          ...form.recipient,
                          simulatedSignals: v
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        },
                      })
                    }
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <TogglePill
                    label="Danh sách đen (Blacklist)"
                    active={form.recipient.isBlacklisted}
                    tone="rose"
                    onClick={() =>
                      setForm({
                        ...form,
                        recipient: {
                          ...form.recipient,
                          isBlacklisted: !form.recipient.isBlacklisted,
                        },
                      })
                    }
                  />
                  <TogglePill
                    label="Danh sách tin cậy (Whitelist)"
                    active={form.recipient.isWhitelisted}
                    tone="emerald"
                    onClick={() =>
                      setForm({
                        ...form,
                        recipient: {
                          ...form.recipient,
                          isWhitelisted: !form.recipient.isWhitelisted,
                        },
                      })
                    }
                  />
                  <TogglePill
                    label="Tài khoản mới / Chưa xác minh"
                    active={form.recipient.isNewOrUnverified}
                    tone="amber"
                    onClick={() =>
                      setForm({
                        ...form,
                        recipient: {
                          ...form.recipient,
                          isNewOrUnverified: !form.recipient.isNewOrUnverified,
                        },
                      })
                    }
                  />
                </div>
              </SectionCard>
            </>
          )}

          {leftTab === 'transfer' && (
            <>
              <SectionCard title="Thông tin giao dịch" badge="BỐI CẢNH CHUYỂN TIỀN">
                <div className="grid grid-cols-2 gap-2.5">
                  <NumberField
                    label="Số tiền chuyển (VNĐ)"
                    value={form.transfer.amount}
                    onChange={(v) => setForm({ ...form, transfer: { ...form.transfer, amount: v } })}
                  />
                  <SelectField
                    label="Kênh chuyển tiền"
                    value={form.transfer.channel}
                    options={[
                      { value: 'NAPAS_OFF_US', label: 'Ngân hàng (NAPAS)' },
                      { value: 'MOMO_ON_US', label: 'Nội bộ Ví MoMo' },
                    ]}
                    onChange={(v) =>
                      setForm({
                        ...form,
                        transfer: {
                          ...form.transfer,
                          channel: v === 'MOMO_ON_US' ? 'MOMO_ON_US' : 'NAPAS_OFF_US',
                        },
                      })
                    }
                  />
                  <Field
                    label="Thời điểm giao dịch"
                    value={form.transfer.occurredAt}
                    onChange={(v) =>
                      setForm({ ...form, transfer: { ...form.transfer, occurredAt: v } })
                    }
                  />
                  <Field
                    label="Múi giờ"
                    value={form.transfer.timezone}
                    onChange={(v) =>
                      setForm({ ...form, transfer: { ...form.transfer, timezone: v } })
                    }
                  />
                  <NumberField
                    label="Số lần chuyển trong ngày"
                    value={form.transfer.dailyTransferCount}
                    onChange={(v) =>
                      setForm({ ...form, transfer: { ...form.transfer, dailyTransferCount: v } })
                    }
                  />
                  <NumberField
                    label="Tổng tiền đã chuyển hôm nay"
                    value={form.transfer.dailyTransferTotal}
                    onChange={(v) =>
                      setForm({ ...form, transfer: { ...form.transfer, dailyTransferTotal: v } })
                    }
                  />
                  <NumberField
                    label="Số lần chuyển liên tiếp gần đây"
                    value={form.transfer.recentTransferCount}
                    onChange={(v) =>
                      setForm({ ...form, transfer: { ...form.transfer, recentTransferCount: v } })
                    }
                  />
                  <SelectField
                    label="Trạng thái giao dịch"
                    value={form.transfer.status}
                    options={[
                      { value: 'pending', label: 'Đang chờ (Pending)' },
                      { value: 'confirmed', label: 'Đã xác nhận' },
                      { value: 'cancelled', label: 'Đã hủy' },
                      { value: 'reported', label: 'Đã báo cáo' },
                    ]}
                    onChange={(v) =>
                      setForm({
                        ...form,
                        transfer: { ...form.transfer, status: v as DebugTransferStatus },
                      })
                    }
                  />
                </div>
                <div className="mt-2.5">
                  <Field
                    label="Nội dung chuyển khoản"
                    value={form.transfer.note}
                    onChange={(v) => setForm({ ...form, transfer: { ...form.transfer, note: v } })}
                  />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <TogglePill
                    label="Đang trong cuộc gọi (is_in_call)"
                    active={form.transfer.isInCall}
                    tone="amber"
                    onClick={() =>
                      setForm({
                        ...form,
                        transfer: { ...form.transfer, isInCall: !form.transfer.isInCall },
                      })
                    }
                  />
                  <TogglePill
                    label="Chuyển tiền giờ khuya bất thường"
                    active={form.transfer.isOddHour}
                    tone="amber"
                    onClick={() =>
                      setForm({
                        ...form,
                        transfer: { ...form.transfer, isOddHour: !form.transfer.isOddHour },
                      })
                    }
                  />
                  <TogglePill
                    label="Đổi thiết bị / vị trí lạ"
                    active={form.transfer.deviceOrLocationChanged}
                    tone="amber"
                    onClick={() =>
                      setForm({
                        ...form,
                        transfer: {
                          ...form.transfer,
                          deviceOrLocationChanged: !form.transfer.deviceOrLocationChanged,
                        },
                      })
                    }
                  />
                </div>
              </SectionCard>

              <SectionCard title="Nội dung tin nhắn & Đường dẫn cần quét" badge="QUÉT NỘI DUNG">
                <div className="space-y-2.5">
                  <Field
                    label="Tin nhắn / Nội dung nghi ngờ"
                    value={form.content.message}
                    onChange={(v) => setForm({ ...form, content: { ...form.content, message: v } })}
                  />
                  <Field
                    label="Đường dẫn (URL) nghi ngờ"
                    value={form.content.url}
                    onChange={(v) => setForm({ ...form, content: { ...form.content, url: v } })}
                  />
                </div>
              </SectionCard>
            </>
          )}
        </div>
      </div>

      {/* KHOẢNG TRỐNG Ở GIỮA: Dành trọn cho iPhone Simulator */}
      <div aria-hidden="true" className="pointer-events-none hidden shrink-0 xl:block xl:w-[446px]" />

      {/* CÁNH PHẢI: Nút chạy kiểm tra & Kết quả trực quan Tiếng Việt */}
      <div className="mira-wing-right-in pointer-events-auto flex max-h-[46vh] w-full flex-col overflow-hidden rounded-2xl border border-sky-500/40 bg-slate-900/95 text-slate-100 shadow-2xl backdrop-blur-md xl:max-h-none xl:w-[calc((100vw-470px)/2)] xl:min-w-[350px] xl:max-w-[550px]">
        {/* Header Cánh Phải */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 bg-slate-950/90 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <ShieldAlert className="size-4 text-sky-400" />
            <h2 className="text-xs font-bold text-white">Kết quả kiểm tra &amp; Thao tác</h2>
            <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-400">
              Phím F1 / Esc
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
          >
            <X className="size-3.5" /> Đóng
          </button>
        </div>

        {/* Thanh nút thao tác Tiếng Việt */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-800 bg-slate-900 px-3.5 py-2">
          <ActionBtn
            label="Kiểm tra chuyển tiền"
            icon={ShieldAlert}
            loading={activeOp === 'run_pre_transfer'}
            onClick={() => executeDebugAction('run_pre_transfer')}
            tone="pink"
          />
          <ActionBtn
            label="Quét tin nhắn / URL"
            icon={Bug}
            loading={activeOp === 'run_content_scan'}
            onClick={() => executeDebugAction('run_content_scan')}
            tone="blue"
          />
          <ActionBtn
            label="Báo cáo lừa đảo"
            icon={AlertTriangle}
            loading={activeOp === 'report_scam'}
            onClick={() =>
              executeDebugAction(
                'report_scam',
                `dbg:${form.recipient.bankOrWalletCode}:${form.recipient.accountNumber}`
              )
            }
            tone="amber"
          />
          <ActionBtn
            label="Áp dụng"
            icon={Play}
            loading={activeOp === 'apply_scenario'}
            onClick={() => executeDebugAction('apply_scenario')}
            tone="slate"
          />
          <ActionBtn
            label="Lưu kịch bản"
            icon={Save}
            loading={activeOp === 'save_file'}
            onClick={() => handleSaveParameters(false)}
            tone="emerald"
          />
          <ActionBtn label="Sao chép" icon={Copy} onClick={handleCopySnapshot} tone="slate" />
          <ActionBtn label="Xóa" icon={Trash2} onClick={() => setLocalResult(null)} tone="slate" />
        </div>

        {/* Thanh trạng thái / Xác nhận ghi đè */}
        {(statusMsg.text || overwritePrompt) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/70 px-3.5 py-1.5 text-xs">
            <div className="flex items-center gap-2">
              {statusMsg.type === 'loading' && <Loader2 className="size-3.5 animate-spin text-sky-400" />}
              {statusMsg.type === 'success' && <CheckCircle2 className="size-3.5 text-emerald-400" />}
              {statusMsg.type === 'error' && <AlertTriangle className="size-3.5 text-rose-400" />}
              <span
                className={cn(
                  statusMsg.type === 'error'
                    ? 'text-rose-300'
                    : statusMsg.type === 'success'
                      ? 'text-emerald-300'
                      : 'text-slate-300'
                )}
              >
                {statusMsg.text}
              </span>
            </div>
            {overwritePrompt && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveParameters(true)}
                  className="inline-flex items-center gap-1 rounded bg-amber-600 px-2 py-0.5 text-[11px] font-bold text-white hover:bg-amber-500 cursor-pointer"
                >
                  <Download className="size-3" /> Xác nhận ghi đè
                </button>
                <button
                  type="button"
                  onClick={() => setOverwritePrompt(false)}
                  className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300 cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            )}
          </div>
        )}

        {/* Nội dung kết quả Cánh Phải */}
        <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
          {!result ? (
            <div className="rounded-xl border border-dashed border-slate-700 bg-slate-950/60 p-6 text-center text-xs text-slate-400">
              <p className="font-semibold text-slate-200">Chưa có kết quả kiểm tra</p>
              <p className="mt-1.5 leading-relaxed">
                Hãy chọn kịch bản hoặc bật cờ lỗi ở bên trái, sau đó bấm{' '}
                <strong className="text-pink-400">Điền vào Điện thoại</strong> hoặc{' '}
                <strong className="text-pink-400">Kiểm tra chuyển tiền</strong>.
              </p>
            </div>
          ) : (
            <>
              {/* 1. Thẻ quyết định chính */}
              <div
                className={cn(
                  'rounded-xl border p-3',
                  DECISION_LABEL_VI[result.finalDecision]?.cls ?? 'border-slate-700 bg-slate-950'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold tracking-wide">
                    {DECISION_LABEL_VI[result.finalDecision]?.title ?? result.finalDecision}
                  </span>
                  <span className="rounded-full bg-black/30 px-2 py-0.5 text-[11px] font-bold">
                    Điểm rủi ro: {result.riskScoreAfter}/100
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] opacity-95">{result.decisionReason}</p>
                {/* Thanh tiến trình điểm rủi ro */}
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/40">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      result.riskScoreAfter >= 85
                        ? 'bg-rose-400'
                        : result.riskScoreAfter >= 60
                          ? 'bg-amber-400'
                          : result.riskScoreAfter >= 30
                            ? 'bg-yellow-300'
                            : 'bg-emerald-400'
                    )}
                    style={{ width: `${Math.max(4, Math.min(100, result.riskScoreAfter))}%` }}
                  />
                </div>
              </div>

              {/* 2. Thông số xử lý trực quan */}
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-950 p-3 text-[11px]">
                <MetaRow label="Mã truy vết" value={result.traceId} />
                <MetaRow label="Tốc độ xử lý" value={`${result.deterministicLatencyMs} ms`} />
                <MetaRow label="Mô hình AI" value={result.modelSelected === 'none' ? 'Không dùng AI' : result.modelSelected} />
                <MetaRow label="Bộ nhớ đệm" value={result.cacheStatus === 'bypass' ? 'Bỏ qua' : result.cacheStatus === 'error' ? 'Lỗi Cache' : result.cacheStatus} />
                <MetaRow label="Bảo vệ đầu vào" value={result.guardrailResult.passed ? 'An toàn' : 'Đã chặn vi phạm'} />
                <MetaRow label="Ghi nhận Audit" value={result.auditEventStatus === 'RECORDED' ? 'Đã ghi nhật ký' : result.auditEventStatus} />
              </div>

              {/* 3. Luật đã kích hoạt & Dự phòng */}
              <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 p-3">
                <div className="mb-1.5 text-[11px] font-bold text-sky-300">
                  Luật đã kích hoạt ({result.triggeredRules.length})
                </div>
                {result.triggeredRules.length === 0 ? (
                  <p className="text-[11px] text-slate-400">Không có luật rủi ro nào bị kích hoạt.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {result.triggeredRules.map((rule) => (
                      <span
                        key={rule}
                        className="rounded-md bg-sky-900/50 px-2 py-0.5 font-mono text-[10px] text-sky-200 ring-1 ring-sky-500/30"
                      >
                        {rule}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {result.fallbackUsed && (
                <div className="rounded-xl border border-orange-500/40 bg-orange-950/30 p-3 text-[11px] text-orange-200">
                  <div className="font-bold text-orange-300">Chế độ dự phòng đang kích hoạt</div>
                  <p className="mt-1">{result.trustBuckets.fallbackResult.output ?? result.fallbackUsed}</p>
                </div>
              )}

              {result.trustBuckets.llmGeneratedContent && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-950/25 p-3 text-[11px] text-amber-100">
                  <div className="font-bold text-amber-300">
                    Giải thích từ AI ({result.trustBuckets.llmGeneratedContent.model})
                  </div>
                  <p className="mt-1 leading-relaxed">{result.trustBuckets.llmGeneratedContent.text}</p>
                </div>
              )}

              {/* 4. Nút mở rộng xem JSON chi tiết cho Dev/QA */}
              <div className="rounded-xl border border-slate-800 bg-slate-950">
                <button
                  type="button"
                  onClick={() => setShowRawJson((prev) => !prev)}
                  className="flex w-full items-center justify-between px-3 py-2 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                >
                  <span>Xem dữ liệu kỹ thuật chi tiết (JSON)</span>
                  {showRawJson ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
                </button>
                {showRawJson && (
                  <div className="space-y-2 border-t border-slate-800 p-3">
                    <BucketBox
                      title="Dữ liệu mô phỏng"
                      tone="purple"
                      content={JSON.stringify(result.trustBuckets.simulatedData, null, 2)}
                    />
                    <BucketBox
                      title="Dữ liệu đối chiếu hệ thống"
                      tone="emerald"
                      content={JSON.stringify(result.recipientIntelligence, null, 2)}
                    />
                    <BucketBox
                      title="Quyết định Deterministic"
                      tone="blue"
                      content={JSON.stringify(result.trustBuckets.deterministicDecision, null, 2)}
                    />
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function TabBtn({
  active,
  onClick,
  label,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-lg px-2 py-1.5 text-[11px] font-bold transition cursor-pointer',
        active
          ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/50'
          : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
      )}
    >
      {label}
    </button>
  );
}

function TogglePill({
  label,
  active,
  tone,
  onClick,
}: {
  label: string;
  active: boolean;
  tone: 'rose' | 'amber' | 'emerald' | 'orange';
  onClick: () => void;
}) {
  const activeMap: Record<string, string> = {
    rose: 'border-rose-500/70 bg-rose-500/20 text-rose-200',
    amber: 'border-amber-500/70 bg-amber-500/20 text-amber-200',
    emerald: 'border-emerald-500/70 bg-emerald-500/20 text-emerald-200',
    orange: 'border-orange-500/70 bg-orange-500/20 text-orange-200',
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-[11px] font-semibold transition cursor-pointer',
        active
          ? activeMap[tone]
          : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:border-slate-700 hover:text-slate-200'
      )}
    >
      <span>{label}</span>
      <span
        className={cn(
          'size-2.5 shrink-0 rounded-full',
          active ? 'bg-current shadow-[0_0_6px_currentColor]' : 'bg-slate-700'
        )}
      />
    </button>
  );
}

function ActionBtn({
  label,
  icon: Icon,
  onClick,
  loading,
  tone = 'slate',
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  loading?: boolean;
  tone?: 'slate' | 'pink' | 'blue' | 'amber' | 'emerald';
}) {
  const toneCls: Record<string, string> = {
    slate: 'bg-slate-800 hover:bg-slate-700 text-slate-200',
    pink: 'bg-[#D82D8B] hover:bg-[#b82274] text-white',
    blue: 'bg-sky-600 hover:bg-sky-500 text-white',
    amber: 'bg-amber-600 hover:bg-amber-500 text-white',
    emerald: 'bg-emerald-600 hover:bg-emerald-500 text-white',
  };
  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition disabled:opacity-50 cursor-pointer',
        toneCls[tone]
      )}
    >
      {loading ? <Loader2 className="size-3 animate-spin" /> : <Icon className="size-3" />}
      {label}
    </button>
  );
}

function SectionCard({
  title,
  badge,
  children,
}: {
  title: string;
  badge: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-slate-200">{title}</h3>
        <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400">
          {badge}
        </span>
      </div>
      {children}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium text-slate-400">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
      />
    </label>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium text-slate-400">{label}</span>
      <input
        type="number"
        value={Number.isFinite(value) ? value : 0}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
      />
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-medium text-slate-400">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="truncate">
      <span className="text-slate-400">{label}: </span>
      <span className="font-mono text-slate-100">{value}</span>
    </div>
  );
}

function BucketBox({
  title,
  tone,
  content,
}: {
  title: string;
  tone: 'purple' | 'emerald' | 'blue';
  content: string;
}) {
  const toneMap: Record<string, string> = {
    purple: 'border-purple-500/40 bg-purple-950/20 text-purple-200',
    emerald: 'border-emerald-500/40 bg-emerald-950/20 text-emerald-200',
    blue: 'border-sky-500/40 bg-sky-950/20 text-sky-200',
  };
  return (
    <div className={cn('rounded-lg border p-2', toneMap[tone])}>
      <div className="mb-1 text-[10px] font-bold uppercase tracking-wide">{title}</div>
      <pre className="max-h-28 overflow-auto whitespace-pre-wrap break-all font-mono text-[10px]">
        {content}
      </pre>
    </div>
  );
}
