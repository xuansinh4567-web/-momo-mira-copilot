'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, ShieldCheck, XCircle } from 'lucide-react';
import { RiskEvaluateResponse } from '@/types/mira';
import { cn } from '@/lib/utils';

interface WakeUpPromptModalProps {
  pendingWakeUp: RiskEvaluateResponse;
  isBusy: boolean;
  onResolveWakeUp: (
    choice: 'CANCEL' | 'PROCEED_SAFE_CONFIRM' | 'ESCALATE_OR_COERCED',
    answers?: Record<number, 'YES' | 'NO'>
  ) => void;
}

export function WakeUpPromptModal({
  pendingWakeUp,
  isBusy,
  onResolveWakeUp,
}: WakeUpPromptModalProps) {
  const [countdown, setCountdown] = useState(30);
  const [answers, setAnswers] = useState<Record<number, 'YES' | 'NO'>>({});

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const intervention = pendingWakeUp.user_intervention;
  if (!intervention) return null;

  return (
    <div className="absolute inset-0 z-20 flex flex-col justify-between bg-slate-950/95 p-4 text-white">
      <div className="flex flex-col gap-3 overflow-y-auto">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-bold">
            <AlertTriangle className="size-3.5" /> MIRA CẢNH TỈNH KHẨN CẤP
          </span>
          <span className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-xs font-bold text-amber-300">
            {countdown}s
          </span>
        </div>

        <h3 className="text-sm font-extrabold leading-snug text-rose-200">
          {intervention.headline}
        </h3>
        <p className="text-xs leading-relaxed text-slate-300">
          {intervention.empathy_explanation}
        </p>

        {/* Điểm 3 Trụ cột */}
        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-white/10 p-2.5 text-center text-[10px]">
          <div>
            <span className="block text-slate-400">Người gửi</span>
            <span className="text-xs font-bold text-amber-300">
              +{pendingWakeUp.pillar_scores.sender}đ
            </span>
          </div>
          <div>
            <span className="block text-slate-400">Ngữ cảnh</span>
            <span className="text-xs font-bold text-rose-300">
              +{pendingWakeUp.pillar_scores.context}đ
            </span>
          </div>
          <div>
            <span className="block text-slate-400">Người nhận</span>
            <span className="text-xs font-bold text-rose-400">
              {pendingWakeUp.pillar_scores.receiver >= 0 ? '+' : ''}
              {pendingWakeUp.pillar_scores.receiver}đ
            </span>
          </div>
        </div>

        {/* Câu hỏi chẩn đoán */}
        <div className="flex flex-col gap-2">
          {intervention.reflection_questions.map((q, idx) => (
            <div key={idx} className="rounded-xl border border-white/15 bg-white/5 p-2.5 text-xs">
              <p className="leading-snug text-slate-100">{q}</p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setAnswers((prev) => ({ ...prev, [idx]: 'YES' }))}
                  className={cn(
                    'flex-1 rounded-lg py-1 text-[11px] font-semibold cursor-pointer',
                    answers[idx] === 'YES'
                      ? 'bg-rose-600 text-white'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  )}
                >
                  Có, đúng vậy
                </button>
                <button
                  type="button"
                  onClick={() => setAnswers((prev) => ({ ...prev, [idx]: 'NO' }))}
                  className={cn(
                    'flex-1 rounded-lg py-1 text-[11px] font-semibold cursor-pointer',
                    answers[idx] === 'NO'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  )}
                >
                  Không phải
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex flex-col gap-2 border-t border-white/10 pt-3">
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onResolveWakeUp('CANCEL', answers)}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-500 cursor-pointer"
        >
          <ShieldCheck className="size-4" />
          <span>Dừng lại & Hủy giao dịch ngay (An toàn)</span>
        </button>
        <button
          type="button"
          disabled={isBusy}
          onClick={() =>
            onResolveWakeUp(
              Object.values(answers).includes('YES') || pendingWakeUp.pillar_scores.total >= 80
                ? 'ESCALATE_OR_COERCED'
                : 'PROCEED_SAFE_CONFIRM',
              answers
            )
          }
          className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/60 py-2 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-900/60 cursor-pointer"
        >
          <XCircle className="size-3.5" />
          <span>Vẫn tiếp tục (Chuyển An ninh MoMo xác minh)</span>
        </button>
      </div>
    </div>
  );
}
