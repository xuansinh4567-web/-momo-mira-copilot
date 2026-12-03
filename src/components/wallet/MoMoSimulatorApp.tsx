'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BellOff,
  Clock,
  Gift,
  Home,
  Mic,
  QrCode,
  User,
  Wifi,
} from 'lucide-react';
import { createDefaultWalletState } from '@/data/mock-wallet';
import { createDefaultDebugForm } from '@/lib/mira/debug-presets';
import { buildLiveDebugResultFromEval } from '@/lib/mira/debug-client-bridge';
import {
  clampOrbPosition,
  MIRA_ORB_HEIGHT,
  MIRA_ORB_NAV_CLEARANCE,
  MIRA_ORB_SIZE,
  OrbPoint,
  snapOrbToEdgeOrCorner,
} from '@/lib/mira/orb-snap';
import {
  loadWalletState,
  resetWalletState,
  saveWalletState,
  subscribeWalletSync,
} from '@/lib/wallet-storage';
import { cn } from '@/lib/utils';
import type { MiraDebugFormState, MiraDebugResult } from '@/types/mira-debug';
import { ActiveFlowModal, AppLang, PhoneAppId, WalletState, WalletTab } from '@/types/wallet';
import { HomeTab } from './HomeTab';
import { OffersTab } from './OffersTab';
import { HistoryTab } from './HistoryTab';
import { ProfileTab } from './ProfileTab';
import { WalletFlowModal } from './WalletFlowModal';
import { ContactsAppIcon, MoMoAppIcon, PhoneHomeScreen } from './PhoneHomeScreen';
import { PhoneContactsApp } from './PhoneContactsApp';
import { IosHomeIndicator } from './IosHomeIndicator';
import {
  MIRA_DROP_DURATION_MS,
  MIRA_GREETING_DURATION_MS,
  MiraOrbIcon,
} from './MiraOrbIcon';
import { MiraChatModal, MiraMessage } from './MiraChatModal';
import { MiraDebugPanel } from './MiraDebugPanel';
import { IosVirtualKeyboard, VirtualKeyboardMode } from './IosVirtualKeyboard';
import { DynamicIslandFaceId } from './DynamicIslandFaceId';

// Tỷ lệ iPhone 17 Pro Max (~440 x 956 -> 19.5:9)
const PHONE_SCREEN_W = 406;
const PHONE_BODY_H = 837; // Phần màn hình bên dưới thanh trạng thái 45px
const PHONE_OUTER_W = 422;
const PHONE_OUTER_H = 898;
const ORB_SIZE = MIRA_ORB_SIZE;
const ORB_HEIGHT = MIRA_ORB_HEIGHT;
const ORB_HOLD_HINT_MS = 150;
const ORB_HOLD_READY_MS = 480;
const ORB_SNAP_DURATION_MS = 320;
const IS_MIRA_DEBUG_ENABLED =
  process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_MIRA_DEBUG === 'true';

const DEFAULT_ORB_POS: OrbPoint = {
  x: PHONE_SCREEN_W - ORB_SIZE - 14,
  y: PHONE_BODY_H - ORB_HEIGHT - MIRA_ORB_NAV_CLEARANCE,
};

const IOS_APP_OPEN_MS = 380;
const IOS_APP_CLOSE_MS = 350;
const IOS_APP_SWITCH_MS = 340;

const DEFAULT_APP_ICON_ORIGINS: Record<Exclude<PhoneAppId, 'home'>, OrbPoint> = {
  contacts: { x: 64, y: 316 },
  momo: { x: 158, y: 316 },
};

type PhoneTransitionPhase =
  | { kind: 'idle' }
  | {
      kind: 'opening';
      app: Exclude<PhoneAppId, 'home'>;
      originX: number;
      originY: number;
    }
  | {
      kind: 'closing';
      app: Exclude<PhoneAppId, 'home'>;
      originX: number;
      originY: number;
    }
  | {
      kind: 'switching';
      fromApp: Exclude<PhoneAppId, 'home'>;
      toApp: Exclude<PhoneAppId, 'home'>;
    };

function formatGreetingName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'bạn';
  if (parts.length >= 3) return parts.slice(-2).join(' ');
  return parts.join(' ');
}

function isEditableInput(el: EventTarget | null): el is HTMLInputElement | HTMLTextAreaElement {
  if (el instanceof HTMLTextAreaElement) {
    return !el.disabled && !el.readOnly;
  }
  if (el instanceof HTMLInputElement) {
    if (el.disabled || el.readOnly) return false;
    const nonText = ['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'range', 'color', 'hidden'];
    return !nonText.includes(el.type);
  }
  return false;
}

function setNativeInputValue(input: HTMLInputElement | HTMLTextAreaElement, nextValue: string) {
  const proto =
    input instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor?.set?.call(input, nextValue);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

export function MoMoSimulatorApp() {
  const [wallet, setWallet] = useState<WalletState>(() => createDefaultWalletState());
  const [activePhoneApp, setActivePhoneApp] = useState<PhoneAppId>('home');
  const [phoneTransition, setPhoneTransition] = useState<PhoneTransitionPhase>({ kind: 'idle' });
  const [activeTab, setActiveTab] = useState<WalletTab>('home');
  const [lang, setLang] = useState<AppLang>('vi');
  const [hideBalance, setHideBalance] = useState(false);
  const [activeFlow, setActiveFlow] = useState<ActiveFlowModal>(null);
  const [flowClosing, setFlowClosing] = useState(false);

  // Trợ thủ AI - MIRA
  const [miraOpen, setMiraOpen] = useState(false);
  const [miraClosing, setMiraClosing] = useState(false);
  const [miraOrigin, setMiraOrigin] = useState<'orb' | 'header'>('orb');
  const [miraEntryMode, setMiraEntryMode] = useState<'chat' | 'voice'>('chat');
  const [miraSessionKey, setMiraSessionKey] = useState(0);
  const [miraMessages, setMiraMessages] = useState<MiraMessage[]>([]);

  // Debug Panel & Live Override
  const [debugOpen, setDebugOpen] = useState(false);
  const [debugForm, setDebugForm] = useState<MiraDebugFormState>(() => createDefaultDebugForm());
  const [liveDebugResult, setLiveDebugResult] = useState<MiraDebugResult | null>(null);

  // Kích thước responsive giữ chuẩn tỷ lệ iPhone 17 Pro Max trên desktop
  const [viewport, setViewport] = useState({ isMobile: false, scale: 1 });

  // Hiệu ứng Face ID Lottie trên Dynamic Island khi xác nhận chuyển tiền
  const [faceIdActive, setFaceIdActive] = useState(false);

  // Vị trí & trạng thái kéo thả / nhấc gáy / thả xuống / đè giữ / lời chào nút tròn MIRA
  const [orbPos, setOrbPos] = useState(DEFAULT_ORB_POS);
  const [isOrbPressed, setIsOrbPressed] = useState(false);
  const [isCarryingOrb, setIsCarryingOrb] = useState(false);
  const [isOrbDropping, setIsOrbDropping] = useState(false);
  const [orbHoldPhase, setOrbHoldPhase] = useState<'idle' | 'holding' | 'ready'>('idle');
  const [showIntroGreeting, setShowIntroGreeting] = useState(true);

  // Bàn phím ảo iOS khi bấm nhập liệu trên desktop
  const [keyboardMode, setKeyboardMode] = useState<VirtualKeyboardMode | null>(null);
  const [keyboardEnterLabel, setKeyboardEnterLabel] = useState<string | undefined>(undefined);

  const appBodyRef = useRef<HTMLDivElement | null>(null);
  const orbButtonRef = useRef<HTMLButtonElement | null>(null);
  const activeInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const flowCloseTimerRef = useRef<number | null>(null);
  const blurTimerRef = useRef<number | null>(null);
  const faceIdResolverRef = useRef<((ok: boolean) => void) | null>(null);
  const orbHoldHintTimerRef = useRef<number | null>(null);
  const orbHoldReadyTimerRef = useRef<number | null>(null);
  const orbDropTimerRef = useRef<number | null>(null);
  const orbSnapTimerRef = useRef<number | null>(null);
  const phoneTransitionTimerRef = useRef<number | null>(null);
  const appIconCentersRef = useRef<Record<Exclude<PhoneAppId, 'home'>, OrbPoint>>({
    ...DEFAULT_APP_ICON_ORIGINS,
  });
  const lastLaunchOriginRef = useRef<Partial<Record<Exclude<PhoneAppId, 'home'>, OrbPoint>>>({});
  const pendingSnapFromRef = useRef<OrbPoint | null>(null);
  const carryTiltRafRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    holdReady: boolean;
    startClientX: number;
    startClientY: number;
    startPosX: number;
    startPosY: number;
    lastPosX: number;
    lastPosY: number;
    prevX: number;
    prevY: number;
    prevTime: number;
    vx: number;
    vy: number;
    tilt: number;
    scaleX: number;
    scaleY: number;
    maxW: number;
    maxH: number;
  } | null>(null);

  useEffect(() => {
    const hydrateTimer = window.setTimeout(() => {
      setWallet(loadWalletState());
    }, 0);

    const updateMetrics = () => {
      const mobile = window.innerWidth < 640;
      const availH = window.innerHeight - 44;
      const availW = window.innerWidth - 28;
      const nextScale = mobile
        ? 1
        : Math.max(0.58, Math.min(1, availH / PHONE_OUTER_H, availW / PHONE_OUTER_W));
      setViewport({ isMobile: mobile, scale: nextScale });

      const bodyEl = appBodyRef.current;
      if (bodyEl) {
        const w = mobile ? bodyEl.offsetWidth : PHONE_SCREEN_W;
        const h = mobile ? bodyEl.offsetHeight : PHONE_BODY_H;
        setOrbPos((prev) =>
          snapOrbToEdgeOrCorner({
            pos: prev,
            maxW: w,
            maxH: h,
            reserveBottomNav: true,
          })
        );
      }
      if (mobile) {
        setKeyboardMode(null);
      }
    };

    const metricTimer = window.setTimeout(updateMetrics, 0);
    window.addEventListener('resize', updateMetrics);
    const unsubscribeSync = subscribeWalletSync((nextWallet) => {
      setWallet(nextWallet);
    });

    return () => {
      unsubscribeSync();
      window.clearTimeout(hydrateTimer);
      window.clearTimeout(metricTimer);
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
      if (flowCloseTimerRef.current !== null) {
        window.clearTimeout(flowCloseTimerRef.current);
      }
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
      if (orbHoldHintTimerRef.current !== null) {
        window.clearTimeout(orbHoldHintTimerRef.current);
      }
      if (orbHoldReadyTimerRef.current !== null) {
        window.clearTimeout(orbHoldReadyTimerRef.current);
      }
      if (orbDropTimerRef.current !== null) {
        window.clearTimeout(orbDropTimerRef.current);
      }
      if (orbSnapTimerRef.current !== null) {
        window.clearTimeout(orbSnapTimerRef.current);
      }
      if (phoneTransitionTimerRef.current !== null) {
        window.clearTimeout(phoneTransitionTimerRef.current);
      }
      if (carryTiltRafRef.current !== null) {
        window.cancelAnimationFrame(carryTiltRafRef.current);
      }
      if (faceIdResolverRef.current) {
        const cancelFaceId = faceIdResolverRef.current;
        faceIdResolverRef.current = null;
        cancelFaceId(false);
      }
      window.removeEventListener('resize', updateMetrics);
    };
  }, []);

  // Chỉ bắt đầu đếm lời chào MIRA khi người dùng mở app MoMo lần đầu (không chạy ngầm lúc đang ở PhoneHomeScreen)
  useEffect(() => {
    if (activePhoneApp !== 'momo' || !showIntroGreeting) return;
    const introGreetingTimer = window.setTimeout(() => {
      setShowIntroGreeting(false);
    }, MIRA_GREETING_DURATION_MS);
    return () => {
      window.clearTimeout(introGreetingTimer);
    };
  }, [activePhoneApp, showIntroGreeting]);

  useLayoutEffect(() => {
    const btn = orbButtonRef.current;
    if (!btn || dragStateRef.current?.moved) return;

    const pendingFrom = pendingSnapFromRef.current;
    if (pendingFrom) {
      pendingSnapFromRef.current = null;
      const effectiveY = keyboardMode ? Math.min(orbPos.y, 440) : orbPos.y;
      const dx = pendingFrom.x - orbPos.x;
      const dy = pendingFrom.y - effectiveY;
      if (Math.hypot(dx, dy) > 1.5) {
        btn.style.transition = 'none';
        btn.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
        void btn.getBoundingClientRect();
        btn.style.transition = `transform ${ORB_SNAP_DURATION_MS}ms cubic-bezier(0.22, 1.12, 0.36, 1), opacity 200ms ease`;
        btn.style.transform = 'translate3d(0px, 0px, 0)';
        if (orbSnapTimerRef.current !== null) {
          window.clearTimeout(orbSnapTimerRef.current);
        }
        orbSnapTimerRef.current = window.setTimeout(() => {
          orbSnapTimerRef.current = null;
          if (orbButtonRef.current && !dragStateRef.current?.moved) {
            orbButtonRef.current.style.transition = '';
            orbButtonRef.current.style.transform = '';
          }
        }, ORB_SNAP_DURATION_MS + 24);
        return;
      }
    }

    btn.style.transition = '';
    btn.style.transform = '';
  }, [orbPos, keyboardMode, viewport.isMobile]);

  useEffect(() => {
    const bodyEl = appBodyRef.current;
    if (!bodyEl) return;

    const handleFocusIn = (e: FocusEvent) => {
      if (window.innerWidth < 640) return;
      if (!isEditableInput(e.target)) return;

      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
        blurTimerRef.current = null;
      }

      const target = e.target;
      activeInputRef.current = target;
      const mode: VirtualKeyboardMode =
        target.inputMode === 'numeric' || target.type === 'number' ? 'numeric' : 'qwerty';
      setKeyboardMode(mode);
      setKeyboardEnterLabel(target.dataset.enterLabel);

      window.setTimeout(() => {
        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, 80);
    };

    const handleFocusOut = () => {
      if (blurTimerRef.current !== null) {
        window.clearTimeout(blurTimerRef.current);
      }
      blurTimerRef.current = window.setTimeout(() => {
        const active = document.activeElement;
        if (!isEditableInput(active) || !bodyEl.contains(active)) {
          activeInputRef.current = null;
          setKeyboardMode(null);
          setKeyboardEnterLabel(undefined);
        }
      }, 10);
    };

    bodyEl.addEventListener('focusin', handleFocusIn);
    bodyEl.addEventListener('focusout', handleFocusOut);
    return () => {
      bodyEl.removeEventListener('focusin', handleFocusIn);
      bodyEl.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  const handleVirtualKeyChar = (char: string) => {
    const input = activeInputRef.current;
    if (!input) return;

    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    const nextValue = input.value.slice(0, start) + char + input.value.slice(end);
    setNativeInputValue(input, nextValue);

    const nextCaret = start + char.length;
    requestAnimationFrame(() => {
      try {
        input.setSelectionRange(nextCaret, nextCaret);
      } catch {
        // Ignore on unsupported input types
      }
    });
  };

  const handleVirtualBackspace = () => {
    const input = activeInputRef.current;
    if (!input) return;

    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    if (start === 0 && end === 0) return;

    const nextStart = start !== end ? start : start - 1;
    const nextValue = input.value.slice(0, nextStart) + input.value.slice(end);
    setNativeInputValue(input, nextValue);

    requestAnimationFrame(() => {
      try {
        input.setSelectionRange(nextStart, nextStart);
      } catch {
        // Ignore on unsupported input types
      }
    });
  };

  const handleDismissKeyboard = () => {
    activeInputRef.current?.blur();
    activeInputRef.current = null;
    setKeyboardMode(null);
    setKeyboardEnterLabel(undefined);
  };

  const handleVirtualEnter = () => {
    const input = activeInputRef.current;
    if (!input) {
      handleDismissKeyboard();
      return;
    }
    if (input.form) {
      input.form.requestSubmit();
      if (!miraOpen) {
        handleDismissKeyboard();
      }
      return;
    }
    handleDismissKeyboard();
  };

  const handleVirtualMic = () => {
    handleDismissKeyboard();
    if (miraOpen) {
      window.dispatchEvent(new CustomEvent('mira-voice-trigger'));
    }
  };

  const resolveFaceIdAuth = (ok: boolean) => {
    if (faceIdResolverRef.current) {
      const done = faceIdResolverRef.current;
      faceIdResolverRef.current = null;
      done(ok);
    }
  };

  const authenticateFaceId = (): Promise<boolean> => {
    resolveFaceIdAuth(false);
    setFaceIdActive(true);

    return new Promise<boolean>((resolve) => {
      faceIdResolverRef.current = resolve;
    });
  };

  const openFlow = (flow: ActiveFlowModal) => {
    if (flowCloseTimerRef.current !== null) {
      window.clearTimeout(flowCloseTimerRef.current);
      flowCloseTimerRef.current = null;
    }
    setFlowClosing(false);
    setActiveFlow(flow);
  };

  const closeFlow = (options?: { immediate?: boolean }) => {
    handleDismissKeyboard();
    resolveFaceIdAuth(false);
    setFaceIdActive(false);
    if (flowCloseTimerRef.current !== null) {
      window.clearTimeout(flowCloseTimerRef.current);
      flowCloseTimerRef.current = null;
    }
    if (options?.immediate) {
      setFlowClosing(false);
      setActiveFlow(null);
      return;
    }
    setFlowClosing(true);
    flowCloseTimerRef.current = window.setTimeout(() => {
      setActiveFlow(null);
      setFlowClosing(false);
      flowCloseTimerRef.current = null;
    }, 190);
  };

  const openMira = (origin: 'orb' | 'header', entryMode: 'chat' | 'voice' = 'chat') => {
    setShowIntroGreeting(false);
    handleDismissKeyboard();
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setMiraOrigin(origin);
    setMiraEntryMode(entryMode);
    if (!miraOpen || miraClosing) {
      setMiraSessionKey((k) => k + 1);
    }
    setMiraClosing(false);
    setMiraOpen(true);
  };

  const closeMira = (options?: { immediate?: boolean; targetTab?: WalletTab }) => {
    handleDismissKeyboard();
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (options?.targetTab) {
      setActiveTab(options.targetTab);
    }
    if (options?.immediate) {
      setMiraClosing(false);
      setMiraOpen(false);
      return;
    }
    setMiraClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setMiraOpen(false);
      setMiraClosing(false);
      closeTimerRef.current = null;
    }, 210);
  };

  const handleUpdateWallet = (updater: (prev: WalletState) => WalletState) => {
    setWallet((prev) => {
      const next = updater(prev);
      saveWalletState(next);
      return next;
    });
  };

  const handleSetDefaultBank = (bankId: string) => {
    handleUpdateWallet((prev) => ({
      ...prev,
      linked_banks: prev.linked_banks.map((bank) => ({
        ...bank,
        is_default: bank.id === bankId,
      })),
    }));
  };

  const clearPhoneTransitionTimer = () => {
    if (phoneTransitionTimerRef.current !== null) {
      window.clearTimeout(phoneTransitionTimerRef.current);
      phoneTransitionTimerRef.current = null;
    }
  };

  const getLocalCenterInBody = (el: HTMLElement | null): OrbPoint | null => {
    const bodyEl = appBodyRef.current;
    if (!bodyEl || !el) return null;
    const bodyRect = bodyEl.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    if (bodyRect.width <= 0 || elRect.width <= 0) return null;
    const scaleRatio = bodyEl.offsetWidth > 0 ? bodyRect.width / bodyEl.offsetWidth : 1;
    return {
      x: Math.round((elRect.left - bodyRect.left + elRect.width / 2) / scaleRatio),
      y: Math.round((elRect.top - bodyRect.top + elRect.height / 2) / scaleRatio),
    };
  };

  useLayoutEffect(() => {
    if (activePhoneApp !== 'home' || !appBodyRef.current) return;
    (['contacts', 'momo'] as const).forEach((appId) => {
      const iconEl = appBodyRef.current?.querySelector<HTMLElement>(
        `[data-phone-app-icon="${appId}"][data-phone-icon-slot="grid"]`
      );
      const pt = getLocalCenterInBody(iconEl ?? null);
      if (pt) {
        appIconCentersRef.current[appId] = pt;
      }
    });
  }, [activePhoneApp, viewport]);

  const openPhoneApp = (
    targetApp: Exclude<PhoneAppId, 'home'>,
    originEl?: HTMLElement | null
  ) => {
    handleDismissKeyboard();
    clearPhoneTransitionTimer();

    if (activePhoneApp === targetApp && phoneTransition.kind !== 'closing') {
      return;
    }

    if (activePhoneApp !== 'home' && activePhoneApp !== targetApp) {
      const fromApp = activePhoneApp;
      setPhoneTransition({ kind: 'switching', fromApp, toApp: targetApp });
      setActivePhoneApp(targetApp);
      phoneTransitionTimerRef.current = window.setTimeout(() => {
        setPhoneTransition({ kind: 'idle' });
        phoneTransitionTimerRef.current = null;
      }, IOS_APP_SWITCH_MS);
      return;
    }

    const origin =
      getLocalCenterInBody(originEl ?? null) ??
      appIconCentersRef.current[targetApp] ??
      DEFAULT_APP_ICON_ORIGINS[targetApp];
    lastLaunchOriginRef.current[targetApp] = origin;

    setPhoneTransition({
      kind: 'opening',
      app: targetApp,
      originX: origin.x,
      originY: origin.y,
    });
    setActivePhoneApp(targetApp);
    phoneTransitionTimerRef.current = window.setTimeout(() => {
      setPhoneTransition({ kind: 'idle' });
      phoneTransitionTimerRef.current = null;
    }, IOS_APP_OPEN_MS);
  };

  const goToPhoneHome = () => {
    if (phoneTransition.kind === 'closing') return;
    handleDismissKeyboard();
    resolveFaceIdAuth(false);
    setFaceIdActive(false);

    if (activePhoneApp === 'home') {
      clearPhoneTransitionTimer();
      setPhoneTransition({ kind: 'idle' });
      return;
    }

    clearPhoneTransitionTimer();
    const closingApp = activePhoneApp;
    const origin =
      lastLaunchOriginRef.current[closingApp] ??
      appIconCentersRef.current[closingApp] ??
      DEFAULT_APP_ICON_ORIGINS[closingApp];

    setPhoneTransition({
      kind: 'closing',
      app: closingApp,
      originX: origin.x,
      originY: origin.y,
    });

    phoneTransitionTimerRef.current = window.setTimeout(() => {
      closeFlow({ immediate: true });
      closeMira({ immediate: true });
      setActivePhoneApp('home');
      setPhoneTransition({ kind: 'idle' });
      phoneTransitionTimerRef.current = null;
    }, IOS_APP_CLOSE_MS);
  };

  const handleResetWallet = () => {
    clearOrbHoldTimers();
    clearPhoneTransitionTimer();
    setPhoneTransition({ kind: 'idle' });
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (flowCloseTimerRef.current !== null) {
      window.clearTimeout(flowCloseTimerRef.current);
      flowCloseTimerRef.current = null;
    }
    const fresh = resetWalletState();
    setWallet(fresh);
    setFlowClosing(false);
    setActiveFlow(null);
    setMiraClosing(false);
    setMiraOpen(false);
    setMiraEntryMode('chat');
    setOrbHoldPhase('idle');
    setMiraMessages([]);
    setActiveTab('home');
  };

  const clearOrbHoldTimers = () => {
    if (orbHoldHintTimerRef.current !== null) {
      window.clearTimeout(orbHoldHintTimerRef.current);
      orbHoldHintTimerRef.current = null;
    }
    if (orbHoldReadyTimerRef.current !== null) {
      window.clearTimeout(orbHoldReadyTimerRef.current);
      orbHoldReadyTimerRef.current = null;
    }
  };

  const clearOrbDropTimer = () => {
    if (orbDropTimerRef.current !== null) {
      window.clearTimeout(orbDropTimerRef.current);
      orbDropTimerRef.current = null;
    }
  };

  const clearOrbSnapTimer = () => {
    if (orbSnapTimerRef.current !== null) {
      window.clearTimeout(orbSnapTimerRef.current);
      orbSnapTimerRef.current = null;
    }
  };

  const stopCarryTiltLoop = () => {
    if (carryTiltRafRef.current !== null) {
      window.cancelAnimationFrame(carryTiltRafRef.current);
      carryTiltRafRef.current = null;
    }
    orbButtonRef.current?.style.removeProperty('--mira-carry-tilt');
  };

  const scheduleCarryTiltDecay = () => {
    if (carryTiltRafRef.current !== null) return;
    const step = () => {
      const drag = dragStateRef.current;
      const btn = orbButtonRef.current;
      if (!drag || !drag.active || !drag.moved || !btn) {
        carryTiltRafRef.current = null;
        return;
      }
      drag.tilt *= 0.84;
      if (Math.abs(drag.tilt) < 0.25) {
        drag.tilt = 0;
        btn.style.setProperty('--mira-carry-tilt', '0deg');
        carryTiltRafRef.current = null;
        return;
      }
      btn.style.setProperty('--mira-carry-tilt', `${drag.tilt.toFixed(1)}deg`);
      carryTiltRafRef.current = window.requestAnimationFrame(step);
    };
    carryTiltRafRef.current = window.requestAnimationFrame(step);
  };

  const triggerOrbDropAnimation = () => {
    clearOrbDropTimer();
    setIsOrbDropping(true);
    orbDropTimerRef.current = window.setTimeout(() => {
      orbDropTimerRef.current = null;
      setIsOrbDropping(false);
    }, MIRA_DROP_DURATION_MS);
  };

  const commitOrbDropWithSnap = (drag: {
    lastPosX: number;
    lastPosY: number;
    prevTime: number;
    vx: number;
    vy: number;
    maxW: number;
    maxH: number;
  }) => {
    const releaseStale = performance.now() - drag.prevTime > 90;
    const snapTarget = snapOrbToEdgeOrCorner({
      pos: { x: drag.lastPosX, y: drag.lastPosY },
      vx: releaseStale ? 0 : drag.vx,
      vy: releaseStale ? 0 : drag.vy,
      maxW: drag.maxW,
      maxH: drag.maxH,
      reserveBottomNav: keyboardMode === null,
    });

    pendingSnapFromRef.current = { x: drag.lastPosX, y: drag.lastPosY };
    setOrbPos(snapTarget);
    triggerOrbDropAnimation();
  };

  const handleOrbPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const bodyEl = appBodyRef.current;
    if (!bodyEl) return;

    setShowIntroGreeting(false);
    clearOrbHoldTimers();
    clearOrbDropTimer();
    stopCarryTiltLoop();
    pendingSnapFromRef.current = null;

    // Nếu người dùng bắt lại MIRA giữa lúc đang trượt hít về cạnh màn hình, giữ đúng tọa độ thị giác hiện tại
    let startPosX = orbPos.x;
    let startPosY = keyboardMode ? Math.min(orbPos.y, 440) : orbPos.y;
    if (orbSnapTimerRef.current !== null) {
      clearOrbSnapTimer();
      const computedTransform = window.getComputedStyle(e.currentTarget).transform;
      if (computedTransform && computedTransform !== 'none') {
        const matrix = new DOMMatrix(computedTransform);
        startPosX += matrix.m41;
        startPosY += matrix.m42;
        setOrbPos({ x: startPosX, y: startPosY });
      }
      e.currentTarget.style.transition = '';
      e.currentTarget.style.transform = '';
    }

    setIsOrbDropping(false);
    setOrbHoldPhase('idle');

    const rect = bodyEl.getBoundingClientRect();
    const maxW = bodyEl.offsetWidth || PHONE_SCREEN_W;
    const maxH = bodyEl.offsetHeight || PHONE_BODY_H;
    const scaleX = rect.width > 0 ? rect.width / maxW : 1;
    const scaleY = rect.height > 0 ? rect.height / maxH : 1;

    dragStateRef.current = {
      active: true,
      moved: false,
      holdReady: false,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPosX,
      startPosY,
      lastPosX: startPosX,
      lastPosY: startPosY,
      prevX: startPosX,
      prevY: startPosY,
      prevTime: performance.now(),
      vx: 0,
      vy: 0,
      tilt: 0,
      scaleX,
      scaleY,
      maxW,
      maxH,
    };

    e.currentTarget.setPointerCapture(e.pointerId);
    setIsOrbPressed(true);

    orbHoldHintTimerRef.current = window.setTimeout(() => {
      const currentDrag = dragStateRef.current;
      if (!currentDrag || !currentDrag.active || currentDrag.moved) return;
      setOrbHoldPhase('holding');
    }, ORB_HOLD_HINT_MS);

    orbHoldReadyTimerRef.current = window.setTimeout(() => {
      const currentDrag = dragStateRef.current;
      if (!currentDrag || !currentDrag.active || currentDrag.moved) return;
      currentDrag.holdReady = true;
      setOrbHoldPhase('ready');
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(14);
        }
      } catch {
        // Bỏ qua nếu thiết bị không hỗ trợ rung
      }
    }, ORB_HOLD_READY_MS);
  };

  const handleOrbPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = dragStateRef.current;
    if (!drag || !drag.active) return;

    const rawDx = e.clientX - drag.startClientX;
    const rawDy = e.clientY - drag.startClientY;
    const dist = Math.hypot(rawDx, rawDy);
    const dragThreshold = drag.holdReady ? 14 : 4;

    if (!drag.moved && dist > dragThreshold) {
      drag.moved = true;
      drag.holdReady = false;
      clearOrbHoldTimers();
      setOrbHoldPhase('idle');
      setIsCarryingOrb(true);
    }

    if (drag.moved) {
      const nextPos = clampOrbPosition(
        {
          x: drag.startPosX + rawDx / drag.scaleX,
          y: drag.startPosY + rawDy / drag.scaleY,
        },
        drag.maxW,
        drag.maxH
      );

      const now = performance.now();
      const dt = Math.max(8, now - drag.prevTime);
      const vx = (nextPos.x - drag.prevX) / dt;
      const vy = (nextPos.y - drag.prevY) / dt;
      const targetTilt = Math.max(-22, Math.min(22, -vx * 18));
      drag.vx = drag.vx * 0.4 + vx * 0.6;
      drag.vy = drag.vy * 0.4 + vy * 0.6;
      drag.tilt = drag.tilt * 0.45 + targetTilt * 0.55;
      drag.prevX = nextPos.x;
      drag.prevY = nextPos.y;
      drag.prevTime = now;
      drag.lastPosX = nextPos.x;
      drag.lastPosY = nextPos.y;

      const el = e.currentTarget;
      el.style.transition = '';
      el.style.transform = `translate3d(${(nextPos.x - drag.startPosX).toFixed(1)}px, ${(nextPos.y - drag.startPosY).toFixed(1)}px, 0)`;
      el.style.setProperty('--mira-carry-tilt', `${drag.tilt.toFixed(1)}deg`);
      scheduleCarryTiltDecay();
    }
  };

  const handleOrbPointerCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    clearOrbHoldTimers();
    stopCarryTiltLoop();
    const drag = dragStateRef.current;
    const wasMoved = Boolean(drag?.moved);
    dragStateRef.current = null;
    setIsOrbPressed(false);
    setIsCarryingOrb(false);
    setOrbHoldPhase('idle');
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (wasMoved && drag) {
      commitOrbDropWithSnap(drag);
    } else {
      e.currentTarget.style.transition = '';
      e.currentTarget.style.transform = '';
    }
  };

  const handleOrbPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    clearOrbHoldTimers();
    stopCarryTiltLoop();
    const drag = dragStateRef.current;
    if (!drag) {
      setOrbHoldPhase('idle');
      setIsOrbPressed(false);
      setIsCarryingOrb(false);
      return;
    }

    const wasMoved = drag.moved;
    const wasHoldReady = drag.holdReady;
    dragStateRef.current = null;
    setIsOrbPressed(false);
    setIsCarryingOrb(false);
    setOrbHoldPhase('idle');

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (wasMoved) {
      commitOrbDropWithSnap(drag);
      return;
    }

    e.currentTarget.style.transition = '';
    e.currentTarget.style.transform = '';

    if (wasHoldReady) {
      openMira('orb', 'voice');
      return;
    }

    openMira('orb', 'chat');
  };

  const unusedVoucherCount = wallet.vouchers.filter((v) => !v.used).length;

  const miraTransformOrigin =
    miraOrigin === 'header'
      ? '368px 20px'
      : `${Math.round(orbPos.x + ORB_SIZE / 2)}px ${Math.round(orbPos.y + ORB_SIZE / 2)}px`;

  const visualPhoneApp: PhoneAppId =
    phoneTransition.kind === 'opening'
      ? phoneTransition.app
      : phoneTransition.kind === 'closing'
        ? 'home'
        : phoneTransition.kind === 'switching'
          ? phoneTransition.toApp
          : activePhoneApp;
  const isPhoneHome = visualPhoneApp === 'home';
  const showHomeLayer =
    activePhoneApp === 'home' ||
    phoneTransition.kind === 'opening' ||
    phoneTransition.kind === 'closing';
  const showContactsLayer =
    activePhoneApp === 'contacts' ||
    (phoneTransition.kind === 'switching' && phoneTransition.fromApp === 'contacts');
  const contactsSwitchingOut =
    phoneTransition.kind === 'switching' && phoneTransition.fromApp === 'contacts';
  const contactsAnimClass =
    phoneTransition.kind === 'opening' && phoneTransition.app === 'contacts'
      ? 'pointer-events-none ios-app-open-spring'
      : phoneTransition.kind === 'closing' && phoneTransition.app === 'contacts'
        ? 'pointer-events-none ios-app-close-spring'
        : contactsSwitchingOut
          ? 'pointer-events-none ios-app-switch-out'
          : '';
  const contactsOriginStyle =
    (phoneTransition.kind === 'opening' || phoneTransition.kind === 'closing') &&
    phoneTransition.app === 'contacts'
      ? ({
          '--ios-origin-x': `${phoneTransition.originX}px`,
          '--ios-origin-y': `${phoneTransition.originY}px`,
        } as React.CSSProperties)
      : undefined;
  const momoAnimClass =
    phoneTransition.kind === 'opening' && phoneTransition.app === 'momo'
      ? 'pointer-events-none ios-app-open-spring'
      : phoneTransition.kind === 'closing' && phoneTransition.app === 'momo'
        ? 'pointer-events-none ios-app-close-spring'
        : phoneTransition.kind === 'switching' && phoneTransition.toApp === 'momo'
          ? 'pointer-events-none ios-app-switch-in'
          : '';
  const momoOriginStyle =
    (phoneTransition.kind === 'opening' || phoneTransition.kind === 'closing') &&
    phoneTransition.app === 'momo'
      ? ({
          '--ios-origin-x': `${phoneTransition.originX}px`,
          '--ios-origin-y': `${phoneTransition.originY}px`,
        } as React.CSSProperties)
      : undefined;

  const statusBarBg =
    visualPhoneApp === 'home'
      ? 'bg-transparent text-white'
      : visualPhoneApp === 'contacts'
        ? 'bg-[#F2F2F7] text-slate-950'
        : miraOpen && !miraClosing
          ? 'bg-[#FDF5FB] text-slate-950'
          : activeTab === 'home'
            ? 'bg-[#EAF8D6] text-slate-950'
            : activeTab === 'offers'
              ? 'bg-[#DCEEFF] text-slate-950'
              : 'bg-[#FCEBF5] text-slate-950';

  const scaledWidth = Math.round(PHONE_OUTER_W * viewport.scale);
  const scaledHeight = Math.round(PHONE_OUTER_H * viewport.scale);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#ECEEF4] sm:px-3 sm:py-4">
      {/* Hộp giữ kích thước sau khi scale để căn giữa khít theo chiều cao màn hình */}
      <div
        className={cn(viewport.isMobile ? 'h-dvh w-full' : 'relative shrink-0')}
        style={
          viewport.isMobile
            ? undefined
            : {
                width: `${scaledWidth}px`,
                height: `${scaledHeight}px`,
              }
        }
      >
        {/* Khung iPhone 17 Pro Max chuẩn tỷ lệ 19.5:9 */}
        <div
          className={cn(
            'relative flex flex-col bg-[#1A1A1F] origin-top-left',
            viewport.isMobile
              ? 'h-dvh w-full bg-[#F5F6FA]'
              : 'rounded-[54px] p-[8px] shadow-[0_28px_70px_-15px_rgba(15,23,42,0.42)] ring-1 ring-white/20'
          )}
          style={
            viewport.isMobile
              ? undefined
              : {
                  width: `${PHONE_OUTER_W}px`,
                  height: `${PHONE_OUTER_H}px`,
                  transform: `scale(${viewport.scale})`,
                }
          }
        >
          {/* Nút cạnh sườn giả lập iPhone trên desktop */}
          {!viewport.isMobile && (
            <>
              <span
                aria-hidden="true"
                className="absolute -left-[3px] top-[148px] h-7 w-[3px] rounded-l-sm bg-slate-700"
              />
              <span
                aria-hidden="true"
                className="absolute -left-[3px] top-[196px] h-12 w-[3px] rounded-l-sm bg-slate-700"
              />
              <span
                aria-hidden="true"
                className="absolute -left-[3px] top-[256px] h-12 w-[3px] rounded-l-sm bg-slate-700"
              />
              <span
                aria-hidden="true"
                className="absolute -right-[3px] top-[220px] h-16 w-[3px] rounded-r-sm bg-slate-700"
              />
            </>
          )}

          {/* Màn hình chính bên trong khung iPhone */}
          <div
            className={cn(
              'relative flex flex-1 flex-col overflow-hidden transition-colors duration-300',
              isPhoneHome ? 'bg-[#171E3E]' : 'bg-[#F5F6FA]',
              viewport.isMobile ? 'h-full w-full' : 'rounded-[46px]'
            )}
          >
            {/* Dynamic Island Face ID Lottie nổi ở đỉnh notch khi xác nhận chuyển tiền */}
            <DynamicIslandFaceId
              active={faceIdActive}
              onVerified={() => resolveFaceIdAuth(true)}
              onComplete={() => {
                resolveFaceIdAuth(true);
                setFaceIdActive(false);
              }}
            />

            {/* iOS Status Bar + Dynamic Island giống iPhone 17 Pro Max */}
            <header
              className={cn(
                'relative z-20 flex shrink-0 items-center justify-between px-6 pb-2 pt-2.5 text-[12px] font-bold transition-colors duration-300',
                statusBarBg
              )}
            >
              <div className="flex w-20 items-center gap-1">
                <span>20:52</span>
                <BellOff className={cn('size-3', isPhoneHome ? 'text-white/80' : 'text-slate-700')} />
              </div>

              {/* Dynamic Island */}
              <div
                aria-hidden="true"
                className="relative flex h-[27px] w-[106px] items-center justify-end rounded-full bg-black pr-2.5 shadow-inner"
              >
                {IS_MIRA_DEBUG_ENABLED && debugOpen && (
                  <span className="absolute left-2 rounded-full bg-amber-400 px-1.5 py-[1px] text-[8px] font-black tracking-tight text-slate-950">
                    DEBUG
                  </span>
                )}
                <span className="size-2.5 rounded-full bg-[#15182B] ring-1 ring-slate-800" />
              </div>

              {/* Cột sóng + Wifi + Pin 88% kiểu iOS */}
              <div className="flex w-20 items-center justify-end gap-1.5">
                <div className="flex items-end gap-[1.5px]" aria-hidden="true">
                  <span className={cn('h-1.5 w-[2px] rounded-xs', isPhoneHome ? 'bg-white' : 'bg-slate-900')} />
                  <span className={cn('h-2 w-[2px] rounded-xs', isPhoneHome ? 'bg-white' : 'bg-slate-900')} />
                  <span className={cn('h-2.5 w-[2px] rounded-xs', isPhoneHome ? 'bg-white' : 'bg-slate-900')} />
                  <span className={cn('h-3 w-[2px] rounded-xs', isPhoneHome ? 'bg-white' : 'bg-slate-900')} />
                </div>
                <Wifi className={cn('size-3.5', isPhoneHome ? 'text-white' : 'text-slate-900')} />
                <span className="rounded-[5px] bg-[#FACC15] px-1.5 py-[1px] text-[10px] font-black leading-tight text-slate-950">
                  88
                </span>
              </div>
            </header>

            {/* Vùng nội dung ứng dụng + Modal + MIRA Chat (tự co lên khi bàn phím iOS bật) */}
            <div ref={appBodyRef} className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
              {showHomeLayer && (
                <div
                  key="phone-layer-home"
                  aria-hidden={activePhoneApp !== 'home' ? true : undefined}
                  className={cn(
                    'flex min-h-0 flex-col',
                    activePhoneApp === 'home' && phoneTransition.kind === 'idle'
                      ? 'relative flex-1'
                      : 'pointer-events-none absolute inset-0 z-0',
                    phoneTransition.kind === 'opening' && 'ios-home-background-open',
                    phoneTransition.kind === 'closing' && 'ios-home-background-close'
                  )}
                >
                  <PhoneHomeScreen
                    lang={lang}
                    wallet={wallet}
                    onOpenApp={(app, originEl) => openPhoneApp(app, originEl)}
                  />
                </div>
              )}

              {showContactsLayer && (
                <div
                  key="phone-layer-contacts"
                  aria-hidden={contactsSwitchingOut ? true : undefined}
                  className={cn(
                    'flex min-h-0 flex-col overflow-hidden bg-[#F2F2F7]',
                    contactsSwitchingOut
                      ? 'absolute inset-0 z-0'
                      : phoneTransition.kind !== 'idle'
                        ? 'absolute inset-0 z-10'
                        : 'relative flex-1',
                    contactsAnimClass
                  )}
                  style={contactsOriginStyle}
                >
                  {((phoneTransition.kind === 'opening' && phoneTransition.app === 'contacts') ||
                    (phoneTransition.kind === 'closing' && phoneTransition.app === 'contacts')) && (
                    <div
                      aria-hidden="true"
                      className={cn(
                        'pointer-events-none absolute inset-0 z-50 flex items-center justify-center bg-[#E8E5DF]',
                        phoneTransition.kind === 'opening'
                          ? 'ios-app-splash-out'
                          : 'ios-app-splash-in'
                      )}
                    >
                      <ContactsAppIcon className="size-40 rounded-none shadow-none" />
                    </div>
                  )}
                  <PhoneContactsApp
                    lang={lang}
                    wallet={wallet}
                    onUpdateWallet={handleUpdateWallet}
                    onGoHome={goToPhoneHome}
                    onTransferViaMoMo={(contact) => {
                      openPhoneApp('momo');
                      setActiveTab('home');
                      openFlow({
                        type: 'transfer',
                        mode: 'momo',
                        prefillRecipient: {
                          id: contact.id,
                          name: contact.name,
                          phone_or_account: contact.phone,
                          channel: 'Ví MoMo',
                          avatar_bg: contact.avatar_color ?? 'bg-sky-500 text-white',
                          initials: contact.name.slice(0, 2).toUpperCase(),
                        },
                      });
                    }}
                  />
                </div>
              )}

              {activePhoneApp === 'momo' && (
                <div
                  key="phone-layer-momo"
                  className={cn(
                    'flex min-h-0 flex-col overflow-hidden bg-[#F5F6FA]',
                    phoneTransition.kind !== 'idle'
                      ? 'absolute inset-0 z-10'
                      : 'relative flex-1',
                    momoAnimClass
                  )}
                  style={momoOriginStyle}
                >
                  {((phoneTransition.kind === 'opening' && phoneTransition.app === 'momo') ||
                    (phoneTransition.kind === 'closing' && phoneTransition.app === 'momo')) && (
                    <div
                      aria-hidden="true"
                      className={cn(
                        'pointer-events-none absolute inset-0 z-[60] flex items-center justify-center bg-[#A50064]',
                        phoneTransition.kind === 'opening'
                          ? 'ios-app-splash-out'
                          : 'ios-app-splash-in'
                      )}
                    >
                      <MoMoAppIcon className="size-40 rounded-none shadow-none" />
                    </div>
                  )}
                  {/* Nội dung 4 Tab chính */}
              <main className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
                <div key={activeTab} className="mira-step-in min-h-full">
                  {activeTab === 'home' && (
                    <HomeTab
                      lang={lang}
                      wallet={wallet}
                      hideBalance={hideBalance}
                      onToggleHideBalance={() => setHideBalance((prev) => !prev)}
                      onOpenFlow={openFlow}
                      onSwitchTab={setActiveTab}
                      onOpenMira={() => openMira('header')}
                    />
                  )}
                  {activeTab === 'offers' && (
                    <OffersTab
                      lang={lang}
                      vouchers={wallet.vouchers}
                      momoXu={wallet.momo_xu ?? 461}
                      dailyCheckinClaimed={wallet.daily_checkin_claimed ?? false}
                      onClaimDailyCheckin={() =>
                        handleUpdateWallet((prev) => ({
                          ...prev,
                          momo_xu: (prev.momo_xu ?? 461) + 50,
                          daily_checkin_claimed: true,
                        }))
                      }
                      onRedeemXuDeal={(deal) => {
                        const currentXu = wallet.momo_xu ?? 461;
                        if (currentXu < deal.cost_xu) return false;
                        handleUpdateWallet((prev) => ({
                          ...prev,
                          momo_xu: (prev.momo_xu ?? 461) - deal.cost_xu,
                          vouchers: [
                            {
                              id: deal.id,
                              title: deal.title,
                              description: deal.description,
                              discount_amount: deal.discount_amount,
                              min_spend: deal.min_spend,
                              applicable_for: deal.applicable_for,
                              expires_label: 'HSD: 31/12/2026',
                              used: false,
                              brand: deal.brand,
                            },
                            ...prev.vouchers,
                          ],
                        }));
                        return true;
                      }}
                      onApplyPromoCode={(code) => {
                        const exists = wallet.vouchers.some((v) => v.id === `promo_${code}`);
                        if (exists) {
                          return { ok: false, message: `Mã "${code}" đã có trong Quà của tôi.` };
                        }
                        handleUpdateWallet((prev) => ({
                          ...prev,
                          vouchers: [
                            {
                              id: `promo_${code}`,
                              title: `Mã quà tặng ${code} — Giảm 30.000đ`,
                              description: 'Áp dụng thanh toán hóa đơn hoặc Quét QR MoMo',
                              discount_amount: 30_000,
                              min_spend: 50_000,
                              applicable_for: 'all',
                              expires_label: 'HSD: 31/12/2026',
                              used: false,
                            },
                            ...prev.vouchers,
                          ],
                        }));
                        return {
                          ok: true,
                          message: `Đã thêm thẻ quà "${code}" (-30.000đ) vào Quà của tôi!`,
                        };
                      }}
                      onUseVoucher={openFlow}
                      onSwitchTab={setActiveTab}
                      onOpenMira={() => openMira('header')}
                    />
                  )}
                  {activeTab === 'history' && (
                    <HistoryTab
                      lang={lang}
                      transactions={wallet.transactions}
                      onOpenReceipt={(txId) => openFlow({ type: 'receipt', txId })}
                      onOpenFlow={openFlow}
                    />
                  )}
                  {activeTab === 'profile' && (
                    <ProfileTab
                      lang={lang}
                      onChangeLang={setLang}
                      wallet={wallet}
                      onSetDefaultBank={handleSetDefaultBank}
                      onOpenFlow={openFlow}
                      onSwitchTab={setActiveTab}
                      onResetWallet={handleResetWallet}
                    />
                  )}
                </div>
              </main>

              {/* Thanh điều hướng dưới cùng (tạm ẩn khi bàn phím iOS đang mở) */}
              {!keyboardMode && (
                <nav
                  aria-label="Điều hướng Ví MoMo"
                  className="relative z-20 shrink-0 border-t border-slate-200/80 bg-white px-2 pt-1.5"
                >
                  <div className="grid grid-cols-5 items-end">
                    <NavTabButton
                      label="MoMo"
                      active={activeTab === 'home'}
                      onClick={() => setActiveTab('home')}
                      icon={Home}
                    />
                    <NavTabButton
                      label={lang === 'en' ? 'Offers' : 'Ưu đãi'}
                      active={activeTab === 'offers'}
                      hasDot={unusedVoucherCount > 0}
                      onClick={() => setActiveTab('offers')}
                      icon={Gift}
                    />

                    <div className="flex flex-col items-center">
                      <button
                        type="button"
                        onClick={() => openFlow({ type: 'qr' })}
                        className="-mt-6 flex size-[52px] items-center justify-center rounded-full bg-gradient-to-br from-[#F0369B] to-[#D82D8B] text-white shadow-[0_6px_16px_rgba(216,45,139,0.38)] ring-4 ring-white transition hover:brightness-105 active:scale-95 cursor-pointer"
                        aria-label={lang === 'en' ? 'MoMo QR Pay' : 'Mã QR MoMo'}
                      >
                        <QrCode className="size-6" />
                      </button>
                      <span className="mt-1 text-[10px] font-bold text-[#D82D8B]">
                        {lang === 'en' ? 'Scan QR' : 'Mã QR MoMo'}
                      </span>
                    </div>

                    <NavTabButton
                      label={lang === 'en' ? 'History' : 'Giao dịch'}
                      active={activeTab === 'history'}
                      onClick={() => setActiveTab('history')}
                      icon={Clock}
                    />
                    <NavTabButton
                      label={lang === 'en' ? 'Me' : 'Tôi'}
                      active={activeTab === 'profile'}
                      onClick={() => setActiveTab('profile')}
                      icon={User}
                    />
                  </div>

                  {/* Thanh Home Indicator iOS (bấm để quay về Màn hình chính điện thoại) */}
                  <IosHomeIndicator
                    onPress={goToPhoneHome}
                    label={lang === 'en' ? 'Return to iPhone Home Screen' : 'Về màn hình chính điện thoại'}
                    className="mt-1"
                  />
                </nav>
              )}

              {/* Icon tròn AI MIRA nổi góc dưới phải: chạm để chat, đè lâu để nói, kéo để nhấc xách gáy & di chuyển tức thì 0ms */}
              <button
                ref={orbButtonRef}
                type="button"
                onPointerDown={handleOrbPointerDown}
                onPointerMove={handleOrbPointerMove}
                onPointerUp={handleOrbPointerUp}
                onPointerCancel={handleOrbPointerCancel}
                onContextMenu={(e) => e.preventDefault()}
                aria-label="Trợ thủ AI MIRA - chạm để mở chat, giữ đè để nói chuyện bằng giọng nói hoặc kéo để di chuyển"
                className={cn(
                  'group absolute z-[35] flex flex-col items-center touch-none select-none transition-opacity duration-200',
                  miraOpen && !miraClosing
                    ? 'pointer-events-none opacity-0'
                    : 'opacity-100',
                  isCarryingOrb ? 'cursor-grabbing' : isOrbPressed || orbHoldPhase !== 'idle' ? 'cursor-pointer' : 'cursor-grab'
                )}
                style={{
                  left: `${orbPos.x}px`,
                  top: `${keyboardMode ? Math.min(orbPos.y, 440) : orbPos.y}px`,
                  width: `${ORB_SIZE}px`,
                }}
              >
                {orbHoldPhase !== 'idle' && (
                  <>
                    {/* Hào quang phản hồi lúc người dùng đang đè vào icon MIRA */}
                    <span
                      aria-hidden="true"
                      className={cn(
                        'pointer-events-none absolute -inset-2 rounded-full transition-all',
                        orbHoldPhase === 'ready'
                          ? 'mira-voice-ripple border-2 border-[#D82D8B]/70 bg-[#D82D8B]/20'
                          : 'bg-pink-400/20 ring-2 ring-[#D82D8B]/40'
                      )}
                    />
                    <span
                      role="status"
                      aria-live="polite"
                      className={cn(
                        'mira-hold-pill-in pointer-events-none absolute z-30 flex items-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-extrabold shadow-xl ring-1',
                        orbPos.y < 76 ? 'top-full mt-2.5' : 'bottom-full mb-2.5',
                        orbPos.x > PHONE_SCREEN_W - 150
                          ? 'right-0'
                          : orbPos.x < 70
                            ? 'left-0'
                            : 'left-1/2 -translate-x-1/2',
                        orbHoldPhase === 'ready'
                          ? 'bg-gradient-to-r from-[#D82D8B] via-[#A855F7] to-[#2563EB] text-white ring-white/50'
                          : 'bg-slate-900/92 text-white ring-white/25 backdrop-blur-md'
                      )}
                    >
                      <Mic
                        className={cn(
                          'size-3.5 shrink-0',
                          orbHoldPhase === 'ready' ? 'animate-bounce' : 'animate-pulse text-pink-400'
                        )}
                      />
                      <span>
                        {orbHoldPhase === 'ready'
                          ? lang === 'en'
                            ? 'Release to talk'
                            : 'Thả để nói ngay'
                          : lang === 'en'
                            ? 'Hold to speak...'
                            : 'Giữ để nói...'}
                      </span>
                      {orbHoldPhase === 'holding' && (
                        <span
                          aria-hidden="true"
                          className="mira-hold-fill absolute inset-x-0 bottom-0 h-[2.5px] bg-gradient-to-r from-pink-400 via-fuchsia-400 to-sky-400"
                        />
                      )}
                    </span>
                  </>
                )}

                {showIntroGreeting &&
                  orbHoldPhase === 'idle' &&
                  !isCarryingOrb &&
                  !isOrbPressed &&
                  !miraOpen && (
                    <span
                      role="status"
                      aria-live="polite"
                      className={cn(
                        'mira-greeting-bubble-in pointer-events-none absolute z-30 flex items-center gap-1.5 whitespace-nowrap rounded-2xl border border-pink-200/90 bg-white/95 px-3 py-1.5 text-[11px] font-bold text-slate-900 shadow-[0_8px_22px_rgba(216,45,139,0.18)] backdrop-blur-md',
                        orbPos.y < 76 ? 'top-full mt-2.5' : 'bottom-full mb-2.5',
                        orbPos.x > PHONE_SCREEN_W - 175
                          ? 'right-0'
                          : orbPos.x < 70
                            ? 'left-0'
                            : 'left-1/2 -translate-x-1/2'
                      )}
                    >
                      <span>
                        {lang === 'en'
                          ? `Hi ${formatGreetingName(wallet.profile.full_name)}!`
                          : `Xin chào ${formatGreetingName(wallet.profile.full_name)}!`}
                      </span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          'absolute size-2 rotate-45 border-pink-200/90 bg-white/95',
                          orbPos.y < 76
                            ? '-top-[5px] border-l border-t'
                            : '-bottom-[5px] border-b border-r',
                          orbPos.x > PHONE_SCREEN_W - 175
                            ? 'right-4'
                            : orbPos.x < 70
                              ? 'left-4'
                              : 'left-1/2 -translate-x-1/2'
                        )}
                      />
                    </span>
                  )}

                <span
                  className={cn(
                    'flex flex-col items-center transition-transform duration-150',
                    miraOpen && !miraClosing
                      ? 'scale-50'
                      : orbHoldPhase === 'ready'
                        ? 'scale-[1.16]'
                        : orbHoldPhase === 'holding'
                          ? 'scale-110'
                          : isCarryingOrb
                            ? 'scale-[1.06]'
                            : 'group-hover:scale-105'
                  )}
                >
                  <MiraOrbIcon
                    size="md"
                    behavior={
                      miraOpen
                        ? 'idle'
                        : isCarryingOrb
                          ? 'carried'
                          : isOrbDropping
                            ? 'dropped'
                            : orbHoldPhase !== 'idle' || isOrbPressed
                              ? 'idle'
                              : showIntroGreeting
                                ? 'greeting'
                                : 'auto'
                    }
                    autoMode="full"
                    isActive={isCarryingOrb || orbHoldPhase !== 'idle'}
                  />
                  <span
                    className={cn(
                      'relative z-20 -mt-1 rounded-full border border-white/85 px-2.5 py-[1.5px] text-[8.5px] font-black tracking-wider text-white shadow-[0_4px_10px_rgba(165,0,100,0.3)] transition-all duration-150',
                      isCarryingOrb && 'translate-y-1 scale-95 opacity-80',
                      orbHoldPhase === 'ready'
                        ? 'bg-[#D82D8B]'
                        : orbHoldPhase === 'holding'
                          ? 'bg-[#A50064]'
                          : 'bg-gradient-to-r from-[#8E0052] to-[#C21872]'
                    )}
                  >
                    {orbHoldPhase === 'ready' ? 'VOICE' : 'MIRA'}
                  </span>
                </span>
              </button>

              {/* Modal tác vụ thanh toán / chuyển tiền / hóa đơn / QR */}
              <WalletFlowModal
                activeFlow={activeFlow}
                isClosing={flowClosing}
                wallet={wallet}
                onClose={() => closeFlow()}
                onUpdateWallet={handleUpdateWallet}
                onAuthenticateFaceId={authenticateFaceId}
                onSwitchFlow={(flow) => {
                  if (!flow) {
                    closeFlow();
                    return;
                  }
                  if (flow.type === 'receipt') {
                    handleDismissKeyboard();
                  }
                  openFlow(flow);
                }}
                debugForm={
                  IS_MIRA_DEBUG_ENABLED && debugOpen ? debugForm : null
                }
                onDebugLiveEval={(evalResult, ctx) => {
                  if (IS_MIRA_DEBUG_ENABLED && debugOpen) {
                    setLiveDebugResult(buildLiveDebugResultFromEval(evalResult, debugForm, ctx));
                  }
                }}
              />

              {/* Màn hình Trợ thủ AI - MIRA (hiệu ứng bật mở mượt từ vị trí icon MIRA) */}
              {miraOpen && (
                <div className="absolute inset-0 z-50 flex flex-col overflow-hidden">
                  <MiraChatModal
                    key={miraSessionKey}
                    open={miraOpen}
                    isClosing={miraClosing}
                    entryMode={miraEntryMode}
                    hideHomeIndicator={keyboardMode !== null}
                    transformOrigin={miraTransformOrigin}
                    lang={lang}
                    onChangeLang={setLang}
                    wallet={wallet}
                    messages={miraMessages}
                    onAppendMessages={(newMsgs) =>
                      setMiraMessages((prev) => [...prev, ...newMsgs])
                    }
                    onClearMessages={() => setMiraMessages([])}
                    onClose={() => closeMira()}
                    onGoHome={() => closeMira({ targetTab: 'home' })}
                    onGoPhoneHome={goToPhoneHome}
                    onTriggerFlow={(flow) => {
                      closeMira();
                      openFlow(flow);
                    }}
                    onSwitchTab={(tab) => closeMira({ targetTab: tab })}
                  />
                </div>
              )}
                </div>
              )}
            </div>

            {/* Bàn phím ảo iOS bật tự động khi bấm vào bất kỳ ô nhập liệu nào trên desktop */}
            {!viewport.isMobile && (
              <IosVirtualKeyboard
                mode={keyboardMode}
                lang={lang}
                enterLabel={keyboardEnterLabel}
                onKeyChar={handleVirtualKeyChar}
                onBackspace={handleVirtualBackspace}
                onEnter={handleVirtualEnter}
                onDismiss={handleDismissKeyboard}
                onToggleLang={() => setLang((prev) => (prev === 'vi' ? 'en' : 'vi'))}
                onMicAction={handleVirtualMic}
              />
            )}
          </div>
        </div>
      </div>

      {!viewport.isMobile && (
        <div className="mt-2 hidden items-center gap-2.5 text-[11px] font-medium text-slate-500 sm:flex">
          <span>
            {lang === 'en'
              ? 'iPhone 17 Pro Max · Tap MIRA to chat · Hold to speak · Drag anywhere'
              : 'iPhone 17 Pro Max · Chạm MIRA để chat · Giữ đè để nói · Kéo di chuyển'}
          </span>
          <div className="flex items-center rounded-full bg-white p-0.5 shadow-xs ring-1 ring-slate-200">
            <button
              type="button"
              onClick={() => setLang('vi')}
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-bold transition cursor-pointer',
                lang === 'vi' ? 'bg-[#D82D8B] text-white' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              VI
            </button>
            <button
              type="button"
              onClick={() => setLang('en')}
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-bold transition cursor-pointer',
                lang === 'en' ? 'bg-[#D82D8B] text-white' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              EN
            </button>
          </div>
        </div>
      )}
      {IS_MIRA_DEBUG_ENABLED && (
        <MiraDebugPanel
          isOpen={debugOpen}
          onOpenChange={setDebugOpen}
          form={debugForm}
          onFormChange={setDebugForm}
          externalResult={liveDebugResult}
          onFillToPhone={(f) => {
            openPhoneApp('momo');
            closeMira({ immediate: true });
            openFlow({
              type: 'transfer',
              mode: f.transfer.channel === 'MOMO_ON_US' ? 'momo' : 'bank',
              prefillRecipient: {
                id: `debug_${f.presetId}`,
                name: f.recipient.displayName || 'NGUYEN VAN DEMO',
                phone_or_account: f.recipient.accountNumber || '0909123456',
                channel: f.transfer.channel === 'MOMO_ON_US' ? 'Ví MoMo' : 'Ngân hàng',
                bank_name:
                  f.transfer.channel === 'MOMO_ON_US'
                    ? undefined
                    : f.recipient.bankOrWalletCode || 'Vietcombank',
                avatar_bg: 'bg-[#D82D8B]',
                initials: 'DB',
                amount: f.transfer.amount,
                note: f.transfer.note || f.content.message || 'Chuyển tiền qua MoMo',
              },
            });
          }}
        />
      )}
    </div>
  );
}

function NavTabButton({
  label,
  active,
  hasDot,
  onClick,
  icon: Icon,
}: {
  label: string;
  active: boolean;
  hasDot?: boolean;
  onClick: () => void;
  icon: React.ComponentType<{ className?: string }>;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'relative flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-bold transition cursor-pointer',
        active ? 'text-[#D82D8B]' : 'text-slate-500 hover:text-slate-700'
      )}
    >
      {active && (
        <span
          aria-hidden="true"
          className="absolute -top-1.5 h-[2.5px] w-8 rounded-full bg-[#D82D8B]"
        />
      )}
      <div className="relative">
        <Icon className="size-5" />
        {hasDot && (
          <span className="absolute -right-1 -top-0.5 size-2 rounded-full bg-rose-500 ring-1 ring-white" />
        )}
      </div>
      <span>{label}</span>
    </button>
  );
}
