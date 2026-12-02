'use client';

import React, { useEffect, useRef } from 'react';
import type { AnimationItem } from 'lottie-web';
import faceIdAnimationData from '../Apple Face ID.json';

interface DynamicIslandFaceIdProps {
  active: boolean;
  onVerified: () => void;
  onComplete: () => void;
}

const VERIFIED_TRIGGER_FRAME = 124; // Sau pha Tick_Large giữ dấu tích (frame 94..118), bắt đầu thu gọn Island
const SAFETY_TIMEOUT_MS = 3200;

/**
 * Dynamic Island Face ID sử dụng trực tiếp src Lottie JSON gốc (`Apple Face ID.json`, 60fps).
 * Tự căn mép trên khớp khít với thanh Dynamic Island (top: 10px), không chữ, chạy mượt vector SVG.
 */
export function DynamicIslandFaceId({
  active,
  onVerified,
  onComplete,
}: DynamicIslandFaceIdProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onVerifiedRef = useRef(onVerified);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onVerifiedRef.current = onVerified;
    onCompleteRef.current = onComplete;
  }, [onVerified, onComplete]);

  useEffect(() => {
    if (!active) return;
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let anim: AnimationItem | null = null;
    let verifiedSent = false;
    let completedSent = false;

    const fireVerified = () => {
      if (verifiedSent) return;
      verifiedSent = true;
      onVerifiedRef.current();
    };

    const fireComplete = () => {
      fireVerified();
      if (completedSent) return;
      completedSent = true;
      onCompleteRef.current();
    };

    const safetyTimer = window.setTimeout(fireComplete, SAFETY_TIMEOUT_MS);

    void import('lottie-web').then((mod) => {
      if (cancelled || !containerRef.current) return;
      const lottie = mod.default;
      const instance = lottie.loadAnimation({
        container: containerRef.current,
        renderer: 'svg',
        loop: false,
        autoplay: true,
        animationData: structuredClone(faceIdAnimationData),
        rendererSettings: {
          preserveAspectRatio: 'xMidYMid meet',
        },
      });
      anim = instance;

      instance.addEventListener('enterFrame', (event) => {
        const frameEvent = event as { currentTime?: number };
        if (typeof frameEvent.currentTime === 'number' && frameEvent.currentTime >= VERIFIED_TRIGGER_FRAME) {
          fireVerified();
        }
      });

      instance.addEventListener('complete', () => {
        fireComplete();
      });
    });

    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
      anim?.destroy();
      anim = null;
      if (container) {
        container.innerHTML = '';
      }
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      data-testid="dynamic-island-faceid"
      data-faceid-state="lottie"
      role="status"
      aria-live="polite"
      aria-label="Xác thực Face ID"
      className="pointer-events-none absolute left-1/2 -top-[8px] z-[70] h-[172px] w-[204px] -translate-x-1/2"
    >
      <div
        ref={containerRef}
        className="size-full [&_svg]:size-full [&_svg]:drop-shadow-[0_14px_28px_rgba(0,0,0,0.45)]"
      />
    </div>
  );
}
