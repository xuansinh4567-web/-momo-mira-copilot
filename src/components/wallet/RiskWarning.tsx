'use client';

import React, { useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  CircleDot,
  Clock3,
  Lightbulb,
  Lock,
  PhoneCall,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
  XCircle,
} from 'lucide-react';
import type {
  DossierFact,
  RiskExplanation,
  RiskGroup,
  RiskLight,
  SignalTone,
} from '@/lib/risk-engine';
import { cn, formatVnd } from '@/lib/utils';

/* -------------------------------------------------------------------------- */
/* Bảng màu theo đèn rủi ro                                                    */
/* -------------------------------------------------------------------------- */

const LIGHT_STYLE: Record<
  RiskLight,
  { label: string; ring: string; soft: string; text: string; solid: string; Icon: typeof ShieldCheck }
> = {
  safe: {
    label: 'An toàn',
    ring: 'border-emerald-200',
    soft: 'bg-emerald-50',
    text: 'text-emerald-800',
    solid: 'bg-emerald-500',
    Icon: ShieldCheck,
  },
  notice: {
    label: 'Lưu ý',
    ring: 'border-sky-200',
    soft: 'bg-sky-50',
    text: 'text-sky-800',
    solid: 'bg-sky-500',
    Icon: ShieldCheck,
  },
  warning: {
    label: 'Cần kiểm tra',
    ring: 'border-amber-300',
    soft: 'bg-amber-50',
    text: 'text-amber-900',
    solid: 'bg-amber-500',
    Icon: ShieldAlert,
  },
  danger: {
    label: 'Nguy hiểm',
    ring: 'border-rose-300',
    soft: 'bg-rose-50',
    text: 'text-rose-800',
    solid: 'bg-rose-600',
    Icon: ShieldAlert,
  },
  blocked: {
    label: 'Đã chặn',
    ring: 'border-rose-400',
    soft: 'bg-rose-50',
    text: 'text-rose-900',
    solid: 'bg-rose-700',
    Icon: ShieldBan,
  },
};

const TONE_TEXT: Record<SignalTone, string> = {
  bad: 'text-rose-700',
  warn: 'text-amber-700',
  good: 'text-emerald-700',
  neutral: 'text-slate-600',
};

const TONE_CHIP: Record<SignalTone, string> = {
  bad: 'bg-rose-100 text-rose-700 ring-rose-200',
  warn: 'bg-amber-100 text-amber-800 ring-amber-200',
  good: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
  neutral: 'bg-slate-100 text-slate-600 ring-slate-200',
};

const GROUP_ICON: Record<RiskGroup['key'], typeof UserRound> = {
  receiver: UserRound,
  context: PhoneCall,
  amount: Banknote,
};

function ToneIcon({ tone, className }: { tone: SignalTone; className?: string }) {
  const cls = cn('size-3.5 shrink-0', TONE_TEXT[tone], className);
  if (tone === 'bad') return <XCircle className={cls} />;
  if (tone === 'warn') return <CircleAlert className={cls} />;
  if (tone === 'good') return <CircleCheck className={cls} />;
  return <CircleDot className={cls} />;
}

/* -------------------------------------------------------------------------- */
/* 1. Thẻ tóm tắt rủi ro trên màn Xác nhận (bấm để xem hồ sơ người nhận)       */
/* -------------------------------------------------------------------------- */

export function RiskSummaryCard({
  explanation,
  onOpenDetail,
}: {
  explanation: RiskExplanation;
  onOpenDetail: () => void;
}) {
  const style = LIGHT_STYLE[explanation.light];
  const isRisky =
    explanation.light === 'warning' || explanation.light === 'danger' || explanation.light === 'blocked';
  const reasons = explanation.topReasons.slice(0, 2);
  const positive = explanation.groups.flatMap((g) => g.signals).find((s) => s.tone === 'good');

  return (
    <button
      type="button"
      onClick={onOpenDetail}
      className={cn(
        'group w-full rounded-xl border px-3 py-2.5 text-left transition hover:shadow-sm cursor-pointer',
        isRisky && 'mira-alert-in',
        style.ring,
        style.soft
      )}
    >
      <div className="flex items-start gap-2">
        <span
          className={cn(
            'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-white',
            isRisky && 'mira-pulse-ring',
            style.solid
          )}
        >
          <style.Icon className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wide text-slate-500">
            <Sparkles className="size-3 text-[#A50064]" /> MIRA · {style.label}
          </p>
          <p className={cn('text-[12px] font-extrabold leading-snug', style.text)}>
            {explanation.headline}
          </p>
        </div>
      </div>

      {(isRisky || explanation.light === 'notice') && reasons.length > 0 ? (
        <ul className="mt-1.5 flex flex-col gap-1 pl-8">
          {reasons.map((r) => (
            <li key={r.text} className="flex gap-1.5 text-[10.5px] leading-snug text-slate-700">
              <ToneIcon tone={r.tone} className="mt-px size-3" />
              <span>{r.text}</span>
            </li>
          ))}
        </ul>
      ) : (
        positive && (
          <p className="mt-1 flex gap-1.5 pl-8 text-[10.5px] leading-snug text-slate-600">
            <ToneIcon tone="good" className="mt-px size-3" />
            {positive.text}
          </p>
        )
      )}

      <p className="mt-1.5 flex items-center gap-0.5 pl-8 text-[10.5px] font-bold text-[#A50064] group-hover:underline">
        Xem hồ sơ tài khoản nhận <ChevronRight className="size-3.5" />
      </p>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Hồ sơ chi tiết (lớp 2 của popup)                                         */
/* -------------------------------------------------------------------------- */

function FactTile({ fact }: { fact: DossierFact }) {
  return (
    <div className="rounded-lg bg-white px-2 py-1.5 ring-1 ring-slate-200">
      <span className="block text-[9.5px] text-slate-500">{fact.label}</span>
      <span className={cn('text-[11px] font-extrabold', TONE_TEXT[fact.tone])}>{fact.value}</span>
    </div>
  );
}

function ReceiverDossierCard({ explanation }: { explanation: RiskExplanation }) {
  const d = explanation.receiver;
  const initials = d.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  return (
    <section className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
        Hồ sơ người nhận
      </p>
      <div className="mt-2 flex items-center gap-2.5">
        <span
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold',
            d.badge.tone === 'bad'
              ? 'bg-rose-100 text-rose-700'
              : d.badge.tone === 'good'
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-slate-200 text-slate-700'
          )}
        >
          {initials || '?'}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-extrabold text-slate-900">{d.name}</p>
          <p className="truncate text-[10.5px] text-slate-500">
            {d.bank} · {d.account}
          </p>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ring-1',
            TONE_CHIP[d.badge.tone]
          )}
        >
          {d.badge.label}
        </span>
      </div>

      <div className="mt-2 flex flex-col gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[10.5px] ring-1 ring-slate-200">
        {d.claimedLabel && (
          <p className="text-slate-500">
            Bạn ghi: <span className="font-bold text-slate-800">&quot;{d.claimedLabel}&quot;</span>
          </p>
        )}
        <p className="font-semibold text-slate-600">{d.relationship}</p>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-1.5">
        {d.facts.map((fact) => (
          <FactTile key={fact.label} fact={fact} />
        ))}
      </div>

      {d.events.length > 0 && (
        <div className="mt-2.5">
          <p className="text-[10px] font-bold text-slate-500">Hoạt động gần đây của tài khoản</p>
          <ol className="mt-1.5 flex flex-col gap-1.5 border-l-2 border-slate-200 pl-2.5">
            {d.events.map((ev) => (
              <li key={`${ev.when}-${ev.text}`} className="relative">
                <span
                  className={cn(
                    'absolute -left-[15px] top-1 size-2 rounded-full ring-2 ring-slate-50',
                    ev.tone === 'bad'
                      ? 'bg-rose-500'
                      : ev.tone === 'warn'
                        ? 'bg-amber-500'
                        : ev.tone === 'good'
                          ? 'bg-emerald-500'
                          : 'bg-slate-400'
                  )}
                />
                <span className="flex items-center gap-1 text-[9.5px] font-bold text-slate-400">
                  <Clock3 className="size-2.5" /> {ev.when}
                </span>
                <span className="block text-[10.5px] leading-snug text-slate-700">{ev.text}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {d.dataNote && <p className="mt-2 text-[9.5px] italic text-slate-400">{d.dataNote}</p>}
    </section>
  );
}

function SignalGroupList({
  groups,
  title = 'Vì sao MIRA cảnh báo',
}: {
  groups: RiskGroup[];
  title?: string;
}) {
  return (
    <section className="flex flex-col gap-2">
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">{title}</p>
      {groups.map((group) => {
        const Icon = GROUP_ICON[group.key];
        return (
          <div key={group.key} className="rounded-xl border border-slate-200 bg-white p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[11px] font-extrabold text-slate-800">
                <Icon className="size-3.5 text-slate-500" /> {group.title}
                <span className="font-medium text-slate-400">· {group.question}</span>
              </span>
              <ToneIcon tone={group.status} />
            </div>
            <ul className="mt-1.5 flex flex-col gap-1">
              {group.signals.map((signal) => (
                <li key={signal.text} className="flex gap-1.5">
                  <ToneIcon tone={signal.tone} className="mt-px" />
                  <span className="text-[10.5px] leading-snug text-slate-700">
                    <span className="font-semibold">{signal.text}</span>
                    {signal.detail && (
                      <span className="block text-[9.5px] text-slate-500">{signal.detail}</span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

/** Nội dung hồ sơ đầy đủ: dùng chung cho lớp chi tiết của popup và màn hồ sơ trên màn Xác nhận. */
function RiskDetailContent({
  explanation,
  onlyReceiver = false,
}: {
  explanation: RiskExplanation;
  onlyReceiver?: boolean;
}) {
  return (
    <>
      <ReceiverDossierCard explanation={explanation} />
      <SignalGroupList
        groups={
          onlyReceiver
            ? explanation.groups.filter((g) => g.key === 'receiver')
            : explanation.groups
        }
        title={explanation.light === 'safe' ? 'MIRA đã kiểm tra những gì' : undefined}
      />
      {explanation.scamPattern && (
        <section className="rounded-2xl border border-[#F5C2DD] bg-[#FDF0F7] p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-[#A50064]">
            <Lightbulb className="size-3.5" /> {explanation.scamPattern.title}
          </p>
          <p className="mt-1 text-[10.5px] leading-relaxed text-slate-700">
            {explanation.scamPattern.tip}
          </p>
        </section>
      )}
      {explanation.engineEvidence.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-3">
          <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
            Bằng chứng từ MIRA (điểm {explanation.score}/100)
          </p>
          <ul className="mt-1.5 flex flex-col gap-1 text-[10.5px] leading-snug text-slate-700">
            {explanation.engineEvidence.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/**
 * Màn hồ sơ tài khoản nhận mở từ thẻ tóm tắt trên màn Xác nhận.
 * Khác popup cảnh báo: đây là màn xem thông tin, người dùng tự mở nên đóng được bằng X hoặc bấm nền.
 */
export function RiskDetailSheet({
  explanation,
  onClose,
}: {
  explanation: RiskExplanation;
  onClose: () => void;
}) {
  const [closing, setClosing] = useState(false);
  const style = LIGHT_STYLE[explanation.light];

  const handleClose = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(() => {
      onClose();
    }, 185);
  };

  return (
    <div
      className={cn(
        'absolute inset-0 z-[55] flex flex-col justify-end bg-slate-950/60 pt-16 backdrop-blur-[2px]',
        closing ? 'mira-backdrop-out pointer-events-none' : 'mira-backdrop-in'
      )}
      role="dialog"
      aria-modal="true"
      aria-labelledby="mira-detail-title"
    >
      <button
        type="button"
        aria-label="Đóng hồ sơ"
        onClick={handleClose}
        className="min-h-6 flex-1 cursor-default"
      />
      <div
        className={cn(
          'flex max-h-[88%] flex-col overflow-hidden rounded-t-[26px] bg-[#F5F6FA] shadow-2xl',
          closing ? 'mira-sheet-out' : 'mira-sheet-in'
        )}
      >
        <div className="flex flex-col border-b border-slate-100 bg-white">
          <div className="flex justify-center pt-2">
            <span className="h-1 w-9 rounded-full bg-slate-200" aria-hidden="true" />
          </div>
          <div className="flex items-center gap-2.5 px-4 pb-3 pt-2">
            <span
              className={cn(
                'flex size-8 shrink-0 items-center justify-center rounded-full text-white',
                style.solid
              )}
            >
              <style.Icon className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 id="mira-detail-title" className="text-sm font-extrabold text-slate-900">
                Hồ sơ tài khoản nhận
              </h3>
              <p className={cn('truncate text-[11px] font-semibold', style.text)}>
                {explanation.headline}
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Đóng"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 cursor-pointer"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
        <div className="no-scrollbar flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3.5">
          <RiskDetailContent explanation={explanation} />
          <button
            type="button"
            onClick={handleClose}
            className="w-full rounded-2xl bg-slate-900 py-3 text-xs font-extrabold text-white transition active:scale-[0.98] hover:bg-slate-800 cursor-pointer"
          >
            Đã hiểu, quay lại
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Popup cảnh báo chặn giữa màn hình                                        */
/* -------------------------------------------------------------------------- */

type PopupLayer = 'summary' | 'detail' | 'challenge';

function topReasons(explanation: RiskExplanation, onlyReceiver: boolean) {
  if (!onlyReceiver) return explanation.topReasons;
  // Popup sớm chỉ nói về người nhận
  return (explanation.groups.find((g) => g.key === 'receiver')?.signals ?? [])
    .filter((s) => s.tone === 'bad' || s.tone === 'warn')
    .sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'bad' ? -1 : 1))
    .slice(0, 3);
}

function topFacts(explanation: RiskExplanation): DossierFact[] {
  const facts = explanation.receiver.facts;
  const risky = facts.filter((f) => f.tone === 'bad' || f.tone === 'warn');
  const others = facts.filter((f) => !risky.includes(f));
  // Ưu tiên số liệu đáng ngại, nhưng luôn hiện ít nhất 2 ô cho thẻ khỏi trống
  return [...risky, ...others].slice(0, Math.max(2, Math.min(3, risky.length)));
}

const SAFE_BUTTON =
  'flex w-full items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 py-3.5 text-[13px] font-extrabold text-white shadow-sm hover:bg-emerald-700 cursor-pointer';

export function RiskPopup({
  variant,
  explanation,
  amount,
  countdown,
  onCancelFlow,
  onChangeRecipient,
  onDismissEarly,
  onReport,
  onProceed,
  onChallengeAnswer,
}: {
  /** early: bật ngay khi nhập STK xấu · final: bật khi bấm Xác nhận chuyển */
  variant: 'early' | 'final';
  explanation: RiskExplanation;
  amount: number;
  countdown: number;
  onCancelFlow: () => void;
  onChangeRecipient: () => void;
  onDismissEarly: () => void;
  /** Hủy giao dịch và gửi báo cáo lừa đảo cho cộng đồng MoMo. */
  onReport: () => void;
  onProceed: () => void;
  onChallengeAnswer: (pressured: boolean) => void;
}) {
  const [layer, setLayer] = useState<PopupLayer>('summary');
  const [acknowledged, setAcknowledged] = useState(false);

  const isEarly = variant === 'early';
  const receiverBlocked = explanation.receiverBlocked;
  const isBlocked = explanation.light === 'blocked' || (isEarly && receiverBlocked);
  const light: RiskLight = isBlocked ? 'blocked' : isEarly ? 'danger' : explanation.light;
  const style = LIGHT_STYLE[light];
  const alert = isEarly ? explanation.receiverAlert : null;
  const headline = alert?.headline ?? explanation.headline;
  const subline = alert?.subline ?? explanation.subline;
  const reasons = topReasons(explanation, isEarly);
  const facts = topFacts(explanation);
  const canProceed = acknowledged && countdown <= 0;
  const d = explanation.receiver;
  const showTimer = !isBlocked && !isEarly && layer !== 'challenge';

  const handleProceed = () => {
    if (!canProceed) return;
    if (explanation.light === 'danger') {
      setLayer('challenge');
      return;
    }
    onProceed();
  };

  return (
    <div
      className="mira-backdrop-in absolute inset-0 z-[60] flex flex-col justify-end bg-slate-950/70 px-3 pb-6 pt-14 backdrop-blur-[3px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="mira-alert-title"
    >
      <div className="mira-alert-in flex max-h-full flex-col overflow-hidden rounded-[26px] bg-white shadow-2xl ring-1 ring-black/5">
        {/* Dải màu trên cùng */}
        <div className={cn('flex items-center gap-2.5 px-4 pb-3 pt-4', style.soft)}>
          <span
            className={cn(
              'mira-pulse-ring flex size-11 shrink-0 items-center justify-center rounded-full text-white',
              style.solid
            )}
          >
            <style.Icon className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
              <Sparkles className="size-3 text-[#A50064]" />
              {isEarly ? 'MIRA kiểm tra người nhận' : 'MIRA cảnh báo'}
            </p>
            <h3
              id="mira-alert-title"
              className={cn('text-[15px] font-extrabold leading-snug', style.text)}
            >
              {layer === 'challenge' ? 'Một câu hỏi trước khi chuyển' : headline}
            </h3>
          </div>
          {showTimer && (
            <span className="flex shrink-0 items-center gap-0.5 self-start rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200">
              <Clock3 className="size-3" />
              {countdown > 0 ? `${countdown}s` : 'OK'}
            </span>
          )}
        </div>

        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {layer === 'summary' && (
            <div key="summary" className="mira-step-in flex flex-col gap-3">
              <p className="text-[11.5px] leading-relaxed text-slate-700">{subline}</p>

              {/* Thẻ người nhận rút gọn */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-2.5">
                <div className="flex items-center gap-2">
                  <UserRound className="size-4 shrink-0 text-slate-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-extrabold text-slate-900">{d.name}</p>
                    <p className="truncate text-[10px] text-slate-500">
                      {d.bank} · {d.account}
                    </p>
                    {d.claimedLabel && d.claimedLabel.toUpperCase() !== d.name && (
                      <p className="truncate text-[10px] text-slate-500">
                        Bạn ghi: <span className="font-semibold text-slate-700">&quot;{d.claimedLabel}&quot;</span>
                      </p>
                    )}
                  </div>
                  <span
                    className={cn(
                      'shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold ring-1',
                      TONE_CHIP[d.badge.tone]
                    )}
                  >
                    {d.badge.label}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-3 gap-1.5">
                  {facts.map((fact) => (
                    <div
                      key={fact.label}
                      className="rounded-lg bg-white px-1.5 py-1 text-center ring-1 ring-slate-200"
                    >
                      <span className="block truncate text-[9px] text-slate-500">{fact.label}</span>
                      <span
                        className={cn('block truncate text-[11px] font-extrabold', TONE_TEXT[fact.tone])}
                      >
                        {fact.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tối đa 3 lý do */}
              {reasons.length > 0 && (
                <ul className="flex flex-col gap-1.5">
                  {reasons.map((r) => (
                    <li key={r.text} className="flex gap-1.5 text-[11px] leading-snug text-slate-800">
                      <ToneIcon tone={r.tone} className="mt-px" />
                      <span className="font-semibold">{r.text}</span>
                    </li>
                  ))}
                </ul>
              )}

              {explanation.scamPattern && !isEarly && (
                <p className="flex gap-1.5 rounded-xl bg-[#FDF0F7] px-2.5 py-2 text-[10.5px] leading-snug text-[#7a0049]">
                  <Lightbulb className="mt-px size-3.5 shrink-0" />
                  {explanation.scamPattern.tip}
                </p>
              )}

              <button
                type="button"
                onClick={() => setLayer('detail')}
                className="flex items-center justify-center gap-1 text-[11px] font-bold text-[#A50064] hover:underline cursor-pointer"
              >
                Xem hồ sơ chi tiết của người nhận <ChevronRight className="size-3.5" />
              </button>
            </div>
          )}

          {layer === 'detail' && (
            <div key="detail" className="mira-step-in flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setLayer('summary')}
                className="flex items-center gap-1 self-start text-[11px] font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ChevronLeft className="size-3.5" /> Quay lại cảnh báo
              </button>
              <RiskDetailContent explanation={explanation} onlyReceiver={isEarly} />
            </div>
          )}

          {layer === 'challenge' && (
            <div key="challenge" className="mira-step-in flex flex-col gap-3">
              <p className="text-[11.5px] leading-relaxed text-slate-600">
                Bạn sắp chuyển{' '}
                <span className="font-extrabold text-slate-900">{formatVnd(amount)}</span> cho{' '}
                <span className="font-bold text-slate-900">{d.name}</span>. Hãy trả lời thật lòng,
                MIRA chỉ muốn bảo vệ bạn.
              </p>
              <p className="rounded-2xl bg-amber-50 px-3 py-3 text-[13px] font-extrabold leading-snug text-amber-950 ring-1 ring-amber-200">
                {explanation.challengeQuestion}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChallengeAnswer(true)}
                  className="rounded-2xl bg-rose-600 py-3 text-xs font-extrabold text-white hover:bg-rose-700 cursor-pointer"
                >
                  Có
                </button>
                <button
                  type="button"
                  onClick={() => onChallengeAnswer(false)}
                  className="rounded-2xl border border-slate-300 bg-white py-3 text-xs font-extrabold text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  Không
                </button>
              </div>
              <p className="text-[10px] leading-snug text-slate-500">
                Nếu bạn chọn &quot;Có&quot;, MIRA sẽ hủy giao dịch và báo cáo tài khoản này để bảo vệ
                người dùng khác.
              </p>
            </div>
          )}
        </div>

        {/* Hành động: nút an toàn luôn nằm dưới cùng, đúng chỗ nút Xác nhận vừa bấm */}
        {layer !== 'challenge' && (
          <div className="flex flex-col gap-2 border-t border-slate-100 px-4 pb-4 pt-3">
            {isEarly ? (
              <>
                {!isBlocked && (
                  <button
                    type="button"
                    onClick={onDismissEarly}
                    className="text-[10.5px] font-semibold text-slate-400 underline-offset-2 hover:text-slate-600 hover:underline cursor-pointer"
                  >
                    Tôi biết rõ người này, vẫn tiếp tục nhập
                  </button>
                )}
                <button
                  type="button"
                  onClick={onChangeRecipient}
                  className="w-full rounded-2xl border border-slate-200 bg-white py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Nhập tài khoản khác
                </button>
                <button type="button" onClick={onCancelFlow} className={SAFE_BUTTON}>
                  <CheckCircle2 className="size-4" /> Không chuyển nữa
                </button>
              </>
            ) : isBlocked ? (
              <button type="button" onClick={onCancelFlow} className={SAFE_BUTTON}>
                <CheckCircle2 className="size-4" /> Đã hiểu, quay về ví
              </button>
            ) : (
              <>
                <label className="flex cursor-pointer items-start gap-2 text-[10px] leading-snug text-slate-500">
                  <input
                    type="checkbox"
                    checked={acknowledged}
                    onChange={(e) => setAcknowledged(e.target.checked)}
                    className="mt-px size-3.5 accent-[#A50064]"
                  />
                  Tôi đã đọc cảnh báo, biết rõ người nhận và không ai hối thúc tôi chuyển khoản này.
                </label>
                <button
                  type="button"
                  disabled={!canProceed}
                  onClick={handleProceed}
                  className={cn(
                    'flex items-center justify-center gap-1 text-[10.5px] font-semibold transition',
                    canProceed
                      ? 'cursor-pointer text-slate-600 underline underline-offset-2 hover:text-slate-900'
                      : 'cursor-not-allowed text-slate-300'
                  )}
                >
                  {countdown > 0 ? (
                    <>
                      <Lock className="size-3" /> Vẫn chuyển (mở sau {countdown}s)
                    </>
                  ) : !acknowledged ? (
                    <>
                      <Lock className="size-3" /> Vẫn chuyển (tích ô xác nhận trước)
                    </>
                  ) : (
                    'Tôi hiểu rủi ro, vẫn chuyển'
                  )}
                </button>
                <button
                  type="button"
                  onClick={onReport}
                  className="w-full rounded-2xl border border-rose-300 bg-rose-50 py-2.5 text-xs font-bold text-rose-800 hover:bg-rose-100 cursor-pointer"
                >
                  Hủy &amp; báo cáo tài khoản lừa đảo
                </button>
                <button type="button" onClick={onCancelFlow} className={SAFE_BUTTON}>
                  <CheckCircle2 className="size-4" /> Không chuyển nữa
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
