'use client';

import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export type MiraMascotBehavior = 'idle' | 'greeting' | 'look' | 'inspect' | 'note';

export const MIRA_GREETING_DURATION_MS = 4200;

export const MIRA_BEHAVIOR_CYCLE: ReadonlyArray<{
  behavior: Exclude<MiraMascotBehavior, 'greeting'>;
  durationMs: number;
}> = [
  { behavior: 'idle', durationMs: 2000 },
  { behavior: 'look', durationMs: 3600 },
  { behavior: 'idle', durationMs: 1800 },
  { behavior: 'inspect', durationMs: 5200 },
  { behavior: 'idle', durationMs: 1800 },
  { behavior: 'note', durationMs: 5200 },
];

const LOOK_ONLY_CYCLE: ReadonlyArray<{
  behavior: Exclude<MiraMascotBehavior, 'greeting'>;
  durationMs: number;
}> = [
  { behavior: 'idle', durationMs: 2600 },
  { behavior: 'look', durationMs: 3600 },
];

interface MiraOrbIconProps {
  size?: 'sm' | 'md' | 'lg';
  behavior?: MiraMascotBehavior | 'auto';
  autoMode?: 'full' | 'look-only';
  isActive?: boolean;
  className?: string;
}

/**
 * Hai cánh tay robot chữ nhật thẳng bo góc 3D mặc định (không khuỷu tay), cấu trúc 2 lớp tạo chiều sâu khối 3D.
 */
function GlassRectArm3D({
  size,
  side,
  className,
}: {
  size: 'md' | 'lg';
  side: 'left' | 'right';
  className?: string;
}) {
  const dims =
    size === 'lg' ? 'w-[9px] h-[22px] rounded-[4.5px]' : 'w-[7.5px] h-[17px] rounded-[3.8px]';
  return (
    <span
      className={cn('pointer-events-none relative block', dims, className)}
      style={{ transformStyle: 'preserve-3d' }}
    >
      {/* Lớp cạnh sau tạo chiều sâu khối hộp chữ nhật 3D */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute inset-0 border border-pink-300/65 bg-gradient-to-b from-pink-200/70 via-violet-200/60 to-sky-200/70',
          size === 'lg' ? 'rounded-[4.5px]' : 'rounded-[3.8px]'
        )}
        style={{
          transform: `translateZ(-3px) translateX(${side === 'left' ? '-1.5px' : '1.5px'})`,
        }}
      />
      {/* Mặt kính trước Liquid Glass 3D sáng trong suốt */}
      <span
        className={cn(
          'pointer-events-none relative flex size-full overflow-hidden bg-gradient-to-b from-white/90 via-pink-100/50 to-sky-100/55 backdrop-blur-[5px] ring-1 ring-inset ring-white/95',
          'shadow-[inset_1.5px_2px_4px_rgba(255,255,255,0.95),inset_-1.5px_-2px_4px_rgba(168,85,247,0.3),0_5px_10px_rgba(15,23,42,0.18)]',
          size === 'lg' ? 'rounded-[4.5px]' : 'rounded-[3.8px]'
        )}
        style={{ transform: 'translateZ(2.5px)' }}
      >
        <span className="pointer-events-none absolute left-[1.5px] top-[2px] h-[48%] w-[2px] rounded-full bg-white/95" />
      </span>
    </span>
  );
}

/**
 * Kính lúp gắn ở đầu bàn tay phải, hướng ra ngoài dọc theo cánh tay để khi xoay tay lên trước mắt tròng kính đặt đúng ngang mắt.
 */
function MagnifierProp({ size }: { size: 'md' | 'lg' }) {
  const lensSize = size === 'lg' ? 'size-[24px]' : 'size-[20px]';
  const handleDim = size === 'lg' ? 'h-[8px] w-[4px]' : 'h-[6px] w-[3.5px]';
  return (
    <span
      aria-hidden="true"
      className={cn(
        'mira-inspect-prop-draw pointer-events-none absolute flex flex-col items-center',
        size === 'lg' ? 'top-[13px] -left-[8px]' : 'top-[10px] -left-[6.5px]'
      )}
    >
      <span
        className={cn(
          '-mb-[1.5px] rounded-t-full bg-gradient-to-b from-slate-700 to-slate-900 ring-1 ring-white/50 shadow-xs',
          handleDim
        )}
      />
      <span
        className={cn(
          'relative flex items-center justify-center overflow-hidden rounded-full border-[2.5px] border-slate-800 bg-gradient-to-br from-cyan-100/60 via-white/35 to-pink-100/40 shadow-[0_4px_12px_rgba(56,189,248,0.45),inset_0_1px_4px_rgba(255,255,255,0.92)] backdrop-blur-[1px]',
          lensSize
        )}
      >
        <span className="mira-inspect-glint pointer-events-none absolute inset-y-0 w-[4px] bg-white/95 blur-[0.3px]" />
      </span>
    </span>
  );
}

/**
 * Quyển sổ cầm quay mặt chữ vào phía MIRA để chỉ MIRA thấy nội dung ghi chú;
 * người xem bên ngoài nhìn thấy bìa sổ hồng MoMo + mép trang giấy trắng hé mở ở cạnh trên.
 */
function NotebookProp({ size }: { size: 'md' | 'lg' }) {
  const bookDim = size === 'lg' ? 'h-[24px] w-[25px]' : 'h-[20px] w-[21px]';
  return (
    <span
      aria-hidden="true"
      className={cn(
        'mira-note-cover-appear pointer-events-none absolute flex flex-col justify-between overflow-hidden rounded-[4px] border border-[#9D005C] bg-gradient-to-br from-[#F472B6] via-[#D82D8B] to-[#A50064] p-[3px] shadow-[0_6px_16px_rgba(165,0,100,0.34)]',
        size === 'lg' ? 'top-[7px] left-[2px]' : 'top-[6px] left-[1px]',
        bookDim
      )}
    >
      {/* Mép trang giấy trắng phía trên/trong đang hướng về phía MIRA */}
      <span className="h-[3px] w-full rounded-[1.5px] bg-white/95 shadow-xs" />
      {/* Chi tiết bìa sau quyển sổ */}
      <span className="mx-auto my-auto flex items-center justify-center">
        <span className="size-[5px] rounded-full bg-white/85 ring-2 ring-pink-200/45" />
      </span>
      <span className="h-[2px] w-3/4 self-center rounded-full bg-white/40" />
    </span>
  );
}

/**
 * Cây bút thò ngòi vào mặt trong quyển sổ (nằm giữa MIRA z-10 và bìa sổ z-30) và chuyển động viết qua lại.
 */
function PenProp({ size }: { size: 'md' | 'lg' }) {
  const bodyDim = size === 'lg' ? 'h-[15px] w-[4.5px]' : 'h-[13px] w-[4px]';
  return (
    <span
      aria-hidden="true"
      className={cn(
        'mira-note-pen-appear-inner pointer-events-none absolute flex flex-col items-center',
        size === 'lg' ? 'top-[13px] left-[1px]' : 'top-[11px] left-[1px]'
      )}
    >
      <span className="h-[2.5px] w-[4.5px] rounded-t-xs bg-[#A50064]" />
      <span
        className={cn(
          'rounded-xs bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 ring-1 ring-white/80 shadow-sm',
          bodyDim
        )}
      />
      <span className="h-0 w-0 border-x-[2px] border-t-[4.5px] border-x-transparent border-t-slate-900" />
    </span>
  );
}

export function MiraOrbIcon({
  size = 'md',
  behavior = 'idle',
  autoMode = 'full',
  isActive = false,
  className,
}: MiraOrbIconProps) {
  const [autoStepIndex, setAutoStepIndex] = useState(0);

  useEffect(() => {
    if (behavior !== 'auto' || size === 'sm') return;
    const cycle = autoMode === 'look-only' ? LOOK_ONLY_CYCLE : MIRA_BEHAVIOR_CYCLE;
    const step = cycle[autoStepIndex % cycle.length];
    const timer = window.setTimeout(() => {
      setAutoStepIndex((prev) => (prev + 1) % cycle.length);
    }, step.durationMs);
    return () => window.clearTimeout(timer);
  }, [behavior, autoMode, autoStepIndex, size]);

  const activeBehavior: MiraMascotBehavior =
    size === 'sm'
      ? 'idle'
      : behavior === 'auto'
        ? (autoMode === 'look-only' ? LOOK_ONLY_CYCLE : MIRA_BEHAVIOR_CYCLE)[
            autoStepIndex % (autoMode === 'look-only' ? LOOK_ONLY_CYCLE : MIRA_BEHAVIOR_CYCLE).length
          ].behavior
        : behavior;

  const outerSizeClass =
    size === 'sm' ? 'size-5' : size === 'lg' ? 'size-[50px]' : 'size-[42px]';

  const eyeClass =
    size === 'sm'
      ? 'h-[5px] w-[3px]'
      : size === 'lg'
        ? 'h-[11.5px] w-[7px]'
        : 'h-[9.5px] w-[5.5px]';

  const glintClass =
    size === 'sm'
      ? 'size-[1.5px] top-[1px] right-[0.5px]'
      : size === 'lg'
        ? 'size-[2.5px] top-[2px] right-[1px]'
        : 'size-[2px] top-[1.5px] right-[1px]';

  const eyeGapClass =
    size === 'sm' ? 'gap-[2.5px]' : size === 'lg' ? 'gap-2' : 'gap-[6px]';

  const showHands = size !== 'sm';
  const armSize: 'md' | 'lg' = size === 'lg' ? 'lg' : 'md';

  return (
    <span
      data-mira-behavior={activeBehavior}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-full select-none',
        outerSizeClass,
        className
      )}
      style={{ perspective: '260px', transformStyle: 'preserve-3d' }}
      aria-hidden="true"
    >
      {/* Khối thân + đầu 3D (z-10) để tay & đồ dùng vòng từ sau lưng (z-2) ra trước mặt (z-30/40) mượt mà */}
      <span
        className={cn(
          'relative z-10 flex size-full items-center justify-center',
          activeBehavior === 'greeting'
            ? 'mira-body-greet-bounce'
            : activeBehavior === 'look'
              ? 'mira-body-look-tilt'
              : activeBehavior === 'inspect'
                ? 'mira-body-inspect-turn'
                : 'mira-body-float-3d'
        )}
        style={{ transformStyle: 'preserve-3d' }}
      >
        {/* Vòng viền cầu vồng Siri trong suốt (chỉ hiển thị đường viền, giữa trong suốt hoàn toàn) */}
        <span
          className={cn(
            'animate-siri-spin pointer-events-none absolute inset-0 rounded-full p-[2px] transition-opacity',
            isActive ? 'opacity-100' : 'opacity-90'
          )}
          style={{
            background:
              'conic-gradient(from 45deg, rgba(244,114,182,0.95), rgba(168,85,247,0.95), rgba(56,189,248,0.95), rgba(34,211,238,0.95), rgba(244,114,182,0.95))',
            WebkitMask:
              'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude',
          }}
        />

        {/* Bề mặt thủy tinh lỏng trong suốt (tách khỏi 3D context ngoài để không che mất hành động sau lưng) */}
        <span className="relative flex size-[calc(100%-4px)] items-center justify-center overflow-hidden rounded-full bg-white/30 backdrop-blur-[5px] ring-1 ring-inset ring-white/80 shadow-[inset_0_2px_7px_rgba(255,255,255,0.8),0_6px_16px_rgba(15,23,42,0.16)]">
          <span className="pointer-events-none absolute left-1.5 top-1 h-1.5 w-3.5 -rotate-25 rounded-full bg-white/80 blur-[0.4px]" />
          <span
            className="pointer-events-none absolute -bottom-2 -right-2 size-3/4 rounded-full opacity-35 blur-[4px]"
            style={{
              background:
                'radial-gradient(circle, rgba(244,114,182,0.75) 0%, rgba(244,114,182,0) 70%)',
            }}
          />

          {/* Đôi mắt biểu cảm theo trạng thái */}
          <span
            className={cn(
              'relative z-10 flex items-center transition-transform duration-300 ease-out',
              eyeGapClass,
              activeBehavior === 'look' && 'mira-eye-look-around',
              activeBehavior === 'inspect' && 'mira-inspect-eye-scan',
              activeBehavior === 'note' && 'mira-note-eye-watch'
            )}
          >
            {activeBehavior === 'greeting' ? (
              <>
                <svg
                  viewBox="0 0 12 8"
                  className={cn(size === 'lg' ? 'h-[7px] w-[11px]' : 'h-[6px] w-[9px]')}
                  fill="none"
                >
                  <path
                    d="M1.5 6.2C2.8 2 9.2 2 10.5 6.2"
                    stroke="#0f172a"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
                <svg
                  viewBox="0 0 12 8"
                  className={cn(size === 'lg' ? 'h-[7px] w-[11px]' : 'h-[6px] w-[9px]')}
                  fill="none"
                >
                  <path
                    d="M1.5 6.2C2.8 2 9.2 2 10.5 6.2"
                    stroke="#0f172a"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </>
            ) : (
              <>
                <span
                  className={cn(
                    'mira-eye-blink relative rounded-full bg-slate-900/90 ring-1 ring-white/80 shadow-xs',
                    eyeClass
                  )}
                >
                  <span className={cn('absolute rounded-full bg-white', glintClass)} />
                </span>
                <span
                  className={cn(
                    'mira-eye-blink relative rounded-full bg-slate-900/90 ring-1 ring-white/80 shadow-xs',
                    eyeClass
                  )}
                >
                  <span className={cn('absolute rounded-full bg-white', glintClass)} />
                </span>
              </>
            )}
          </span>
        </span>
      </span>

      {/* Đúng 2 cánh tay chữ nhật thẳng 3D duy nhất ở 2 bên vai (không khuỷu tay, tự vòng ra sau lưng lấy & cất đồ) */}
      {showHands && (
        <>
          <span
            key={`left-${activeBehavior}`}
            className={cn(
              'pointer-events-none absolute z-20',
              size === 'lg' ? '-left-[8px] top-[15px]' : '-left-[7px] top-[13px]',
              activeBehavior === 'greeting'
                ? 'mira-arm-wave-left-3d'
                : activeBehavior === 'note'
                  ? 'mira-note-left-book-cover'
                  : 'mira-arm-3d-left'
            )}
          >
            <GlassRectArm3D size={armSize} side="left" />
            {activeBehavior === 'note' && <NotebookProp size={armSize} />}
          </span>

          <span
            key={`right-${activeBehavior}`}
            className={cn(
              'pointer-events-none absolute z-20',
              size === 'lg' ? '-right-[8px] top-[15px]' : '-right-[7px] top-[13px]',
              activeBehavior === 'inspect'
                ? 'mira-inspect-arm-eye'
                : activeBehavior === 'note'
                  ? 'mira-note-right-pen-inner'
                  : 'mira-arm-3d-right'
            )}
          >
            <GlassRectArm3D size={armSize} side="right" />
            {activeBehavior === 'inspect' && <MagnifierProp size={armSize} />}
            {activeBehavior === 'note' && <PenProp size={armSize} />}
          </span>
        </>
      )}
    </span>
  );
}
