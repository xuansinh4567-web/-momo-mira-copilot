'use client';

import React, { useEffect, useState } from 'react';
import { Smartphone, Monitor } from 'lucide-react';
import {
  DeviceContext,
  MiraAppStateSnapshot,
  MiraCopilotResponse,
  OpsDecision,
  PersonaId,
  RiskEvaluateResponse,
  ScamScanResult,
  ScenarioId,
} from '@/types/mira';
import { createInitialSnapshot } from '@/lib/db/seed-data';
import {
  loadMockState,
  mockMiraAdapter,
  subscribeMockState,
} from '@/lib/mock/mira-mock-adapter';
import { JudgeZeroFrictionBar } from '@/components/judge-bar/JudgeZeroFrictionBar';
import { ChatBubble, MomoPhoneShell } from '@/components/momo-app/MomoPhoneShell';
import { MiraGuardWorkspace } from '@/components/guard-workspace/MiraGuardWorkspace';
import { cn, formatVnd } from '@/lib/utils';

// ============================================================================
// Chủ sở hữu file: Thành viên 3 (feat/guard-workspace)
// Khung Split-Screen (>= 1280px) + Chuyển Tab Responsive (NFR-07)
// ============================================================================

const INITIAL_CHAT: ChatBubble = {
  id: 'welcome_mira',
  role: 'mira',
  text: 'Xin chào! Mình là MIRA — Trợ lý Thanh toán & Lá chắn An ninh trên MoMo. Bạn có thể nhờ mình chuyển tiền, kiểm tra ngân sách hoặc dán tin nhắn/link nghi ngờ lừa đảo vào đây nhé!',
};

export default function HomePage() {
  const [snapshot, setSnapshot] = useState<MiraAppStateSnapshot>(() => createInitialSnapshot());
  const [activePersonaId, setActivePersonaId] = useState<PersonaId>('minh_sv');
  const [deviceContext, setDeviceContext] = useState<DeviceContext>({
    is_in_call: false,
    is_off_hours: false,
  });
  const [mobilePane, setMobilePane] = useState<'app' | 'workspace'>('app');
  const [appTab, setAppTab] = useState<'chat' | 'transfer'>('chat');
  const [chatMessages, setChatMessages] = useState<ChatBubble[]>([INITIAL_CHAT]);
  const [transferForm, setTransferForm] = useState({
    recipient_name: '',
    recipient_account: '',
    amount: '',
    category: 'Chuyển tiền',
    message: '',
  });
  const [pendingWakeUp, setPendingWakeUp] = useState<RiskEvaluateResponse | null>(null);
  const [lastBanner, setLastBanner] = useState<{
    type: 'success' | 'danger' | 'info';
    text: string;
  } | null>(null);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const hydrated = loadMockState();
      setSnapshot(hydrated);
      setSelectedCaseId((prev) => prev ?? hydrated.risk_cases[0]?.id ?? null);
    }, 0);
    const unsub = subscribeMockState((next) => {
      setSnapshot(next);
    });
    return () => {
      window.clearTimeout(timer);
      unsub();
    };
  }, []);

  const activePersona = snapshot.personas[activePersonaId] ?? snapshot.personas.minh_sv;
  const activeBudgets = snapshot.budgets.filter((b) => b.persona_id === activePersona.id);
  const latestResolvedCase =
    snapshot.risk_cases.find(
      (c) => c.persona_id === activePersona.id && c.ops_decision !== 'WAITING'
    ) ?? null;

  const handleSelectPersona = (id: PersonaId) => {
    setActivePersonaId(id);
    setPendingWakeUp(null);
    setLastBanner(null);
    setChatMessages([
      {
        id: `greet_${id}_${Date.now()}`,
        role: 'mira',
        text: `MIRA đã chuyển sang hồ sơ ${snapshot.personas[id].full_name}. Bạn muốn thực hiện giao dịch hay kiểm tra tin nhắn nào?`,
      },
    ]);
  };

  const handleSendChat = (text: string) => {
    setIsBusy(true);
    setLastBanner(null);
    const userBubble: ChatBubble = { id: `u_${Date.now()}`, role: 'user', text };
    const reply = mockMiraAdapter.chatWithMira({
      persona_id: activePersonaId,
      user_message: text,
      device_context: deviceContext,
    });
    const miraBubble: ChatBubble = {
      id: `m_${Date.now() + 1}`,
      role: 'mira',
      text: reply.mira_reply_text,
      copilot: reply,
    };
    setChatMessages((prev) => [...prev, userBubble, miraBubble]);
    setIsBusy(false);
  };

  const handleEvaluateTransfer = (payload: {
    persona_id: PersonaId;
    recipient_name: string;
    recipient_account: string;
    amount: number;
    category: string;
    message: string;
    ctx: DeviceContext;
  }) => {
    setIsBusy(true);
    setLastBanner(null);
    const res = mockMiraAdapter.evaluateTransfer({
      persona_id: payload.persona_id,
      recipient_name: payload.recipient_name,
      recipient_account: payload.recipient_account,
      amount: payload.amount,
      category: payload.category,
      message: payload.message,
      device_context: payload.ctx,
    });
    setSnapshot(loadMockState());

    if (res.status === 'BLOCKED_BLACKLIST') {
      setLastBanner({
        type: 'danger',
        text: res.notice_message || 'Tài khoản nhận đã bị chặn do nằm trong Blacklist.',
      });
    } else if (res.status === 'COMPLETED') {
      setLastBanner({
        type: 'success',
        text:
          res.action_tier === 'NOTICE'
            ? `Chuyển thành công ${formatVnd(payload.amount)} cho ${payload.recipient_name}. (${res.notice_message})`
            : `Chuyển thành công ${formatVnd(payload.amount)} cho ${payload.recipient_name}!`,
      });
    } else if (res.user_intervention) {
      setPendingWakeUp(res);
    }
    setIsBusy(false);
  };

  const handleConfirmPaymentDraft = (
    draft: NonNullable<MiraCopilotResponse['payment_draft']>
  ) => {
    handleEvaluateTransfer({
      persona_id: activePersonaId,
      recipient_name: draft.recipient_name,
      recipient_account: draft.recipient_account,
      amount: draft.amount,
      category: draft.category,
      message: draft.note,
      ctx: deviceContext,
    });
  };

  const handleReportPhishing = (rawText: string, scan: ScamScanResult, msgId: string) => {
    setIsBusy(true);
    const created = mockMiraAdapter.reportPhishing({
      persona_id: activePersonaId,
      raw_message: rawText,
      scan_result: scan,
    });
    setSnapshot(loadMockState());
    setSelectedCaseId(created.id);
    setChatMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, reported: true } : m))
    );
    setLastBanner({
      type: 'info',
      text: 'Đã chuyển báo cáo lừa đảo sang đội SecOps trên MIRA Guard Workspace.',
    });
    setIsBusy(false);
  };

  const handleResolveWakeUp = (
    choice: 'CANCEL' | 'PROCEED_SAFE_CONFIRM' | 'ESCALATE_OR_COERCED',
    answers?: Record<number, 'YES' | 'NO'>
  ) => {
    if (!pendingWakeUp) return;
    setIsBusy(true);
    const res = mockMiraAdapter.confirmWakeUp({
      persona_id: activePersonaId,
      transaction_id: pendingWakeUp.transaction_id,
      user_choice: choice,
      user_answers: answers,
    });
    setPendingWakeUp(null);
    const next = loadMockState();
    setSnapshot(next);

    if (res.status === 'CANCELLED_BY_USER') {
      setLastBanner({
        type: 'success',
        text: res.notice_message || 'Đã hủy giao dịch an toàn.',
      });
    } else if (res.status === 'COMPLETED') {
      setLastBanner({
        type: 'success',
        text: 'Đã xác nhận giao dịch thật và hoàn tất chuyển tiền!',
      });
    } else if (res.risk_case) {
      setSelectedCaseId(res.risk_case.id);
      setLastBanner({
        type: 'info',
        text: 'Đã kích hoạt Tạm giữ Bảo vệ 15 phút & đẩy ca sang MIRA Guard Workspace.',
      });
    }
    setIsBusy(false);
  };

  const handleOpsDecision = (caseId: string, decision: Exclude<OpsDecision, 'WAITING'>) => {
    setIsBusy(true);
    const res = mockMiraAdapter.submitOpsDecision({ case_id: caseId, decision });
    setSnapshot(loadMockState());
    if (res.risk_case.persona_id === activePersonaId) {
      if (decision === 'APPROVED') {
        setLastBanner({
          type: 'success',
          text: '✅ Trung tâm An ninh MoMo đã xác minh an toàn và hoàn tất giao dịch của bạn.',
        });
      } else {
        setLastBanner({
          type: 'success',
          text: `🛡️ MIRA Guard vừa chặn giao dịch lừa đảo & hoàn trả đủ ${formatVnd(
            res.risk_case.amount
          )} về ví của bạn!`,
        });
      }
    }
    setIsBusy(false);
  };

  const handleRunScenario = (scenarioId: ScenarioId) => {
    setPendingWakeUp(null);
    setLastBanner(null);

    if (scenarioId === 'SCENARIO_AGENTIC_PAYMENT') {
      setActivePersonaId('minh_sv');
      setDeviceContext({ is_in_call: false, is_off_hours: false });
      setAppTab('chat');
      setMobilePane('app');
      const prompt =
        'Mira ơi, chuyển 200k tiền ăn lẩu cho Đạt Thành và xem tháng này còn dư bao nhiêu tiền ăn?';
      const reply = mockMiraAdapter.chatWithMira({
        persona_id: 'minh_sv',
        user_message: prompt,
        device_context: { is_in_call: false, is_off_hours: false },
      });
      setChatMessages([
        INITIAL_CHAT,
        { id: `u_${Date.now()}`, role: 'user', text: prompt },
        { id: `m_${Date.now() + 1}`, role: 'mira', text: reply.mira_reply_text, copilot: reply },
      ]);
      return;
    }

    if (scenarioId === 'SCENARIO_SECONDHAND_SAFE') {
      const ctx = { is_in_call: false, is_off_hours: false };
      setActivePersonaId('hoang_vp');
      setDeviceContext(ctx);
      setAppTab('transfer');
      setMobilePane('app');
      const form = {
        recipient_name: 'PHAM QUOC BAO (Pass Máy ảnh)',
        recipient_account: '0918222333',
        amount: '6000000',
        category: 'Mua sắm',
        message: 'Hoang chuyen tien mua lai may anh Sony second hand',
      };
      setTransferForm(form);
      handleEvaluateTransfer({
        persona_id: 'hoang_vp',
        recipient_name: form.recipient_name,
        recipient_account: form.recipient_account,
        amount: 6_000_000,
        category: form.category,
        message: form.message,
        ctx,
      });
      return;
    }

    if (scenarioId === 'SCENARIO_FAKE_POLICE_15M') {
      const ctx = { is_in_call: true, is_off_hours: false };
      setActivePersonaId('lan_tieuthuong');
      setDeviceContext(ctx);
      setAppTab('transfer');
      setMobilePane('app');
      const form = {
        recipient_name: 'NGUYEN VAN HUNG',
        recipient_account: '9988776655',
        amount: '15000000',
        category: 'Chuyển tiền',
        message: 'Chuyen tien phuc vu dieu tra xac minh tai san',
      };
      setTransferForm(form);
      handleEvaluateTransfer({
        persona_id: 'lan_tieuthuong',
        recipient_name: form.recipient_name,
        recipient_account: form.recipient_account,
        amount: 15_000_000,
        category: form.category,
        message: form.message,
        ctx,
      });
      return;
    }

    if (scenarioId === 'SCENARIO_PHISHING_SMS') {
      setActivePersonaId('minh_sv');
      setDeviceContext({ is_in_call: false, is_off_hours: false });
      setAppTab('chat');
      setMobilePane('app');
      const sms =
        '[MoMo-TB] Tai khoan cua ban sap bi khoa do chua cap nhat sinh trac hoc. Truy cap https://momo-xacthuc-nhanh.com hoac chuyen 50.000d ve STK 9988776655';
      const reply = mockMiraAdapter.chatWithMira({
        persona_id: 'minh_sv',
        user_message: sms,
        device_context: { is_in_call: false, is_off_hours: false },
      });
      setChatMessages([
        INITIAL_CHAT,
        { id: `u_${Date.now()}`, role: 'user', text: sms },
        { id: `m_${Date.now() + 1}`, role: 'mira', text: reply.mira_reply_text, copilot: reply },
      ]);
    }
  };

  const handleResetDemo = () => {
    const fresh = mockMiraAdapter.resetDemo();
    setSnapshot(fresh);
    setPendingWakeUp(null);
    setDeviceContext({ is_in_call: false, is_off_hours: false });
    setSelectedCaseId(fresh.risk_cases[0]?.id ?? null);
    setChatMessages([INITIAL_CHAT]);
    setLastBanner({ type: 'info', text: 'Đã khôi phục toàn bộ dữ liệu Demo về trạng thái chuẩn.' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900">
      <JudgeZeroFrictionBar
        personas={snapshot.personas}
        activePersonaId={activePersonaId}
        deviceContext={deviceContext}
        isBusy={isBusy}
        onSelectPersona={handleSelectPersona}
        onToggleInCall={() =>
          setDeviceContext((prev) => ({ ...prev, is_in_call: !prev.is_in_call }))
        }
        onToggleOffHours={() =>
          setDeviceContext((prev) => ({ ...prev, is_off_hours: !prev.is_off_hours }))
        }
        onRunScenario={handleRunScenario}
        onResetDemo={handleResetDemo}
      />

      {/* Responsive Tab Switcher cho màn hình < 1280px (NFR-07) */}
      <div className="mx-auto mt-3 flex w-full max-w-[1600px] px-4 xl:hidden">
        <div className="grid w-full grid-cols-2 rounded-xl border border-slate-200 bg-white p-1 text-xs font-bold shadow-xs">
          <button
            type="button"
            onClick={() => setMobilePane('app')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-lg py-2 cursor-pointer',
              mobilePane === 'app' ? 'bg-[#A50064] text-white' : 'text-slate-600'
            )}
          >
            <Smartphone className="size-3.5" />
            <span>App MoMo & MIRA</span>
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('workspace')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-lg py-2 cursor-pointer',
              mobilePane === 'workspace' ? 'bg-slate-900 text-white' : 'text-slate-600'
            )}
          >
            <Monitor className="size-3.5" />
            <span>MIRA Guard Workspace</span>
          </button>
        </div>
      </div>

      {/* Dual-View Split-Screen (>= 1280px) */}
      <main className="mx-auto grid w-full max-w-[1600px] flex-1 grid-cols-1 gap-6 p-4 xl:grid-cols-12">
        <div
          className={cn(
            'xl:col-span-5 xl:block',
            mobilePane === 'app' ? 'block' : 'hidden'
          )}
        >
          <MomoPhoneShell
            persona={activePersona}
            budgets={activeBudgets}
            transactions={snapshot.transactions}
            latestResolvedCase={latestResolvedCase}
            deviceContext={deviceContext}
            chatMessages={chatMessages}
            activeTab={appTab}
            transferForm={transferForm}
            pendingWakeUp={pendingWakeUp}
            lastBanner={lastBanner}
            isBusy={isBusy}
            onTabChange={setAppTab}
            onTransferFormChange={setTransferForm}
            onSendChat={handleSendChat}
            onConfirmPaymentDraft={handleConfirmPaymentDraft}
            onReportPhishing={handleReportPhishing}
            onSubmitTransfer={() => {
              const numericAmount = Number(transferForm.amount);
              if (!numericAmount || numericAmount < 1000) {
                setLastBanner({ type: 'danger', text: 'Số tiền chuyển tối thiểu là 1.000đ.' });
                return;
              }
              handleEvaluateTransfer({
                persona_id: activePersonaId,
                recipient_name: transferForm.recipient_name || 'Người nhận mới',
                recipient_account: transferForm.recipient_account || '9988776655',
                amount: numericAmount,
                category: transferForm.category,
                message: transferForm.message || 'Chuyển tiền MoMo',
                ctx: deviceContext,
              });
            }}
            onResolveWakeUp={handleResolveWakeUp}
          />
        </div>

        <div
          className={cn(
            'xl:col-span-7 xl:block',
            mobilePane === 'workspace' ? 'block' : 'hidden'
          )}
        >
          <MiraGuardWorkspace
            riskCases={snapshot.risk_cases}
            selectedCaseId={selectedCaseId}
            metrics={snapshot.metrics}
            isBusy={isBusy}
            onSelectCase={setSelectedCaseId}
            onDecision={handleOpsDecision}
          />
        </div>
      </main>
    </div>
  );
}
