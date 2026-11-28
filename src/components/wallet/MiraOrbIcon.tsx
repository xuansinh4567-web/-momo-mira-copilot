'use client';

import React, { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

interface MiraOrbIconProps {
  size?: 'sm' | 'md' | 'lg';
  trackCursor?: boolean;
  isActive?: boolean;
  className?: string;
}

export function MiraOrbIcon({
  size = 'md',
  trackCursor = false,
  isActive = false,
  className,
}: MiraOrbIconProps) {
  const orbRef = useRef<HTMLSpanElement | null>(null);
  const [look, setLook] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!trackCursor) return;

    const handlePointerMove = (e: PointerEvent) => {
      const el = orbRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);

      if (dist < 4) {
        setLook({ x: 0, y: 0 });
        return;
      }

      const maxX = size === 'lg' ? 6.5 : 5;
      const maxY = size === 'lg' ? 4.8 : 3.8;
      const strength = Math.min(1, dist / 200);
      const angle = Math.atan2(dy, dx);

      setLook({
        x: Number((Math.cos(angle) * maxX * strength).toFixed(2)),
        y: Number((Math.sin(angle) * maxY * strength).toFixed(2)),
      });
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, [trackCursor, size]);

  const outerSizeClass =
    size === 'sm' ? 'size-6' : size === 'lg' ? 'size-14' : 'size-[56px]';

  const eyeClass =
    size === 'sm'
      ? 'h-[6px] w-[3.5px]'
      : size === 'lg'
        ? 'h-[13px] w-[8px]'
        : 'h-[11px] w-[6.5px]';

  const glintClass =
    size === 'sm'
      ? 'size-[1.5px] top-[1px] right-[0.5px]'
      : size === 'lg'
        ? 'size-[3px] top-[2.5px] right-[1.5px]'
        : 'size-[2.5px] top-[2px] right-[1.5px]';

  const eyeGapClass =
    size === 'sm' ? 'gap-[3px]' : size === 'lg' ? 'gap-2.5' : 'gap-2';

  return (
    <span
      ref={orbRef}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center rounded-full select-none',
        outerSizeClass,
        className
      )}
      aria-hidden="true"
    >
      {/* Vòng viền cầu vồng Siri trong suốt (chỉ hiển thị đường viền, giữa trong suốt hoàn toàn) */}
      <span
        className={cn(
          'animate-siri-spin pointer-events-none absolute inset-0 rounded-full p-[2.5px] transition-opacity',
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

      {/* Bề mặt thủy tinh lỏng trong suốt (Liquid Glass nhìn xuyên nội dung bên dưới) */}
      <span className="relative flex size-[calc(100%-5px)] items-center justify-center overflow-hidden rounded-full bg-white/20 backdrop-blur-[5px] ring-1 ring-inset ring-white/65 shadow-[inset_0_2px_8px_rgba(255,255,255,0.7),0_8px_20px_rgba(15,23,42,0.16)]">
        {/* Vệt sáng khúc xạ trên bề mặt kính */}
        <span className="pointer-events-none absolute left-2 top-1 h-2 w-4 -rotate-25 rounded-full bg-white/70 blur-[0.5px]" />
        <span
          className="pointer-events-none absolute -bottom-2 -right-2 size-3/4 rounded-full opacity-35 blur-[4px]"
          style={{
            background:
              'radial-gradient(circle, rgba(244,114,182,0.75) 0%, rgba(244,114,182,0) 70%)',
          }}
        />

        {/* Đôi mắt nổi bật trên nền kính trong suốt, nhìn theo con chuột */}
        <span
          className={cn(
            'relative z-10 flex items-center transition-transform duration-75 ease-out',
            eyeGapClass
          )}
          style={{
            transform: `translate3d(${look.x}px, ${look.y}px, 0)`,
          }}
        >
          <span
            className={cn(
              'relative rounded-full bg-slate-900/90 ring-1 ring-white/80 shadow-xs',
              eyeClass
            )}
          >
            <span className={cn('absolute rounded-full bg-white', glintClass)} />
          </span>
          <span
            className={cn(
              'relative rounded-full bg-slate-900/90 ring-1 ring-white/80 shadow-xs',
              eyeClass
            )}
          >
            <span className={cn('absolute rounded-full bg-white', glintClass)} />
          </span>
        </span>
      </span>
    </span>
  );
}
