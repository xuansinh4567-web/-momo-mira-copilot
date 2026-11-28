'use client';

import React, { useState } from 'react';
import {
  PhoneCall,
  Send,
  ShieldAlert,
  Wallet,
  Clock,
  CheckCircle2,
  Bot,
  ArrowRightLeft,
} from 'lucide-react';
import {
  Budget,
  DeviceContext,
  MiraCopilotResponse,
  Persona,
  RiskCase,
  RiskEvaluateResponse,
  ScamScanResult,
  Transaction,
} from '@/types/mira';
import { cn, formatVnd } from '@/lib/utils';
import { WakeUpPromptModal } from '@/components/momo-app/WakeUpPromptModal';

export interface ChatBubble {
  id: string;
  role: 'user' | 'mira';
  text: string;
  copilot?: MiraCopilotResponse;
  reported?: boolean;
}

interface MomoPhoneShellProps {
  persona: Persona;
  budgets: Budget[];
  transactions: Transaction[];
  latestResolvedCase: RiskCase | null;
  deviceContext: DeviceContext;
  chatMessages: ChatBubble[];
  activeTab: 'chat' | 'transfer';
  transferForm: {
    recipient_name: string;
    recipient_account: string;
    amount: string;
    category: string;
    message: string;
  };
  pendingWakeUp: RiskEvaluateResponse | null;
  lastBanner: { type: 'success' | 'danger' | 'info'; text: string } | null;
  isBusy: boolean;
  onTabChange: (tab: 'chat' | 'transfer') => void;
  onTransferFormChange: (next: MomoPhoneShellProps['transferForm']) => void;
  onSendChat: (text: string) => void;
  onConfirmPaymentDraft: (draft: NonNullable<MiraCopilotResponse['payment_draft']>) => void;
  onReportPhishing: (rawText: string, scan: ScamScanResult, msgId: string) => void;
  onSubmitTransfer: () => void;
  onResolveWakeUp: (
    choice: 'CANCEL' | 'PROCEED_SAFE_CONFIRM' | 'ESCALATE_OR_COERCED',
    answers?: Record<number, 'YES' | 'NO'>
  ) => void;
}

export function MomoPhoneShell({
  persona,
  budgets,
  transactions,
  latestResolvedCase,
  deviceContext,
  chatMessages,
  activeTab,
  transferForm,
  pendingWakeUp,
  lastBanner,
  isBusy,
  onTabChange,
  onTransferFormChange,
  onSendChat,
  onConfirmPaymentDraft,
  onReportPhishing,
  onSubmitTransfer,
  onResolveWakeUp,
}: MomoPhoneShellProps) {
  const [chatInput, setChatInput] = useState('');

  const activeHoldTx = transactions.find(
    (t) => t.persona_id === persona.id && t.status === 'PENDING_HOLD'
  );

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isBusy) return;
    onSendChat(chatInput.trim());
    setChatInput('');
  };

  return (
    <div className="relative mx-auto flex h-[760px] w-full max-w-[420px] flex-col overflow-hidden rounded-[32px] border-[6px] border-slate-900 bg-slate-50 shadow-2xl">
      {/* OS Call Indicator (Chỉ đọc cờ boolean is_in_call của OS — RULE-03) */}
      {deviceContext.is_in_call && (
        <div className="flex items-center justify-center gap-2 bg-rose-600 px-3 py-1 text-[11px] font-semibold text-white">
          <PhoneCall className="size-3 animate-pulse" />
          <span>OS Call State: Đang trong cuộc gọi thoại (Không ghi âm)</span>
        </div>
      )}

      {/* MoMo Header */}
      <div className="bg-gradient-to-br from-[#A50064] to-[#D82D8B] px-4 pb-4 pt-3 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-full bg-white/20 text-base">
              {persona.avatar_emoji}
            </span>
            <div>
              <p className="text-xs font-medium text-pink-100">{persona.occupation}</p>
              <p className="text-sm font-bold leading-tight">{persona.full_name}</p>
            </div>
          </div>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold">
            MoMo MIRA
          </span>
        </div>

        <div className="mt-3 flex items-end justify-between rounded-2xl bg-white/15 p-3 backdrop-blur-sm">
          <div>
            <p className="flex items-center gap-1 text-[11px] text-pink-100">
              <Wallet className="size-3" /> Số dư khả dụng
            </p>
            <p className="text-xl font-extrabold tracking-tight">
              {formatVnd(persona.wallet_balance)}
            </p>
          </div>
          {persona.held_balance > 0 && (
            <div className="text-right">
              <p className="text-[10px] font-semibold text-amber-200">Tạm giữ bảo vệ</p>
              <p className="text-xs font-bold text-amber-100">{formatVnd(persona.held_balance)}</p>
            </div>
          )}
        </div>

        {/* Behavioral Profile Card (Baseline 30 ngày) */}
        <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-xl bg-black/20 p-2 text-[10px]">
          <div>
            <span className="block text-pink-200">TB 30 ngày</span>
            <span className="font-bold">{formatVnd(persona.avg_tx_amount)}</span>
          </div>
          <div>
            <span className="block text-pink-200">Trần lịch sử</span>
            <span className="font-bold">{formatVnd(persona.max_historical_tx)}</span>
          </div>
          <div>
            <span className="block text-pink-200">Giờ quen</span>
            <span className="block truncate font-bold">{persona.active_hours_range}</span>
          </div>
        </div>
      </div>

      {/* Reverse Realtime Notification Banner */}
      {lastBanner && (
        <div
          className={cn(
            'flex items-start gap-2 border-b px-3.5 py-2.5 text-xs font-medium',
            lastBanner.type === 'danger' && 'border-rose-200 bg-rose-50 text-rose-900',
            lastBanner.type === 'success' && 'border-emerald-200 bg-emerald-50 text-emerald-900',
            lastBanner.type === 'info' && 'border-amber-200 bg-amber-50 text-amber-900'
          )}
        >
          {lastBanner.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
          ) : (
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-rose-600" />
          )}
          <span>{lastBanner.text}</span>
        </div>
      )}

      {/* Pending Hold Banner */}
      {activeHoldTx && (
        <div className="flex items-center gap-2 border-b border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-950">
          <Clock className="size-4 shrink-0 animate-spin text-amber-600" />
          <span>
            Đang tạm giữ bảo vệ 15p lệnh <strong>{formatVnd(activeHoldTx.amount)}</strong> chờ
            Trung tâm An ninh MoMo xác minh...
          </span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="grid grid-cols-2 border-b border-slate-200 bg-white text-xs font-semibold">
        <button
          type="button"
          onClick={() => onTabChange('chat')}
          className={cn(
            'flex items-center justify-center gap-1.5 py-2.5 transition cursor-pointer',
            activeTab === 'chat'
              ? 'border-b-2 border-[#A50064] text-[#A50064]'
              : 'text-slate-500 hover:text-slate-800'
          )}
        >
          <Bot className="size-3.5" />
          <span>Trợ lý MIRA</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('transfer')}
          className={cn(
            'flex items-center justify-center gap-1.5 py-2.5 transition cursor-pointer',
            activeTab === 'transfer'
              ? 'border-b-2 border-[#A50064] text-[#A50064]'
              : 'text-slate-500 hover:text-slate-800'
          )}
        >
          <ArrowRightLeft className="size-3.5" />
          <span>Chuyển tiền</span>
        </button>
      </div>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-3">
        {activeTab === 'chat' ? (
          <div className="flex flex-col gap-3">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  'flex flex-col gap-1.5',
                  msg.role === 'user' ? 'items-end' : 'items-start'
                )}
              >
                <div
                  className={cn(
                    'max-w-[90%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-xs',
                    msg.role === 'user'
                      ? 'bg-[#A50064] text-white'
                      : 'border border-slate-200 bg-white text-slate-800'
                  )}
                >
                  {msg.text}
                </div>

                {/* Interactive Transfer Draft Card (UC-002) */}
                {msg.copilot?.payment_draft && (
                  <div className="w-full rounded-2xl border border-pink-200 bg-white p-3 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-[#A50064]">
                        Phiếu chuyển tiền MIRA
                      </span>
                      {msg.copilot.payment_draft.is_trusted_contact && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Quen · {msg.copilot.payment_draft.trusted_tx_count} lần
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-baseline justify-between">
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          {msg.copilot.payment_draft.recipient_name}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {msg.copilot.payment_draft.recipient_account}
                        </p>
                      </div>
                      <p className="text-base font-extrabold text-[#A50064]">
                        {formatVnd(msg.copilot.payment_draft.amount)}
                      </p>
                    </div>

                    {/* Budget Impact */}
                    <div
                      className={cn(
                        'mt-2.5 rounded-xl p-2 text-[11px]',
                        msg.copilot.payment_draft.budget_impact.is_over_budget
                          ? 'border border-amber-200 bg-amber-50 text-amber-900'
                          : 'border border-emerald-200 bg-emerald-50 text-emerald-900'
                      )}
                    >
                      <div className="flex justify-between font-semibold">
                        <span>Quỹ {msg.copilot.payment_draft.budget_impact.category}</span>
                        <span>
                          {formatVnd(msg.copilot.payment_draft.budget_impact.spent_after)} /{' '}
                          {formatVnd(msg.copilot.payment_draft.budget_impact.monthly_limit)}
                        </span>
                      </div>
                      {msg.copilot.payment_draft.budget_impact.is_over_budget && (
                        <p className="mt-1 text-[10px]">
                          ⚠️ Vượt hạn mức{' '}
                          <strong>
                            {formatVnd(msg.copilot.payment_draft.budget_impact.over_budget_amount)}
                          </strong>
                          . {msg.copilot.payment_draft.budget_impact.suggestion}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onConfirmPaymentDraft(msg.copilot!.payment_draft!)}
                      className="mt-2.5 w-full rounded-xl bg-[#A50064] py-2 text-xs font-bold text-white transition hover:bg-[#8c0055] cursor-pointer disabled:opacity-50"
                    >
                      Xác nhận chuyển ngay {formatVnd(msg.copilot.payment_draft.amount)}
                    </button>
                  </div>
                )}

                {/* Phishing & Mule Alert Card (UC-004 — URL luôn ở dạng <code> tĩnh) */}
                {msg.copilot?.scam_scan_result && (
                  <div
                    className={cn(
                      'w-full rounded-2xl border p-3 shadow-sm',
                      msg.copilot.scam_scan_result.risk_level === 'CRITICAL'
                        ? 'border-rose-300 bg-rose-50'
                        : 'border-emerald-300 bg-emerald-50'
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-rose-800">
                        {msg.copilot.scam_scan_result.risk_level === 'CRITICAL'
                          ? `🚨 NGUY HIỂM (${msg.copilot.scam_scan_result.risk_score}/100)`
                          : '✅ AN TOÀN'}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-600">
                        {msg.copilot.scam_scan_result.scam_pattern_name}
                      </span>
                    </div>

                    {msg.copilot.scam_scan_result.detected_urls.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {msg.copilot.scam_scan_result.detected_urls.map((url) => (
                          <code
                            key={url}
                            className="rounded bg-rose-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-rose-950 break-all"
                          >
                            {url}
                          </code>
                        ))}
                      </div>
                    )}

                    <ul className="mt-2 flex flex-col gap-1 text-[11px] text-rose-950">
                      {msg.copilot.scam_scan_result.red_flags.map((flag, i) => (
                        <li key={i}>• {flag}</li>
                      ))}
                    </ul>

                    {msg.copilot.scam_scan_result.risk_level !== 'SAFE' && (
                      <button
                        type="button"
                        disabled={isBusy || msg.reported}
                        onClick={() =>
                          onReportPhishing(msg.text, msg.copilot!.scam_scan_result!, msg.id)
                        }
                        className="mt-2.5 w-full rounded-xl bg-rose-600 py-2 text-xs font-bold text-white transition hover:bg-rose-700 cursor-pointer disabled:bg-slate-400"
                      >
                        {msg.reported
                          ? '✅ Đã gửi báo cáo lên SecOps'
                          : '🚨 Báo cáo lên Trung tâm An ninh MIRA'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
              <p className="text-xs font-bold text-slate-800">Thông tin người nhận</p>
              <div className="mt-2 flex flex-col gap-2">
                <input
                  type="text"
                  placeholder="Tên người nhận"
                  value={transferForm.recipient_name}
                  onChange={(e) =>
                    onTransferFormChange({ ...transferForm, recipient_name: e.target.value })
                  }
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900"
                />
                <input
                  type="text"
                  placeholder="Số tài khoản / SĐT"
                  value={transferForm.recipient_account}
                  onChange={(e) =>
                    onTransferFormChange({ ...transferForm, recipient_account: e.target.value })
                  }
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900"
                />
                <input
                  type="number"
                  placeholder="Số tiền (VND)"
                  value={transferForm.amount}
                  onChange={(e) =>
                    onTransferFormChange({ ...transferForm, amount: e.target.value })
                  }
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-900"
                />
                <input
                  type="text"
                  placeholder="Lời nhắn chuyển khoản"
                  value={transferForm.message}
                  onChange={(e) =>
                    onTransferFormChange({ ...transferForm, message: e.target.value })
                  }
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>

              <button
                type="button"
                disabled={isBusy}
                onClick={onSubmitTransfer}
                className="mt-3 w-full rounded-xl bg-[#A50064] py-2.5 text-xs font-bold text-white transition hover:bg-[#8c0055] cursor-pointer disabled:opacity-50"
              >
                Chuyển tiền ngay
              </button>
            </div>

            {/* Ngân sách tháng */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <p className="text-xs font-bold text-slate-800">Ngân sách tháng này</p>
              <div className="mt-2 flex flex-col gap-2">
                {budgets.map((b) => {
                  const pct = Math.min(100, Math.round((b.current_spent / b.monthly_limit) * 100));
                  return (
                    <div key={b.id} className="text-[11px]">
                      <div className="flex justify-between text-slate-700">
                        <span className="font-medium">{b.category}</span>
                        <span>
                          {formatVnd(b.current_spent)} / {formatVnd(b.monthly_limit)}
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={cn(
                            'h-full rounded-full',
                            b.current_spent > b.monthly_limit ? 'bg-amber-500' : 'bg-[#A50064]'
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {latestResolvedCase && (
              <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-[11px] text-slate-600">
                Ca xử lý gần nhất: <strong>{latestResolvedCase.ops_decision}</strong>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Chat Input Bar */}
      {activeTab === 'chat' && (
        <form
          onSubmit={handleChatSubmit}
          className="flex items-center gap-2 border-t border-slate-200 bg-white p-2.5"
        >
          <input
            type="text"
            placeholder="Nhắn MIRA chuyển tiền hoặc dán SMS/link..."
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            className="flex-1 rounded-full border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs text-slate-900 focus:border-[#A50064] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isBusy || !chatInput.trim()}
            className="flex size-8 items-center justify-center rounded-full bg-[#A50064] text-white transition hover:bg-[#8c0055] cursor-pointer disabled:opacity-50"
            aria-label="Gửi"
          >
            <Send className="size-3.5" />
          </button>
        </form>
      )}

      {/* Hộp thoại Cảnh tỉnh 30 giây Overlay (UI03 — UC-003) */}
      {pendingWakeUp?.user_intervention && (
        <WakeUpPromptModal
          key={pendingWakeUp.transaction_id}
          pendingWakeUp={pendingWakeUp}
          isBusy={isBusy}
          onResolveWakeUp={onResolveWakeUp}
        />
      )}
    </div>
  );
}
