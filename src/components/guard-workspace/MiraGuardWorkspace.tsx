'use client';

import React from 'react';
import {
  Shield,
  ShieldCheck,
  ShieldBan,
  AlertOctagon,
  Network,
  Clock,
  Activity,
  CheckCircle2,
  Ban,
} from 'lucide-react';
import { OpsDecision, RiskCase, WorkspaceMetrics } from '@/types/mira';
import { cn, formatVnd } from '@/lib/utils';

interface MiraGuardWorkspaceProps {
  riskCases: RiskCase[];
  selectedCaseId: string | null;
  metrics: WorkspaceMetrics;
  isBusy: boolean;
  onSelectCase: (id: string) => void;
  onDecision: (caseId: string, decision: Exclude<OpsDecision, 'WAITING'>) => void;
}

export function MiraGuardWorkspace({
  riskCases,
  selectedCaseId,
  metrics,
  isBusy,
  onSelectCase,
  onDecision,
}: MiraGuardWorkspaceProps) {
  const activeCase =
    riskCases.find((c) => c.id === selectedCaseId) ?? riskCases[0] ?? null;

  const waitingCount = riskCases.filter((c) => c.ops_decision === 'WAITING').length;

  return (
    <section className="flex h-[760px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 text-slate-100 shadow-xl">
      {/* Workspace Header + 4 KPI Metrics */}
      <div className="border-b border-slate-800 bg-slate-900/90 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-pink-600/20 text-pink-400">
              <Shield className="size-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-tight text-white">
                MIRA Guard Workspace
              </h2>
              <p className="text-[11px] text-slate-400">
                Trung tâm Vận hành Rủi ro & An ninh mạng Fintech (Fraud Ops / SecOps)
              </p>
            </div>
          </div>

          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold',
              waitingCount > 0
                ? 'bg-rose-500/20 text-rose-300 ring-1 ring-rose-500/40'
                : 'bg-emerald-500/20 text-emerald-300'
            )}
          >
            <Activity className="size-3" />
            {waitingCount > 0 ? `${waitingCount} ca khẩn đang chờ` : 'Hàng đợi an toàn'}
          </span>
        </div>

        {/* 4 Chỉ số theo Spec §10 */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-2.5">
            <span className="text-[10px] text-slate-400">Tiền đã bảo vệ</span>
            <p className="mt-0.5 text-sm font-extrabold text-emerald-400">
              {formatVnd(metrics.protected_funds_vnd)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-2.5">
            <span className="text-[10px] text-slate-400">Thời gian điều tra AI</span>
            <p className="mt-0.5 text-sm font-extrabold text-sky-400">
              ~{metrics.avg_triage_seconds}s
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-2.5">
            <span className="text-[10px] text-slate-400">STK Mule vô hiệu hóa</span>
            <p className="mt-0.5 text-sm font-extrabold text-rose-400">
              {metrics.neutralized_mules_count}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900 p-2.5">
            <span className="text-[10px] text-slate-400">Chặn nhầm giao dịch thật</span>
            <p className="mt-0.5 text-sm font-extrabold text-emerald-300">
              {metrics.false_positive_rate_percent}%
            </p>
          </div>
        </div>
      </div>

      {/* Body: Left Triage Queue + Right Case Detail */}
      <div className="grid flex-1 grid-cols-1 overflow-hidden md:grid-cols-12">
        {/* Live Triage Queue */}
        <aside className="flex flex-col border-b border-slate-800 bg-slate-900/40 md:col-span-5 md:border-b-0 md:border-r overflow-y-auto p-3 gap-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Live Triage Queue ({riskCases.length})
          </p>
          {riskCases.map((rc) => {
            const selected = rc.id === activeCase?.id;
            const isWaiting = rc.ops_decision === 'WAITING';
            return (
              <button
                key={rc.id}
                type="button"
                onClick={() => onSelectCase(rc.id)}
                className={cn(
                  'flex flex-col gap-1.5 rounded-xl border p-3 text-left transition cursor-pointer',
                  selected
                    ? 'border-pink-500 bg-slate-800/90 shadow-md'
                    : 'border-slate-800 bg-slate-900/70 hover:bg-slate-800/60'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[10px] font-bold',
                      isWaiting
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-slate-700 text-slate-300'
                    )}
                  >
                    {isWaiting ? '⏳ CHỜ XỬ LÝ' : rc.ops_decision}
                  </span>
                  <span className="font-mono text-xs font-extrabold text-rose-400">
                    {rc.risk_score}/100
                  </span>
                </div>
                <p className="text-xs font-bold text-white">{rc.persona_name}</p>
                <p className="line-clamp-1 text-[11px] text-slate-300">
                  {rc.scam_pattern_name}
                </p>
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>{rc.amount > 0 ? formatVnd(rc.amount) : 'Báo cáo Phishing'}</span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3" />
                    {new Date(rc.created_at).toLocaleTimeString('vi-VN', {
                      hour: '2-digit',
                      minute: '2-digit',
                      timeZone: 'Asia/Ho_Chi_Minh',
                    })}
                  </span>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Case Detail + 10s AI Brief + 1-Click Actions */}
        <div className="flex flex-col justify-between overflow-y-auto p-4 md:col-span-7">
          {activeCase ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-pink-400">
                    {activeCase.case_type === 'PHISHING_REPORT'
                      ? 'SecOps Phishing Intelligence'
                      : 'Fraud Ops Escrow Hold'}
                  </span>
                  <h3 className="text-base font-extrabold text-white">
                    {activeCase.scam_pattern_name}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Khách hàng: <strong className="text-slate-200">{activeCase.persona_name}</strong>{' '}
                    {activeCase.amount > 0 && (
                      <>
                        · Số tiền:{' '}
                        <strong className="text-rose-300">{formatVnd(activeCase.amount)}</strong>
                      </>
                    )}
                  </p>
                </div>
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-center">
                  <span className="block text-[10px] text-rose-300">Risk Score</span>
                  <span className="font-mono text-lg font-extrabold text-rose-400">
                    {activeCase.risk_score}
                  </span>
                </div>
              </div>

              {/* Tóm tắt Điều tra AI 3 dòng (RULE-15) */}
              <div className="rounded-xl border border-sky-500/30 bg-sky-950/30 p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  ✨ Tóm tắt Điều tra AI 3 dòng (Đọc trong 10 giây)
                </p>
                <div className="mt-2 flex flex-col gap-2 text-xs leading-relaxed text-slate-200">
                  <p>
                    <strong className="text-rose-300">1. Lệch chuẩn:</strong>{' '}
                    {activeCase.ops_summary_lines.line_1_anomaly}
                  </p>
                  <p>
                    <strong className="text-amber-300">2. Kịch bản nghi ngờ:</strong>{' '}
                    {activeCase.ops_summary_lines.line_2_scam_hypothesis}
                  </p>
                  <p>
                    <strong className="text-sky-300">3. Mạng lưới đích:</strong>{' '}
                    {activeCase.ops_summary_lines.line_3_network_intel}
                  </p>
                </div>
              </div>

              {/* 3-Pillar Score Breakdown */}
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-900 p-2.5 text-center text-xs">
                <div>
                  <span className="block text-[10px] text-slate-400">Trụ cột 1: Người gửi</span>
                  <span className="font-bold text-amber-300">
                    +{activeCase.pillar_scores.sender}đ
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">Trụ cột 2: Ngữ cảnh</span>
                  <span className="font-bold text-rose-300">
                    +{activeCase.pillar_scores.context}đ
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">Trụ cột 3: Người nhận</span>
                  <span className="font-bold text-rose-400">
                    +{activeCase.pillar_scores.receiver}đ
                  </span>
                </div>
              </div>

              {/* Mule Account Intel */}
              {activeCase.mule_intel_snapshot && (
                <div className="rounded-xl border border-rose-500/30 bg-slate-900 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-bold text-rose-300">
                      <Network className="size-3.5" /> Cảnh báo Tài khoản Trung gian (Mule)
                    </span>
                    <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                      {activeCase.mule_intel_snapshot.risk_status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-slate-300">
                    STK: <code className="font-bold text-white">{activeCase.mule_intel_snapshot.account_number}</code>{' '}
                    ({activeCase.mule_intel_snapshot.account_holder_name} ·{' '}
                    {activeCase.mule_intel_snapshot.bank_or_wallet_name})
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {activeCase.mule_intel_snapshot.notes}
                  </p>
                </div>
              )}

              {/* 1-Click Human-in-the-Loop Action Buttons (UC-006) */}
              <div className="mt-2 border-t border-slate-800 pt-3">
                {activeCase.ops_decision === 'WAITING' ? (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onDecision(activeCase.id, 'APPROVED')}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-600/20 px-3 py-2.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-600/30 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="size-4" />
                      <span>Duyệt cho qua</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onDecision(activeCase.id, 'BLOCKED_AND_REFUNDED')}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-amber-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-amber-500 cursor-pointer disabled:opacity-50"
                    >
                      <ShieldCheck className="size-4" />
                      <span>Chặn & Hoàn tiền</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => onDecision(activeCase.id, 'BLACKLISTED')}
                      className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-rose-500 cursor-pointer disabled:opacity-50"
                    >
                      <Ban className="size-4" />
                      <span>Chặn + Blacklist</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 p-3 text-xs text-slate-300">
                    {activeCase.ops_decision === 'APPROVED' ? (
                      <CheckCircle2 className="size-4 text-emerald-400" />
                    ) : (
                      <ShieldBan className="size-4 text-rose-400" />
                    )}
                    <span>
                      Ca cảnh báo này đã chốt xử lý:{' '}
                      <strong className="text-white">{activeCase.ops_decision}</strong> (đã đồng bộ
                      ngược về Ví khách hàng).
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-slate-500">
              <AlertOctagon className="size-8" />
              <p className="text-xs">Chưa có ca cảnh báo nào được chọn.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
