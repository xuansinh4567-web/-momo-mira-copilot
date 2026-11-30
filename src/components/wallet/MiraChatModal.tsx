'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Home,
  Menu,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Square,
  Star,
} from 'lucide-react';
import { ActiveFlowModal, AppLang, WalletState, WalletTab } from '@/types/wallet';
import { scanPhishingMessage } from '@/lib/risk-engine';
import { SEED_RECIPIENT_INTEL } from '@/lib/db/seed-data';
import { cn, formatVnd } from '@/lib/utils';
import { MiraOrbIcon } from './MiraOrbIcon';

interface MiraMessageAction {
  label: string;
  flow?: ActiveFlowModal;
  tab?: WalletTab;
}

export interface MiraMessage {
  id: string;
  sender: 'user' | 'mira';
  text: string;
  viaVoice?: boolean;
  action?: MiraMessageAction;
}

interface MiraChatModalProps {
  open: boolean;
  isClosing?: boolean;
  hideHomeIndicator?: boolean;
  transformOrigin?: string;
  lang: AppLang;
  onChangeLang: (lang: AppLang) => void;
  wallet: WalletState;
  messages: MiraMessage[];
  onAppendMessages: (newMessages: MiraMessage[]) => void;
  onClearMessages: () => void;
  onClose: () => void;
  onGoHome: () => void;
  onTriggerFlow: (flow: ActiveFlowModal) => void;
  onSwitchTab: (tab: WalletTab) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

interface VoiceSessionControl {
  cancelled: boolean;
  submitted: boolean;
  latestText: string;
  flushTimer: number | null;
}

const QUICK_PROMPTS: Record<AppLang, string[]> = {
  vi: [
    'Số dư ví hiện tại bao nhiêu?',
    'Tôi có hóa đơn nào chưa trả?',
    'Chuyển 200k cho Đạt Thành',
    'Nạp tiền điện thoại 100k',
    'Tháng này đã chi những gì?',
  ],
  en: [
    'What is my wallet balance?',
    'Do I have any unpaid bills?',
    'Transfer 200k to Đạt Thành',
    'Top up mobile phone 100k',
    'Show my spending history',
  ],
};

function getShortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return parts[parts.length - 1] ?? 'bạn';
}

function createMsgId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`;
}

function looksEnglish(text: string): boolean {
  return /\b(hi|hello|hey|balance|how much|transfer|send|bill|electricity|water|mobile|top up|topup|history|spend|spending|offer|voucher|lucky|qr|pay|check)\b/i.test(
    text
  );
}

function buildMiraReply(
  prompt: string,
  wallet: WalletState,
  lang: AppLang
): { message: MiraMessage; isGenericFallback: boolean } {
  const raw = prompt.trim();
  const q = raw.toLowerCase();
  const replyInEn = lang === 'en' || looksEnglish(q);
  const shortName = getShortName(wallet.profile.full_name);
  const unpaidBills = wallet.pending_bills.filter((b) => !b.paid);
  const unusedVouchers = wallet.vouchers.filter((v) => !v.used);

  let text = '';
  let action: MiraMessageAction | undefined;

  const isGreeting =
    /^(alo|a lô|xin chào|chào|chào bạn|hi|hello|hey|mira)[.!?\s]*$/i.test(q);
  const scanResult = scanPhishingMessage(raw, SEED_RECIPIENT_INTEL);

  let isGenericFallback = false;
  if (scanResult.severity !== 'SAFE') {
    const flaggedDomains = scanResult.urls_found
      .filter((u) => !u.is_official_momo)
      .map((u) => `• ${u.effective_domain}: ${u.reason}`)
      .join('\n');
    const flaggedAccts = scanResult.flagged_accounts
      .map(
        (f) =>
          `• STK ${f.account_number} (${f.intel.official_holder_name} — ${
            f.intel.external_intel_status === 'CLEAN'
              ? `${f.intel.active_scam_reports} cảnh báo cộng đồng`
              : f.intel.external_intel_status
          })`
      )
      .join('\n');
    const detailLines = [flaggedDomains, flaggedAccts].filter(Boolean).join('\n');
    text = detailLines ? `${scanResult.summary_vi}\n\n${detailLines}` : scanResult.summary_vi;
  } else if (isGreeting) {
    text = replyInEn
      ? `Hi ${shortName}! I'm MIRA and I'm listening. You can ask about your balance, unpaid bills, spending history, or ask me to open Transfer / Top-up / QR.`
      : `Chào ${shortName}! MIRA đang nghe đây. Bạn có thể hỏi số dư ví, hóa đơn chưa trả, lịch sử chi tiêu hoặc nhờ mở nhanh Chuyển tiền, Nạp ĐT, Quét QR nhé!`;
  } else if (
    q.includes('số dư') ||
    q.includes('còn bao nhiêu') ||
    q.includes('bao nhiêu tiền') ||
    q.includes('balance') ||
    q.includes('how much')
  ) {
    text = replyInEn
      ? `Hi ${shortName}, your MoMo Wallet currently holds ${formatVnd(
          wallet.wallet_balance
        )} and your Lucky Bag (Túi Thần Tài) has ${formatVnd(wallet.lucky_bag_balance)}.`
      : `Chào ${shortName}, Ví MoMo của bạn hiện có ${formatVnd(
          wallet.wallet_balance
        )} và Túi Thần Tài đang có ${formatVnd(wallet.lucky_bag_balance)}.`;
    action = {
      label: replyInEn ? 'Top up Wallet' : 'Nạp thêm vào Ví',
      flow: { type: 'topup' },
    };
  } else if (
    q.includes('hóa đơn') ||
    q.includes('điện') ||
    q.includes('nước') ||
    q.includes('bill') ||
    q.includes('electricity') ||
    q.includes('water')
  ) {
    if (unpaidBills.length === 0) {
      text = replyInEn
        ? `You're all caught up! There are no unpaid electricity or water bills for this billing period.`
        : `Tuyệt vời! Hiện tại bạn không còn hóa đơn Điện/Nước nào chờ thanh toán trong kỳ này.`;
    } else {
      const total = unpaidBills.reduce((acc, b) => acc + b.amount, 0);
      const list = unpaidBills
        .map((b) => `• ${b.provider_name}: ${formatVnd(b.amount)}`)
        .join('\n');
      text = replyInEn
        ? `You have ${unpaidBills.length} unpaid bill(s) totaling ${formatVnd(total)}:\n${list}`
        : `Bạn đang có ${unpaidBills.length} hóa đơn chờ thanh toán (tổng ${formatVnd(
            total
          )}):\n${list}`;
      action = {
        label: replyInEn ? 'Pay bills now' : 'Thanh toán hóa đơn ngay',
        flow: { type: 'bill', presetCategory: unpaidBills[0].category },
      };
    }
  } else if (q.includes('chuyển') || q.includes('transfer') || q.includes('send')) {
    const matchedContact = wallet.recent_contacts.find((c) => {
      const lowerName = c.name.toLowerCase();
      return (
        q.includes(lowerName) ||
        lowerName.split(' ').some((w) => w.length > 2 && q.includes(w))
      );
    });
    if (matchedContact) {
      text = replyInEn
        ? `MIRA found ${matchedContact.name} (${matchedContact.phone_or_account}) in your recent contacts. Tap below to open the transfer screen pre-filled!`
        : `MIRA đã tìm thấy ${matchedContact.name} (${matchedContact.phone_or_account}) trong danh bạ chuyển nhanh. Bấm nút bên dưới để mở màn hình chuyển tiền ngay nhé!`;
      action = {
        label: replyInEn ? `Transfer to ${matchedContact.name}` : `Chuyển cho ${matchedContact.name}`,
        flow: {
          type: 'transfer',
          mode: matchedContact.channel === 'Ngân hàng' ? 'bank' : 'momo',
          prefillRecipient: matchedContact,
        },
      };
    } else {
      text = replyInEn
        ? `Would you like to transfer to another MoMo wallet or a bank account? I can open Transfer right away.`
        : `Bạn muốn chuyển tiền qua Ví MoMo hay tài khoản Ngân hàng? MIRA có thể mở sẵn màn hình chuyển tiền cho bạn ngay.`;
      action = {
        label: replyInEn ? 'Open Transfer' : 'Mở màn hình Chuyển tiền',
        flow: { type: 'transfer', mode: 'momo' },
      };
    }
  } else if (
    (q.includes('nạp tiền') && (q.includes('điện thoại') || q.includes('đt') || q.includes('card'))) ||
    q.includes('top up mobile') ||
    q.includes('mobile')
  ) {
    text = replyInEn
      ? `You can top up Viettel, Mobifone, or Vinaphone directly from MoMo${
          unusedVouchers.length > 0 ? ` (${unusedVouchers.length} voucher(s) available)` : ''
        }.`
      : `Bạn có thể nạp tiền điện thoại Viettel, Mobifone, Vinaphone trực tiếp từ Ví MoMo${
          unusedVouchers.length > 0 ? ` (hiện còn ${unusedVouchers.length} thẻ quà ưu đãi)` : ''
        }.`;
    action = {
      label: replyInEn ? 'Mobile Top-up' : 'Nạp tiền điện thoại',
      flow: { type: 'bill', presetCategory: 'mobile' },
    };
  } else if (q.includes('túi thần tài') || q.includes('lucky')) {
    text = replyInEn
      ? `Your Túi Thần Tài balance is ${formatVnd(wallet.lucky_bag_balance)} (4.5%/year simulated yield).`
      : `Số dư Túi Thần Tài của bạn là ${formatVnd(wallet.lucky_bag_balance)} (lãi suất giả lập 4.5%/năm).`;
    action = {
      label: replyInEn ? 'Open Túi Thần Tài' : 'Mở Túi Thần Tài',
      flow: { type: 'lucky_bag' },
    };
  } else if (q.includes('nạp') || q.includes('rút') || q.includes('top up') || q.includes('withdraw')) {
    const isWithdraw = q.includes('rút') || q.includes('withdraw');
    text = replyInEn
      ? isWithdraw
        ? `You can withdraw up to ${formatVnd(wallet.wallet_balance)} to your linked bank with zero fee.`
        : `You can top up your MoMo Wallet for free from your default linked bank.`
      : isWithdraw
        ? `Bạn có thể rút tối đa ${formatVnd(wallet.wallet_balance)} về ngân hàng liên kết miễn phí.`
        : `Bạn có thể nạp tiền miễn phí từ ngân hàng liên kết mặc định vào Ví MoMo ngay.`;
    action = {
      label: replyInEn
        ? isWithdraw
          ? 'Withdraw to Bank'
          : 'Top up Wallet'
        : isWithdraw
          ? 'Rút tiền về Bank'
          : 'Nạp tiền vào Ví',
      flow: { type: isWithdraw ? 'withdraw' : 'topup' },
    };
  } else if (q.includes('qr')) {
    text = replyInEn
      ? `Do you want to scan a merchant QR code or show your personal QR code to receive money?`
      : `Bạn muốn quét mã QR thanh toán tại quầy hay mở mã QR cá nhân để nhận tiền?`;
    action = {
      label: replyInEn ? 'Open QR Scanner' : 'Mở Quét & Nhận QR',
      flow: { type: 'qr' },
    };
  } else if (
    q.includes('tiêu') ||
    q.includes('chi') ||
    q.includes('lịch sử') ||
    q.includes('giao dịch') ||
    q.includes('history') ||
    q.includes('spend')
  ) {
    const outTxs = wallet.transactions.filter((t) => t.direction === 'out');
    const totalOut = outTxs.reduce((acc, t) => acc + t.amount, 0);
    const latest = wallet.transactions[0];
    text = replyInEn
      ? `You've made ${outTxs.length} outgoing transaction(s) totaling ${formatVnd(totalOut)}.${
          latest ? ` Latest: "${latest.title}" (${formatVnd(latest.amount)}).` : ''
        }`
      : `Bạn đã thực hiện ${outTxs.length} giao dịch chi tiêu với tổng cộng ${formatVnd(
          totalOut
        )}.${latest ? ` Gần nhất là "${latest.title}" (${formatVnd(latest.amount)}).` : ''}`;
    action = {
      label: replyInEn ? 'View Transaction History' : 'Xem chi tiết Lịch sử',
      tab: 'history',
    };
  } else if (
    q.includes('ưu đãi') ||
    q.includes('voucher') ||
    q.includes('quà') ||
    q.includes('offer')
  ) {
    text = replyInEn
      ? `You have ${unusedVouchers.length} unused voucher(s) waiting in your Offers tab.`
      : `Bạn đang có ${unusedVouchers.length} thẻ quà chưa sử dụng trong ví Ưu đãi.`;
    action = { label: replyInEn ? 'View Offers' : 'Xem Ưu đãi của tôi', tab: 'offers' };
  } else {
    isGenericFallback = true;
    text = replyInEn
      ? `I heard "${raw}". Ask me about your wallet balance, unpaid bills, spending history, or say Transfer / Top-up / QR!`
      : `MIRA đã nhận yêu cầu "${raw}" của ${shortName}. Bạn có thể hỏi về số dư ví, hóa đơn điện/nước, lịch sử chi tiêu hoặc bảo mình mở Chuyển tiền, Nạp ĐT, Quét QR nhé!`;
  }

  return {
    message: {
      id: createMsgId('mira'),
      sender: 'mira',
      text,
      action,
    },
    isGenericFallback,
  };
}

export function MiraChatModal({
  open,
  isClosing = false,
  hideHomeIndicator = false,
  transformOrigin = '90% 85%',
  lang,
  onChangeLang,
  wallet,
  messages,
  onAppendMessages,
  onClearMessages,
  onClose,
  onGoHome,
  onTriggerFlow,
  onSwitchTab,
}: MiraChatModalProps) {
  const [inputText, setInputText] = useState('');
  const [showQuickMenu, setShowQuickMenu] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isReplying, setIsReplying] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceHint, setVoiceHint] = useState('');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceSessionRef = useRef<VoiceSessionControl | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  const isEn = lang === 'en';

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open]);

  useEffect(() => {
    if (!open || isClosing) return;
    // Tự động focus ô chat trên desktop để hiện bàn phím iOS giả lập giống MoMo thật
    const timer = window.setTimeout(() => {
      if (window.innerWidth >= 640) {
        chatInputRef.current?.focus();
      }
    }, 260);
    return () => window.clearTimeout(timer);
  }, [open, isClosing]);

  useEffect(() => {
    const handleKeyboardMic = () => {
      chatInputRef.current?.blur();
      document.getElementById('mira-voice-trigger-btn')?.click();
    };
    window.addEventListener('mira-voice-trigger', handleKeyboardMic);
    return () => window.removeEventListener('mira-voice-trigger', handleKeyboardMic);
  }, []);

  useEffect(() => {
    return () => {
      if (voiceSessionRef.current?.flushTimer) {
        window.clearTimeout(voiceSessionRef.current.flushTimer);
      }
      if (voiceSessionRef.current) {
        voiceSessionRef.current.cancelled = true;
      }
      recognitionRef.current?.abort();
    };
  }, []);

  if (!open) return null;

  const shortName = getShortName(wallet.profile.full_name);

  const submitPrompt = async (rawText: string, viaVoice = false) => {
    const clean = rawText.trim();
    if (!clean || isReplying) return;

    const userMsg: MiraMessage = {
      id: createMsgId('usr'),
      sender: 'user',
      text: clean,
      viaVoice,
    };
    const { message: localReply, isGenericFallback } = buildMiraReply(clean, wallet, lang);

    setInputText('');
    setLiveTranscript('');
    setShowQuickMenu(false);
    setVoiceHint('');

    if (!isGenericFallback) {
      onAppendMessages([userMsg, localReply]);
      return;
    }

    // Câu hỏi tự nhiên / chưa khớp lệnh ví -> gọi /api/mira/chat (Gemini + RAG + Guardrails)
    onAppendMessages([userMsg]);
    setIsReplying(true);
    try {
      const res = await fetch('/api/mira/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          userScopedActorId: wallet.profile.id,
          locale: lang,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { answer?: string };
        if (data.answer) {
          onAppendMessages([
            {
              id: createMsgId('mira'),
              sender: 'mira',
              text: data.answer,
            },
          ]);
          return;
        }
      }
      onAppendMessages([localReply]);
    } catch {
      onAppendMessages([localReply]);
    } finally {
      setIsReplying(false);
    }
  };

  const finalizeVoiceSession = (session: VoiceSessionControl) => {
    if (session.flushTimer !== null) {
      window.clearTimeout(session.flushTimer);
      session.flushTimer = null;
    }
    if (session.cancelled || session.submitted) return;
    session.submitted = true;
    setIsListening(false);
    recognitionRef.current = null;
    if (session.latestText.trim()) {
      submitPrompt(session.latestText, true);
    }
  };

  const abortVoiceCapture = () => {
    const session = voiceSessionRef.current;
    if (session) {
      session.cancelled = true;
      if (session.flushTimer !== null) {
        window.clearTimeout(session.flushTimer);
        session.flushTimer = null;
      }
    }
    recognitionRef.current?.abort();
    recognitionRef.current = null;
    setIsListening(false);
    setLiveTranscript('');
    setVoiceHint('');
  };

  const handleToggleVoice = () => {
    if (isListening) {
      const session = voiceSessionRef.current;
      const rec = recognitionRef.current;
      setIsListening(false);

      if (rec && session) {
        // Chỉ ra lệnh dừng để onend chốt câu cuối cùng 1 lần duy nhất (không gửi 2 lần)
        rec.stop();
        session.flushTimer = window.setTimeout(() => {
          finalizeVoiceSession(session);
        }, 450);
      } else if (session && session.latestText.trim()) {
        finalizeVoiceSession(session);
      }
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRec = win.SpeechRecognition ?? win.webkitSpeechRecognition;

    const session: VoiceSessionControl = {
      cancelled: false,
      submitted: false,
      latestText: '',
      flushTimer: null,
    };
    voiceSessionRef.current = session;

    setLiveTranscript('');
    setVoiceHint('');
    setIsListening(true);

    if (!SpeechRec) {
      setVoiceHint(
        isEn
          ? 'Browser voice recognition is unavailable here — tap a sample voice command below or type your message.'
          : 'Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói trực tiếp — hãy chọn nhanh câu nói mẫu bên dưới hoặc gõ vào ô chat.'
      );
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = isEn ? 'en-US' : 'vi-VN';
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        if (session.cancelled) return;
        let finalized = '';
        let interim = '';
        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i];
          if (item.isFinal) {
            finalized += item[0].transcript;
          } else {
            interim += item[0].transcript;
          }
        }
        const combined = (finalized || interim).trim();
        session.latestText = combined;
        setLiveTranscript(combined);
      };

      recognition.onerror = (err) => {
        if (session.cancelled) return;
        if (err.error === 'not-allowed' || err.error === 'audio-capture') {
          setVoiceHint(
            isEn
              ? 'Microphone access is blocked or unavailable — tap a sample phrase below to test.'
              : 'Chưa cấp quyền Micro hoặc không có Micro — bạn có thể bấm câu nói mẫu bên dưới để thử.'
          );
        } else if (err.error !== 'aborted') {
          setVoiceHint(
            isEn
              ? 'Could not catch that clearly. Please try again or pick a sample below.'
              : 'Chưa nghe rõ giọng nói, bạn thử nói lại hoặc chọn câu mẫu bên dưới nhé.'
          );
        }
      };

      recognition.onend = () => {
        finalizeVoiceSession(session);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setVoiceHint(
        isEn
          ? 'Could not start Microphone here — pick a sample voice command below.'
          : 'Không thể khởi động Micro trên môi trường này — hãy chọn nhanh câu nói mẫu bên dưới.'
      );
    }
  };

  const handleActionClick = (action: MiraMessageAction) => {
    if (action.flow) {
      abortVoiceCapture();
      onClose();
      onTriggerFlow(action.flow);
      return;
    }
    if (action.tab) {
      abortVoiceCapture();
      onClose();
      onSwitchTab(action.tab);
    }
  };

  return (
    <div
      className={cn(
        'absolute inset-0 z-50 flex flex-col bg-gradient-to-b from-[#FDF5FB] via-[#FAF6FD] to-[#FFFFFF] will-change-transform',
        isClosing ? 'animate-mira-close pointer-events-none' : 'animate-mira-open'
      )}
      style={{ transformOrigin }}
      role="dialog"
      aria-label={isEn ? 'AI Assistant - MIRA' : 'Trợ thủ AI - MIRA'}
    >
      {/* Top Header */}
      <div className="flex shrink-0 items-center justify-between px-3.5 pb-2.5 pt-1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              abortVoiceCapture();
              onClose();
            }}
            aria-label={isEn ? 'Back' : 'Quay lại'}
            className="flex size-8 items-center justify-center rounded-full bg-white/85 text-slate-700 shadow-xs hover:bg-white cursor-pointer"
          >
            <ArrowLeft className="size-4" />
          </button>
          <h2 className="text-[14px] font-bold text-slate-900">
            {isEn ? 'AI Assistant - MIRA' : 'Trợ thủ AI - MIRA'}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Nút chuyển nhanh ngôn ngữ Việt / Anh (đồng bộ cả Micro & Giao diện) */}
          <div
            className="flex items-center rounded-full bg-white/90 p-0.5 shadow-xs ring-1 ring-pink-100"
            role="group"
            aria-label={isEn ? 'Switch language' : 'Đổi ngôn ngữ'}
          >
            <button
              type="button"
              onClick={() => onChangeLang('vi')}
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-extrabold transition cursor-pointer',
                lang === 'vi' ? 'bg-[#D82D8B] text-white' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              VI
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-extrabold transition cursor-pointer',
                lang === 'en' ? 'bg-[#D82D8B] text-white' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              EN
            </button>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClearMessages}
              title={isEn ? 'New chat' : 'Cuộc trò chuyện mới'}
              aria-label={isEn ? 'New chat' : 'Cuộc trò chuyện mới'}
              className="flex size-7 items-center justify-center rounded-full bg-white/85 text-slate-600 shadow-xs hover:bg-white cursor-pointer"
            >
              <RotateCcw className="size-3.5" />
            </button>
          )}
          <span
            className="flex size-7 items-center justify-center rounded-full bg-white/85 text-slate-600 shadow-xs"
            aria-hidden="true"
          >
            <Star className="size-3.5" />
          </span>
          <button
            type="button"
            onClick={() => {
              abortVoiceCapture();
              onGoHome();
            }}
            aria-label={isEn ? 'Go to MoMo Home' : 'Về trang chủ MoMo'}
            className="flex size-7 items-center justify-center rounded-full bg-white/85 text-slate-700 shadow-xs hover:text-[#D82D8B] cursor-pointer"
          >
            <Home className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Nội dung trò chuyện */}
      <div className="relative min-h-0 flex-1 overflow-y-auto px-4 pb-3">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center pb-12">
            {/* Hào quang Apple Intelligence / Siri */}
            <div
              className="pointer-events-none absolute inset-x-6 top-1/4 h-56 rounded-full opacity-80 blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(236,72,153,0.22) 0%, rgba(168,85,247,0.24) 45%, rgba(56,189,248,0.18) 70%, rgba(255,255,255,0) 85%)',
              }}
            />

            <div className="relative flex max-w-[310px] items-start gap-3.5">
              <MiraOrbIcon size="lg" trackCursor className="mt-0.5" />
              <div>
                <p className="text-[20px] font-extrabold leading-snug tracking-tight text-slate-900">
                  {isEn
                    ? `Hi ${shortName}, how can MIRA help you today?`
                    : `Chào ${shortName}, MIRA có thể giúp gì cho bạn?`}
                </p>
                <p className="mt-2 text-xs text-slate-500">
                  {isEn ? (
                    <>
                      Tap <span className="font-bold text-[#D82D8B]">Speak</span> for Vietnamese or
                      English voice commands, or type below.
                    </>
                  ) : (
                    <>
                      Chạm nút <span className="font-bold text-[#D82D8B]">Nói</span> để ra lệnh
                      giọng nói Việt / Anh hoặc nhập câu hỏi ở bên dưới.
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 pt-2">
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id}
                  className={cn('flex flex-col', isUser ? 'items-end' : 'items-start')}
                >
                  <div
                    className={cn(
                      'max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed shadow-xs',
                      isUser
                        ? 'rounded-br-sm bg-gradient-to-br from-[#B80D6E] to-[#E12B8F] text-white'
                        : 'rounded-bl-sm border border-pink-100 bg-white text-slate-800'
                    )}
                  >
                    {!isUser && (
                      <div className="mb-1 flex items-center gap-1.5">
                        <MiraOrbIcon size="sm" className="size-4" />
                        <span className="text-[11px] font-bold text-[#A50064]">MIRA AI</span>
                      </div>
                    )}
                    <p className="whitespace-pre-line">{msg.text}</p>
                    {isUser && msg.viaVoice && (
                      <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-pink-100">
                        <Mic className="size-2.5" />{' '}
                        {isEn ? 'Voice input' : 'Nhập bằng giọng nói'}
                      </span>
                    )}
                  </div>

                  {msg.action && (
                    <button
                      type="button"
                      onClick={() => handleActionClick(msg.action!)}
                      className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-pink-200 bg-pink-50 px-3 py-1.5 text-xs font-bold text-[#A50064] shadow-xs hover:bg-pink-100 cursor-pointer"
                    >
                      <Sparkles className="size-3.5" />
                      {msg.action.label}
                    </button>
                  )}
                </div>
              );
            })}
            {isReplying && (
              <div className="flex flex-col items-start">
                <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-pink-100 bg-white px-3.5 py-2.5 text-[13px] text-slate-500 shadow-xs">
                  <div className="mb-1 flex items-center gap-1.5">
                    <MiraOrbIcon size="sm" className="size-4 animate-pulse" />
                    <span className="text-[11px] font-bold text-[#A50064]">MIRA AI</span>
                  </div>
                  <p>{isEn ? 'Thinking...' : 'MIRA đang trả lời...'}</p>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Bảng gợi ý nhanh */}
      {showQuickMenu && !isListening && (
        <div className="mx-3 mb-2 rounded-2xl border border-pink-100 bg-white p-2.5 shadow-lg">
          <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {isEn ? 'Suggested prompts for MIRA' : 'Câu hỏi gợi ý cho MIRA'}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS[lang].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => submitPrompt(prompt)}
                className="rounded-xl border border-pink-100 bg-pink-50/60 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:border-[#D82D8B] hover:text-[#A50064] cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Khung đang nghe Micro */}
      {isListening && (
        <div className="mx-3 mb-2 rounded-2xl border border-pink-200 bg-gradient-to-br from-pink-50 via-white to-violet-50 p-3 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="relative flex size-7 items-center justify-center rounded-full bg-[#D82D8B] text-white">
                <Mic className="size-3.5 animate-pulse" />
              </span>
              <div>
                <p className="text-xs font-bold text-slate-900">
                  {voiceHint
                    ? isEn
                      ? 'Quick Voice Samples'
                      : 'Chế độ nói nhanh (Giả lập)'
                    : isEn
                      ? 'MIRA is listening (English)...'
                      : 'MIRA đang lắng nghe (Tiếng Việt)...'}
                </p>
                {liveTranscript ? (
                  <p className="text-[11px] font-medium text-[#A50064]">“{liveTranscript}”</p>
                ) : (
                  <p className="text-[10px] text-slate-500">
                    {voiceHint ||
                      (isEn
                        ? 'Speak your request in English'
                        : 'Hãy nói yêu cầu của bạn bằng tiếng Việt')}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={abortVoiceCapture}
              aria-label={isEn ? 'Cancel voice input' : 'Hủy nghe giọng nói'}
              className="flex size-7 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
            >
              <MicOff className="size-3.5" />
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-pink-100 pt-2">
            <span className="w-full text-[10px] font-semibold text-slate-400">
              {isEn ? 'Or tap a sample command:' : 'Hoặc chạm câu nói mẫu:'}
            </span>
            {QUICK_PROMPTS[lang].slice(0, 3).map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  const session = voiceSessionRef.current;
                  if (session) {
                    session.cancelled = true;
                    if (session.flushTimer !== null) {
                      window.clearTimeout(session.flushTimer);
                    }
                  }
                  recognitionRef.current?.abort();
                  recognitionRef.current = null;
                  setIsListening(false);
                  submitPrompt(sample, true);
                }}
                className="rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#A50064] shadow-xs ring-1 ring-pink-200 hover:bg-pink-50 cursor-pointer"
              >
                🎙️ {sample}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Thanh nhập liệu dưới cùng */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitPrompt(inputText);
        }}
        className="flex shrink-0 items-center gap-2 px-3 pb-2.5 pt-1"
      >
        <button
          type="button"
          onClick={() => {
            chatInputRef.current?.blur();
            setShowQuickMenu((prev) => !prev);
          }}
          aria-label={isEn ? 'Open prompt menu' : 'Mở menu gợi ý'}
          className={cn(
            'flex size-10 shrink-0 items-center justify-center rounded-full border bg-white shadow-sm transition cursor-pointer',
            showQuickMenu
              ? 'border-[#D82D8B] text-[#A50064]'
              : 'border-slate-100 text-slate-700 hover:bg-slate-50'
          )}
        >
          <Menu className="size-4" />
        </button>

        <div className="flex flex-1 items-center gap-2 rounded-full border border-slate-100 bg-white py-1.5 pl-4 pr-1.5 shadow-[0_6px_20px_rgba(165,0,100,0.08)]">
          <input
            ref={chatInputRef}
            type="text"
            value={inputText}
            data-enter-label={isEn ? 'Send' : 'Nhập'}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={isEn ? 'Ask MIRA...' : 'Hỏi MIRA...'}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />

          {inputText.trim() ? (
            <button
              type="submit"
              aria-label={isEn ? 'Send message' : 'Gửi tin nhắn'}
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#D82D8B] text-white shadow-xs hover:bg-[#A50064] cursor-pointer"
            >
              <ArrowUp className="size-4" />
            </button>
          ) : (
            <button
              id="mira-voice-trigger-btn"
              type="button"
              onClick={() => {
                chatInputRef.current?.blur();
                handleToggleVoice();
              }}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition cursor-pointer',
                isListening
                  ? 'bg-[#D82D8B] text-white'
                  : 'bg-[#FDF0F7] text-[#A50064] hover:bg-pink-100'
              )}
            >
              <span>
                {isListening ? (isEn ? 'Stop' : 'Dừng') : isEn ? 'Speak' : 'Nói'}
              </span>
              {isListening ? (
                <Square className="size-3 fill-current" />
              ) : (
                <Mic className="size-3.5" />
              )}
            </button>
          )}
        </div>
      </form>

      {/* Thanh Home Indicator iOS (ẩn khi bàn phím iOS đang hiện vì bàn phím đã có sẵn thanh Home) */}
      {!hideHomeIndicator && (
        <div className="shrink-0 pb-2 pt-0.5" aria-hidden="true">
          <div className="mx-auto h-1 w-32 rounded-full bg-slate-900/80" />
        </div>
      )}
    </div>
  );
}
