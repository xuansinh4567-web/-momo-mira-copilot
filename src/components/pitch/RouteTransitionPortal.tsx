'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ShieldCheck, Smartphone } from 'lucide-react';
import { markReturnToPitchTransition } from '@/lib/pitch-transition-state';
import { cn } from '@/lib/utils';

type TransitionDirection = 'to-app' | 'to-pitch';
type TransitionPhase = 'idle' | 'covering' | 'revealing';

interface RoutePortalState {
  phase: TransitionPhase;
  direction: TransitionDirection;
  targetPath: '/app' | '/';
}

const COVER_WAIT_MS = 1420;
const REVEAL_FLOW_MS = 1380;
const FAILSAFE_RESET_MS = 4500;

interface GeometricBlockSpec {
  topPct: number;
  heightPct: number;
  delayMs: number;
  radiusPx: number;
  toAppBg: string;
  toPitchBg: string;
  accentKind: 'pill' | 'circle' | 'diamond' | 'square' | 'ring';
}

const GEOMETRIC_BLOCKS: GeometricBlockSpec[] = [
  {
    topPct: 0,
    heightPct: 21.5,
    delayMs: 0,
    radiusPx: 72,
    toAppBg: 'bg-gradient-to-r from-[#FF5EC0] via-[#E83896] to-[#C81E78]',
    toPitchBg: 'bg-gradient-to-r from-[#6A1339] via-[#831849] to-[#A50064]',
    accentKind: 'pill',
  },
  {
    topPct: 20,
    heightPct: 21.5,
    delayMs: 145,
    radiusPx: 36,
    toAppBg: 'bg-gradient-to-r from-[#E83896] via-[#D82D8B] to-[#A50064]',
    toPitchBg: 'bg-gradient-to-r from-[#38081E] via-[#520E2D] to-[#7B1345]',
    accentKind: 'circle',
  },
  {
    topPct: 40,
    heightPct: 21.5,
    delayMs: 65,
    radiusPx: 84,
    toAppBg: 'bg-gradient-to-r from-[#D82D8B] via-[#B81270] to-[#8F0054]',
    toPitchBg: 'bg-gradient-to-r from-[#2A0717] via-[#460B25] to-[#6A1339]',
    accentKind: 'diamond',
  },
  {
    topPct: 60,
    heightPct: 21.5,
    delayMs: 245,
    radiusPx: 28,
    toAppBg: 'bg-gradient-to-r from-[#F43F9E] via-[#C21872] to-[#830B4E]',
    toPitchBg: 'bg-gradient-to-r from-[#4B0C29] via-[#681238] to-[#8A1B50]',
    accentKind: 'square',
  },
  {
    topPct: 80,
    heightPct: 22,
    delayMs: 110,
    radiusPx: 68,
    toAppBg: 'bg-gradient-to-r from-[#C81E78] via-[#A50064] to-[#6B0040]',
    toPitchBg: 'bg-gradient-to-r from-[#16030C] via-[#2A0717] to-[#4E0D2A]',
    accentKind: 'ring',
  },
];

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Điều phối hiệu ứng chuyển cảnh các dải hình khối kiểu Canva (~3 giây)
 * giữa Landing (`/`) và Demo điện thoại (`/app`):
 * - Landing -> Demo: các hình khối bo góc + hình học tràn từ PHẢI sang TRÁI.
 * - Demo -> Landing: các hình khối tràn ngược từ TRÁI sang PHẢI.
 */
export function RouteTransitionPortal({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [portal, setPortal] = useState<RoutePortalState>({
    phase: 'idle',
    direction: 'to-app',
    targetPath: '/app',
  });

  const phaseRef = useRef<TransitionPhase>('idle');
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    phaseRef.current = portal.phase;
  }, [portal.phase]);

  const clearPortalTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  // Preload route đối ứng để khi kết thúc pha phủ hình khối thì đổi trang tức thì.
  useEffect(() => {
    if (pathname === '/') {
      router.prefetch('/app');
    } else if (pathname === '/app') {
      router.prefetch('/');
    }
  }, [pathname, router]);

  // Bắt click trên các link chuyển qua lại giữa `/` và `/app`.
  useEffect(() => {
    if (pathname !== '/' && pathname !== '/app') return;

    const onDocumentClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        prefersReducedMotion()
      ) {
        return;
      }

      const targetEl = e.target as HTMLElement | null;
      const anchor = targetEl?.closest<HTMLAnchorElement>('a[href]');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;

      const href = anchor.getAttribute('href');
      let direction: TransitionDirection | null = null;
      let targetPath: '/app' | '/' | null = null;

      if (pathname === '/' && href && (href === '/app' || href.startsWith('/app?'))) {
        direction = 'to-app';
        targetPath = '/app';
      } else if (pathname === '/app' && href === '/') {
        direction = 'to-pitch';
        targetPath = '/';
      }

      if (!direction || !targetPath) return;

      if (phaseRef.current !== 'idle') {
        e.preventDefault();
        return;
      }

      e.preventDefault();
      clearPortalTimers();

      if (direction === 'to-pitch') {
        markReturnToPitchTransition();
      }

      phaseRef.current = 'covering';
      setPortal({
        phase: 'covering',
        direction,
        targetPath,
      });

      const pushTimer = window.setTimeout(() => {
        router.push(targetPath);
      }, COVER_WAIT_MS);

      const failSafeTimer = window.setTimeout(() => {
        phaseRef.current = 'idle';
        setPortal((prev) => ({ ...prev, phase: 'idle' }));
      }, FAILSAFE_RESET_MS);

      timersRef.current.push(pushTimer, failSafeTimer);
    };

    document.addEventListener('click', onDocumentClick, true);
    return () => document.removeEventListener('click', onDocumentClick, true);
  }, [pathname, router]);

  // Bước 2: Ngay khi route đích đã mount (`pathname === targetPath`), các khối trượt thoát sang phía đối diện.
  useEffect(() => {
    if (portal.phase !== 'covering' || pathname !== portal.targetPath) return;

    clearPortalTimers();
    const startRevealTimer = window.setTimeout(() => {
      phaseRef.current = 'revealing';
      setPortal((prev) => ({ ...prev, phase: 'revealing' }));
    }, 24);

    return () => {
      window.clearTimeout(startRevealTimer);
    };
  }, [pathname, portal.phase, portal.targetPath]);

  // Bước 3: Kết thúc toàn bộ chu kỳ ~3s -> tháo overlay về `idle`.
  useEffect(() => {
    if (portal.phase !== 'revealing') return;

    const finishTimer = window.setTimeout(() => {
      phaseRef.current = 'idle';
      setPortal((prev) => ({ ...prev, phase: 'idle' }));
    }, REVEAL_FLOW_MS);

    return () => {
      window.clearTimeout(finishTimer);
    };
  }, [portal.phase]);

  const stageAnimClass =
    portal.phase === 'covering'
      ? cn(
          'pointer-events-none',
          portal.direction === 'to-app' ? 'route-stage-leave-left' : 'route-stage-leave-right'
        )
      : portal.phase === 'revealing'
        ? portal.direction === 'to-app'
          ? 'route-stage-enter-from-right'
          : 'route-stage-enter-from-left'
        : '';

  const blockAnimClass =
    portal.phase === 'covering'
      ? portal.direction === 'to-app'
        ? 'route-flow-cover-right'
        : 'route-flow-cover-left'
      : portal.direction === 'to-app'
        ? 'route-flow-reveal-left'
        : 'route-flow-reveal-right';

  const isToApp = portal.direction === 'to-app';

  return (
    <>
      <div className={cn('flex min-h-full flex-1 flex-col', stageAnimClass)}>{children}</div>

      {portal.phase !== 'idle' && (
        <div
          aria-hidden="true"
          data-flow-direction={portal.direction}
          data-flow-phase={portal.phase}
          className={cn(
            'fixed inset-0 z-[10000] overflow-hidden',
            portal.phase === 'covering' ? 'pointer-events-auto' : 'pointer-events-none'
          )}
        >
          {/* 5 dải hình khối hình học bo tròn & xếp tầng trượt nối tiếp nhau */}
          {GEOMETRIC_BLOCKS.map((block, index) => (
            <div
              key={`${portal.phase}-${index}`}
              className={cn(
                'absolute -left-[14vw] w-[128vw] overflow-hidden shadow-[0_12px_36px_rgba(15,23,42,0.18)]',
                isToApp ? block.toAppBg : block.toPitchBg,
                blockAnimClass
              )}
              style={{
                top: `${block.topPct}%`,
                height: `${block.heightPct}%`,
                animationDelay: `${block.delayMs}ms`,
                borderRadius: `${block.radiusPx}px`,
              }}
            >
              {/* Các hình khối trang trí bên trong mỗi dải trượt */}
              <div className="relative h-full w-full">
                {block.accentKind === 'pill' && (
                  <>
                    <span className="absolute left-[18%] top-1/2 h-9 w-28 -translate-y-1/2 rounded-full bg-white/15 ring-1 ring-white/25" />
                    <span className="absolute right-[22%] top-1/2 size-12 -translate-y-1/2 rounded-2xl bg-white/10" />
                  </>
                )}
                {block.accentKind === 'circle' && (
                  <>
                    <span className="absolute left-[26%] top-1/2 size-16 -translate-y-1/2 rounded-full bg-white/12" />
                    <span className="absolute right-[18%] top-1/2 h-7 w-20 -translate-y-1/2 rounded-full border border-white/25" />
                  </>
                )}
                {block.accentKind === 'diamond' && (
                  <>
                    <span className="absolute left-[20%] top-1/2 size-12 -translate-y-1/2 rotate-45 rounded-xl bg-white/14" />
                    <span className="absolute right-[20%] top-1/2 size-14 -translate-y-1/2 rotate-12 rounded-2xl border border-white/20" />
                  </>
                )}
                {block.accentKind === 'square' && (
                  <>
                    <span className="absolute left-[24%] top-1/2 size-14 -translate-y-1/2 rounded-[18px] bg-white/12 ring-1 ring-white/20" />
                    <span className="absolute right-[26%] top-1/2 size-10 -translate-y-1/2 rounded-full bg-white/15" />
                  </>
                )}
                {block.accentKind === 'ring' && (
                  <>
                    <span className="absolute left-[19%] top-1/2 size-14 -translate-y-1/2 rounded-full border-4 border-white/20" />
                    <span className="absolute right-[19%] top-1/2 h-8 w-24 -translate-y-1/2 rounded-2xl bg-white/12" />
                  </>
                )}
              </div>
            </div>
          ))}

          {/* Nhãn trung tâm xuất hiện êm trong khoảnh khắc giao thoa */}
          <div className="relative z-10 flex h-full w-full items-center justify-center px-6">
            <div
              className={cn(
                'flex flex-col items-center gap-3 rounded-[28px] border border-white/25 bg-black/20 px-7 py-5 text-center shadow-2xl backdrop-blur-md',
                portal.phase === 'covering' ? 'route-portal-badge-in' : 'route-portal-badge-out'
              )}
            >
              <div className="relative flex size-14 items-center justify-center rounded-[18px] bg-white/15 ring-1 ring-white/30">
                {isToApp ? (
                  <Smartphone className="size-7 text-white" />
                ) : (
                  <ShieldCheck className="size-7 text-pink-200" />
                )}
              </div>
              <div>
                <p className="text-base font-extrabold tracking-tight text-white">
                  {isToApp ? 'MoMo MIRA · Demo Điện Thoại' : 'Hồ Sơ MoMo MIRA'}
                </p>
                <p className="mt-0.5 text-xs font-medium text-pink-100/90">
                  {isToApp
                    ? 'Đang mở giả lập iPhone 17 Pro Max...'
                    : 'Đang quay lại trang giới thiệu...'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
