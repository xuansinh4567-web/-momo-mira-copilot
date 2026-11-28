'use client';

import React from 'react';
import {
  PhoneCall,
  Moon,
  RotateCcw,
  Sparkles,
  ShoppingBag,
  ShieldAlert,
  Link2,
} from 'lucide-react';
import { DeviceContext, Persona, PersonaId, ScenarioId } from '@/types/mira';
import { cn } from '@/lib/utils';

interface JudgeZeroFrictionBarProps {
  personas: Record<PersonaId, Persona>;
  activePersonaId: PersonaId;
  deviceContext: DeviceContext;
  isBusy: boolean;
  onSelectPersona: (id: PersonaId) => void;
  onToggleInCall: () => void;
  onToggleOffHours: () => void;
  onRunScenario: (scenarioId: ScenarioId) => void;
  onResetDemo: () => void;
}

const PERSONA_ORDER: PersonaId[] = ['minh_sv', 'lan_tieuthuong', 'hoang_vp'];

const SCENARIO_BUTTONS: {
  id: ScenarioId;
  label: string;
  tone: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'SCENARIO_AGENTIC_PAYMENT',
    label: '1. Minh: Chuyển 200k & Ngân sách',
    tone: 'border-pink-300 bg-pink-50 text-pink-900 hover:bg-pink-100',
    icon: Sparkles,
  },
  {
    id: 'SCENARIO_SECONDHAND_SAFE',
    label: '2. Hoàng: Mua đồ 2nd-hand 6tr (Thật)',
    tone: 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100',
    icon: ShoppingBag,
  },
  {
    id: 'SCENARIO_FAKE_POLICE_15M',
    label: '3. Cô Lan: Giả Công an lừa 15tr',
    tone: 'border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100',
    icon: ShieldAlert,
  },
  {
    id: 'SCENARIO_PHISHING_SMS',
    label: '4. Quét SMS Phishing Sinh trắc',
    tone: 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100',
    icon: Link2,
  },
];

export function JudgeZeroFrictionBar({
  personas,
  activePersonaId,
  deviceContext,
  isBusy,
  onSelectPersona,
  onToggleInCall,
  onToggleOffHours,
  onRunScenario,
  onResetDemo,
}: JudgeZeroFrictionBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur px-4 py-2.5 shadow-sm">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-2">
        {/* Hàng 1: Thương hiệu + Chọn 3 Persona + Công tắc Ngữ cảnh Thiết bị + Reset */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#A50064] px-2.5 py-1 text-xs font-bold tracking-wide text-white">
              MoMo MIRA
            </span>
            <span className="hidden text-xs font-medium text-slate-600 sm:inline">
              Dual-View Judge Sandbox · Không cần đăng nhập
            </span>
          </div>

          {/* Persona Switcher (3 hồ sơ 30 ngày) */}
          <div className="flex flex-wrap items-center gap-1.5">
            {PERSONA_ORDER.map((id) => {
              const p = personas[id];
              const active = id === activePersonaId;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => onSelectPersona(id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer disabled:opacity-50',
                    active
                      ? 'border-[#A50064] bg-[#A50064] text-white shadow-sm'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  )}
                >
                  <span>{p.avatar_emoji}</span>
                  <span>{p.short_label}</span>
                </button>
              );
            })}
          </div>

          {/* Device Context Toggles + Reset */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={isBusy}
              onClick={onToggleInCall}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition cursor-pointer disabled:opacity-50',
                deviceContext.is_in_call
                  ? 'border-rose-500 bg-rose-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              )}
            >
              <PhoneCall className="size-3.5" />
              <span>{deviceContext.is_in_call ? 'Đang nghe ĐT: BẬT' : 'Đang nghe ĐT'}</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={onToggleOffHours}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition cursor-pointer disabled:opacity-50',
                deviceContext.is_off_hours
                  ? 'border-indigo-500 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              )}
            >
              <Moon className="size-3.5" />
              <span>{deviceContext.is_off_hours ? 'Giả lập 02:15 AM: BẬT' : 'Giả lập 02:15 AM'}</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={onResetDemo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="size-3.5" />
              <span>Reset Demo</span>
            </button>
          </div>
        </div>

        {/* Hàng 2: 4 Nút Chạy Kịch bản Mẫu 1-Click */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Kịch bản Test 1-Click:
          </span>
          {SCENARIO_BUTTONS.map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.id}
                type="button"
                disabled={isBusy}
                onClick={() => onRunScenario(btn.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition cursor-pointer disabled:opacity-50',
                  btn.tone
                )}
              >
                <Icon className="size-3.5" />
                <span>{btn.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
}
