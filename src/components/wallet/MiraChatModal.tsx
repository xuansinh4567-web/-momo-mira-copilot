'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUp,
  Home,
  Menu,
  MessageSquare,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Square,
  Star,
  X,
} from 'lucide-react';
import { ActiveFlowModal, AppLang, WalletState, WalletTab } from '@/types/wallet';
import { getReadablePhoneContactsAsRecent, isContactsPermissionGranted, normalizePhoneNumber } from '@/lib/contacts';
import { scanPhishingMessage } from '@/lib/risk-engine';
import { SEED_RECIPIENT_INTEL } from '@/lib/db/seed-data';
import { buildFaqReply, classifyConversationIntent } from '@/lib/mira/conversation-intent';
import { parseVoiceTransferCommand } from '@/lib/mira/voice-command';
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
  entryMode?: 'chat' | 'voice';
  onModeChange?: (mode: 'chat' | 'voice') => void;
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
  onGoPhoneHome?: () => void;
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

const VOICE_STAGE_SAMPLES: Record<AppLang, string[]> = {
  vi: [
    'Chuyển 200k cho Đạt Thành',
    'Chuyển 500k cho Minh Thư',
    'Số dư ví hiện tại bao nhiêu?',
  ],
  en: [
    'Transfer 200k to Đạt Thành',
    'Transfer 500k to Minh Thư',
    'What is my wallet balance?',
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
  // Nếu chứa dấu tiếng Việt thì không coi là câu tiếng Anh (tránh `\bhi\b` khớp nhầm chữ "hiện")
  if (/[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i.test(text)) {
    return false;
  }
  return /(?:^|[\s,.;:!?])(hi|hello|hey|balance|how much|transfer|send|bill|electricity|water|mobile|top up|topup|history|spend|spending|offer|voucher|lucky|qr|pay|check)(?=$|[\s,.;:!?])/i.test(
    text
  );
}

export function buildMiraReply(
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
  const conversationIntent = classifyConversationIntent(raw);
  const parsedTransfer = parseVoiceTransferCommand(raw, wallet);
  const preferVoiceTransferOverScan =
    parsedTransfer.isTransferCommand &&
    Boolean(parsedTransfer.amountVnd && (parsedTransfer.matchedContact || parsedTransfer.recipientAccount));

  let isGenericFallback = false;
  if (scanResult.severity !== 'SAFE' && !preferVoiceTransferOverScan) {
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
  } else if (conversationIntent === 'transfer') {
    const needsRecipient = !parsedTransfer.recipientAccount || !parsedTransfer.recipientName || (parsedTransfer.channel === 'bank' && !parsedTransfer.bankName);
    if (needsRecipient || !parsedTransfer.amountVnd) {
      text = needsRecipient && !parsedTransfer.amountVnd
        ? (replyInEn ? 'Who would you like to transfer to, and how much?' : 'Bạn muốn chuyển cho ai và bao nhiêu tiền ạ?')
        : needsRecipient
          ? (replyInEn ? 'Please provide the recipient and their phone or account number.' : 'Bạn muốn chuyển cho ai ạ? Bạn gửi tên, số điện thoại hoặc tài khoản và ngân hàng nhận nếu có nhé.')
          : (replyInEn ? `How much would you like to transfer to ${parsedTransfer.recipientName}?` : `Bạn muốn chuyển bao nhiêu cho ${parsedTransfer.recipientName} ạ?`);
    } else if (parsedTransfer.insufficientBalance) {
      text = replyInEn ? 'Your wallet balance is insufficient. What amount would you like to transfer?' : 'Số dư ví chưa đủ. Bạn muốn điều chỉnh số tiền thành bao nhiêu ạ?';
    } else if (!parsedTransfer.readyForConfirm) {
      text = replyInEn ? 'Please enter an amount of at least 1,000 VND.' : 'Bạn nhập số tiền từ 1.000đ trở lên nhé.';
    } else {
      text = replyInEn
        ? `Please confirm: ${formatVnd(parsedTransfer.amountVnd)} to ${parsedTransfer.recipientName} (${parsedTransfer.recipientAccount}). Note: ${parsedTransfer.note}. May I open the confirmation screen?`
        : `Bạn kiểm tra giúp mình: chuyển ${formatVnd(parsedTransfer.amountVnd)} cho ${parsedTransfer.recipientName} (${parsedTransfer.recipientAccount}). Lời nhắn: ${parsedTransfer.note}. Bạn có đồng ý mở màn hình xác nhận không?`;
      action = {
        label: replyInEn ? 'Agree — review transfer' : 'Đồng ý — xem xác nhận chuyển tiền',
        flow: parsedTransfer.flow,
      };
    }
  } else if (conversationIntent === 'faq') {
    text = buildFaqReply(raw, replyInEn);
  } else if (conversationIntent === 'ambiguous') {
    text = replyInEn ? 'Are you asking about this recipient or would you like to make a transfer?' : 'Bạn đang muốn hỏi thông tin về người nhận hay muốn chuyển tiền ạ?';
  } else if (isGreeting) {
    text = replyInEn
      ? `Hi ${shortName}! I'm MIRA and I'm listening. You can ask about your balance, unpaid bills, spending history, or ask me to open Transfer / Top-up / QR.`
      : `Chào ${shortName}! MIRA đang nghe đây. Bạn có thể hỏi số dư ví, hóa đơn chưa trả, lịch sử chi tiêu hoặc nhờ mở nhanh Chuyển tiền, Nạp ĐT, Quét QR nhé!`;
  } else if (
    (conversationIntent === 'wallet' && !/(?:số dư|còn bao nhiêu|bao nhiêu tiền|balance|how much)/i.test(q)) ||
    q.includes('đã chi') ||
    q.includes('lịch sử') ||
    q.includes('chi tiêu') ||
    q.includes('đã tiêu') ||
    q.includes('tổng tiêu') ||
    q.includes('xem giao dịch') ||
    q.includes('giao dịch gần đây') ||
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
    !/(?:an toàn|lừa đảo|kiểm tra|check|scam|phishing|nghi ngờ|điện thoại)/i.test(q) &&
    (q.includes('hóa đơn') ||
      q.includes('tiền điện') ||
      q.includes('điện lực') ||
      q.includes('tiền nước') ||
      q.includes('cấp nước') ||
      /\b(?:evn|sawaco)\b/i.test(q) ||
      q.includes('bill') ||
      q.includes('electricity') ||
      q.includes('water'))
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
  } else if (
    conversationIntent === 'contact' ||
    (/(?:là ai|who is)/i.test(q) &&
      [...wallet.recent_contacts, ...getReadablePhoneContactsAsRecent(wallet)].some((c) =>
        q.includes(c.name.toLowerCase())
      ))
  ) {
    const normalizeVn = (s: string) =>
      s
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');
    const qNorm = normalizeVn(q);
    const stopWords = new Set([
      'ban', 'trong', 'danh', 'sach', 'ba', 'chuyen', 'khoan', 'tien', 'la', 'ai',
      'co', 'khong', 'kh', 'tim', 'lien', 'he', 'ten', 'gi', 'nao', 'nguoi', 'mira',
    ]);
    const keywords = qNorm
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 2 && !stopWords.has(w));
    const readablePhoneContacts = getReadablePhoneContactsAsRecent(wallet);
    const seenKeys = new Set<string>();
    const searchableContacts = [
      ...readablePhoneContacts.map((c) => ({ ...c, source: 'phone' as const })),
      ...wallet.recent_contacts.map((c) => ({ ...c, source: 'recent' as const })),
    ].filter((c) => {
      const k = `${c.name.toLowerCase()}::${normalizePhoneNumber(c.phone_or_account) || c.phone_or_account}`;
      if (seenKeys.has(k)) return false;
      seenKeys.add(k);
      return true;
    });
    const matches = searchableContacts.filter((c) => {
      const nameNorm = normalizeVn(c.name);
      const acctNorm = c.phone_or_account.toLowerCase();
      return keywords.some((kw) => nameNorm.includes(kw) || acctNorm.includes(kw));
    });

    if (matches.length === 1) {
      const c = matches[0];
      const chLabel =
        c.source === 'phone'
          ? replyInEn
            ? 'Phone Contacts'
            : 'Danh bạ điện thoại'
          : c.channel === 'Ngân hàng' && c.bank_name
            ? c.bank_name
            : 'Ví MoMo';
      text = replyInEn
        ? `I found **${c.name}** (${c.phone_or_account} · ${chLabel}). Are you asking about **${c.name}**?`
        : `Mình tìm thấy liên hệ **${c.name}** (${c.phone_or_account} · ${chLabel}). Bạn đang hỏi về **${c.name}** đúng không ạ?\n\nNếu cần kiểm tra độ an toàn hoặc chuyển tiền cho liên hệ này, bạn nhắn mình nhé!`;
    } else if (matches.length > 1) {
      const summary = matches
        .slice(0, 4)
        .map(
          (c) =>
            `• ${c.name} (${c.phone_or_account} · ${
              c.source === 'phone'
                ? replyInEn
                  ? 'Phone Contacts'
                  : 'Danh bạ điện thoại'
                : c.channel === 'Ngân hàng' && c.bank_name
                  ? c.bank_name
                  : 'Ví MoMo'
            })`
        )
        .join('\n');
      text = replyInEn
        ? `I found ${matches.length} matching contacts:\n${summary}\nWhich contact would you like to know about?`
        : `Mình tìm thấy vài liên hệ khớp:\n${summary}\nBạn muốn xem thông tin liên hệ nào ạ?`;
    } else if (!isContactsPermissionGranted(wallet)) {
      text = replyInEn
        ? `I couldn't find that contact in recent transfers, and MoMo hasn't been granted Phone Contacts permission yet. Open Transfer to allow Contacts access or share the full phone number!`
        : `Mình chưa thấy liên hệ này trong lịch sử chuyển khoản, và MoMo hiện chưa được cấp quyền đọc Danh bạ điện thoại. Bạn có thể vào Chuyển tiền để cấp quyền hoặc gửi SĐT đầy đủ cho mình kiểm tra nhé!`;
    } else {
      text = replyInEn
        ? `I couldn't find any matching contact in Phone Contacts or recent transfers. You can share the full phone or account number if you'd like me to check it.`
        : `Mình chưa thấy liên hệ nào khớp trong Danh bạ điện thoại hay lịch sử chuyển khoản. Bạn có thể gửi số điện thoại hoặc số tài khoản đầy đủ để mình kiểm tra giúp nhé!`;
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
    q.includes('ưu đãi') ||
    q.includes('voucher') ||
    q.includes('quà') ||
    q.includes('offer')
  ) {
    text = replyInEn
      ? `You have ${unusedVouchers.length} unused voucher(s) waiting in your Offers tab.`
      : `Bạn đang có ${unusedVouchers.length} thẻ quà chưa sử dụng trong ví Ưu đãi.`;
    action = { label: replyInEn ? 'View Offers' : 'Xem Ưu đãi của tôi', tab: 'offers' };
  } else if (
    [...wallet.recent_contacts, ...getReadablePhoneContactsAsRecent(wallet)].some((c) =>
      c.name.toLowerCase().includes(q)
    ) &&
    q.length >= 2
  ) {
    text = replyInEn ? `Are you asking about ${raw} or would you like to transfer money to them?` : `Bạn đang hỏi thông tin về ${raw} hay muốn chuyển tiền cho bạn ấy ạ?`;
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
      text: formatMiraReply(text),
      action,
    },
    isGenericFallback,
  };
}

function formatMiraReply(rawText: string): string {
  return rawText.replace(/\*\*/g, '').trim();
}

export function MiraChatModal({
  open,
  isClosing = false,
  entryMode = 'chat',
  onModeChange,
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
  onGoPhoneHome,
  onTriggerFlow,
  onSwitchTab,
}: MiraChatModalProps) {
  const [voiceStage, setVoiceStage] = useState(() => entryMode === 'voice');
  const [hasSwitchedStage, setHasSwitchedStage] = useState(false);
  const [introWinkDone, setIntroWinkDone] = useState(false);
  const [inputText, setInputText] = useState('');
  const [showQuickMenu, setShowQuickMenu] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isReplying, setIsReplying] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [voiceHint, setVoiceHint] = useState('');
  const [voiceSessionReply, setVoiceSessionReply] = useState<MiraMessage | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceSessionRef = useRef<VoiceSessionControl | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const voiceStageMicBtnRef = useRef<HTMLButtonElement | null>(null);
  const didAutoStartVoiceRef = useRef(false);

  const isEn = lang === 'en';

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, open, voiceStage]);

  useEffect(() => {
    if (!open || isClosing || voiceStage) return;
    // Tự động focus ô chat trên desktop để hiện bàn phím iOS giả lập giống MoMo thật
    const timer = window.setTimeout(() => {
      if (window.innerWidth >= 640) {
        chatInputRef.current?.focus();
      }
    }, 260);
    return () => window.clearTimeout(timer);
  }, [open, isClosing, voiceStage]);

  useEffect(() => {
    if (!open || isClosing || voiceStage || introWinkDone) return;
    const winkTimer = window.setTimeout(() => {
      setIntroWinkDone(true);
    }, 3600);
    return () => window.clearTimeout(winkTimer);
  }, [open, isClosing, voiceStage, introWinkDone]);

  useEffect(() => {
    if (!open || isClosing || entryMode !== 'voice' || didAutoStartVoiceRef.current) return;
    const timer = window.setTimeout(() => {
      didAutoStartVoiceRef.current = true;
      voiceStageMicBtnRef.current?.click();
    }, 70);
    return () => window.clearTimeout(timer);
  }, [open, isClosing, entryMode]);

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
    const {
      message: localReply,
      isGenericFallback,
    } = buildMiraReply(clean, wallet, lang);

    setInputText('');
    setLiveTranscript('');
    setShowQuickMenu(false);
    setVoiceHint('');

    if (!isGenericFallback) {
      if (voiceStage) {
        setVoiceSessionReply(localReply);
      }
      onAppendMessages([userMsg, localReply]);
      return;
    }

    // Câu hỏi tự nhiên / chưa khớp lệnh ví -> gọi /api/mira/chat (Gemini + RAG + Guardrails)
    onAppendMessages([userMsg]);
    setIsReplying(true);
    try {
      const recentHistory = messages
        .slice(-6)
        .map((m) => ({
          role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
          text: m.text.slice(0, 400),
        }));
      const res = await fetch('/api/mira/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: clean,
          userScopedActorId: wallet.profile.id,
          locale: lang,
          history: recentHistory,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { answer?: string };
        if (data.answer) {
          const aiReply: MiraMessage = {
            id: createMsgId('mira'),
            sender: 'mira',
            text: formatMiraReply(data.answer),
          };
          if (voiceStage) {
            setVoiceSessionReply(aiReply);
          }
          onAppendMessages([aiReply]);
          return;
        }
      }
      if (voiceStage) {
        setVoiceSessionReply(localReply);
      }
      onAppendMessages([localReply]);
    } catch {
      if (voiceStage) {
        setVoiceSessionReply(localReply);
      }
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
    } else if (voiceStage) {
      setVoiceHint(
        isEn
          ? 'No speech detected — tap the orb or Mic to speak again, or pick a sample below.'
          : 'Chưa thu được giọng nói — chạm quả cầu / nút Micro để nói lại hoặc chọn câu mẫu bên dưới.'
      );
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
      onTriggerFlow(action.flow);
      return;
    }
    if (action.tab) {
      abortVoiceCapture();
      onClose();
      onSwitchTab(action.tab);
    }
  };

  const switchToChatMode = () => {
    abortVoiceCapture();
    setHasSwitchedStage(true);
    setVoiceStage(false);
    onModeChange?.('chat');
  };

  if (voiceStage) {
    return (
      <div
        key="voice-stage"
        className={cn(
          'absolute inset-0 z-50 flex flex-col overflow-hidden bg-gradient-to-b from-[#FDF5FB] via-[#FBF7FE] to-[#FFFFFF] text-slate-900 will-change-transform',
          isClosing
            ? 'animate-mira-close pointer-events-none'
            : hasSwitchedStage
              ? 'mira-step-in'
              : 'animate-mira-open'
        )}
        style={{ transformOrigin }}
        role="dialog"
        aria-label={isEn ? 'MIRA Voice Assistant' : 'Trợ thủ giọng nói MIRA'}
      >
        {/* Top Bar tối giản tông sáng hiện đại */}
        <div className="relative z-10 flex shrink-0 items-center justify-between px-4 pb-2 pt-2">
          <div className="flex items-center gap-2 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-bold text-slate-800 ring-1 ring-pink-200/80 shadow-xs backdrop-blur-md">
            <span
              className={cn(
                'size-2 rounded-full',
                isListening ? 'animate-pulse bg-emerald-500 shadow-[0_0_8px_#10b981]' : 'bg-[#D82D8B]'
              )}
            />
            <span>MIRA Voice</span>
          </div>

          <div className="flex items-center gap-2">
            <div
              className="flex items-center rounded-full bg-white/90 p-0.5 ring-1 ring-pink-100 shadow-xs backdrop-blur-md"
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

            <button
              type="button"
              onClick={switchToChatMode}
              className="flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200/80 shadow-xs backdrop-blur-md transition hover:bg-pink-50 hover:text-[#A50064] cursor-pointer"
            >
              <MessageSquare className="size-3.5" />
              <span>Chat</span>
            </button>
          </div>
        </div>

        {/* Khu vực trung tâm: Quả cầu giọng nói tông sáng giống ChatGPT / Apple Intelligence */}
        <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center px-5 pb-4 text-center">
          <div className="relative flex items-center justify-center">
            {/* Hào quang pastel sáng phía sau quả cầu */}
            <div
              aria-hidden="true"
              className={cn(
                'mira-voice-aurora pointer-events-none absolute size-64 rounded-full blur-2xl transition-opacity duration-500',
                isListening || isReplying ? 'opacity-95' : 'opacity-65'
              )}
              style={{
                background:
                  'conic-gradient(from 90deg, rgba(244,114,182,0.28), rgba(168,85,247,0.24), rgba(56,189,248,0.26), rgba(244,114,182,0.28))',
              }}
            />

            {isListening && (
              <>
                <span
                  aria-hidden="true"
                  className="mira-voice-ripple pointer-events-none absolute size-44 rounded-full border border-pink-400/55"
                />
                <span
                  aria-hidden="true"
                  className="mira-voice-ripple pointer-events-none absolute size-44 rounded-full border border-sky-400/45"
                  style={{ animationDelay: '0.75s' }}
                />
              </>
            )}

            <button
              type="button"
              onClick={() => handleToggleVoice()}
              aria-label={
                isListening
                  ? isEn
                    ? 'Stop voice capture'
                    : 'Dừng nghe giọng nói'
                  : isEn
                    ? 'Start speaking to MIRA'
                    : 'Bắt đầu nói với MIRA'
              }
              className={cn(
                'group relative flex size-44 flex-col items-center justify-center rounded-full p-[3.5px] shadow-[0_18px_46px_rgba(216,45,139,0.24)] transition-transform duration-300 cursor-pointer active:scale-95',
                isListening ? 'scale-105' : 'hover:scale-105'
              )}
              style={{
                background:
                  'conic-gradient(from 45deg, #f472b6, #a855f7, #38bdf8, #22d3ee, #f472b6)',
              }}
            >
              <span className="relative flex size-full flex-col items-center justify-center overflow-hidden rounded-full bg-[radial-gradient(circle_at_35%_22%,rgba(255,255,255,0.98)_0%,rgba(255,242,249,0.95)_58%,rgba(248,229,245,0.96)_100%)] shadow-[inset_0_3px_10px_rgba(255,255,255,0.95)] backdrop-blur-xl">
                <MiraOrbIcon
                  size="lg"
                  behavior={isListening ? 'look' : 'wink'}
                  isActive={isListening || isReplying}
                  className="-mt-1"
                />
                {/* Sóng âm Equalizer nhảy nhịp bên dưới chân Mascot MIRA */}
                <span className="mt-1.5 flex h-3.5 items-center gap-1" aria-hidden="true">
                  {[0, 0.16, 0.32, 0.2, 0.08].map((delay, idx) => (
                    <span
                      key={idx}
                      className={cn(
                        'w-1 rounded-full bg-gradient-to-t from-[#A50064] via-[#D82D8B] to-[#F472B6] transition-all',
                        isListening ? 'mira-voice-wave-bar h-3.5' : 'h-1.5 opacity-55'
                      )}
                      style={isListening ? { animationDelay: `${delay}s` } : undefined}
                    />
                  ))}
                </span>
              </span>
            </button>
          </div>

          {/* Trạng thái & Phụ đề trực tiếp */}
          <div className="relative z-10 mt-7 max-w-[320px] space-y-2">
            <h2 className="text-[18px] font-extrabold tracking-tight text-slate-900">
              {isReplying
                ? isEn
                  ? 'MIRA is thinking...'
                  : 'MIRA đang phân tích...'
                : isListening
                  ? isEn
                    ? 'Listening to you...'
                    : 'MIRA đang lắng nghe...'
                  : isEn
                    ? 'Tap orb or Mic to speak'
                    : 'Chạm quả cầu hoặc Micro để nói'}
            </h2>

            {liveTranscript ? (
              <p className="rounded-2xl bg-white/95 px-4 py-2.5 text-[14px] font-semibold text-[#A50064] ring-1 ring-pink-200 shadow-sm backdrop-blur-md">
                “{liveTranscript}”
              </p>
            ) : voiceSessionReply ? (
              <div className="rounded-2xl bg-white/95 px-3.5 py-2.5 text-left text-[12.5px] leading-relaxed text-slate-800 ring-1 ring-pink-100 shadow-sm backdrop-blur-md">
                <p>{voiceSessionReply.text}</p>
                {voiceSessionReply.action && (
                  <button
                    type="button"
                    onClick={() => handleActionClick(voiceSessionReply.action!)}
                    className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#D82D8B] px-3 py-1 text-[11px] font-bold text-white shadow-sm hover:bg-[#be1f77] cursor-pointer"
                  >
                    <Sparkles className="size-3" />
                    <span>{voiceSessionReply.action.label}</span>
                  </button>
                )}
              </div>
            ) : (
              <p className="text-[12px] leading-relaxed text-slate-600">
                {voiceHint ||
                  (isEn
                    ? 'Say “Transfer 200k to Đạt Thành” — MIRA asks you to review the details first.'
                    : 'Nói “Chuyển 200k cho Đạt Thành” — MIRA hỏi bạn xác nhận thông tin trước.')}
              </p>
            )}
          </div>

          {/* Câu lệnh thoại mẫu để test / demo 1 chạm khi thiết bị chưa có micro */}
          <div className="relative z-10 mt-5 w-full max-w-[340px]">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {isEn ? 'Try a voice command:' : 'Hoặc thử nói nhanh:'}
            </p>
            <div className="flex flex-wrap justify-center gap-1.5">
              {VOICE_STAGE_SAMPLES[lang].map((sample) => (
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
                  className="rounded-full border border-pink-200 bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-[#A50064] shadow-xs backdrop-blur-md transition hover:bg-pink-50 cursor-pointer"
                >
                  🎙️ {sample}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Thanh điều khiển đáy tông sáng */}
        <div className="relative z-10 flex shrink-0 items-center justify-center gap-6 px-6 pb-5 pt-2">
          <button
            id="mira-voice-trigger-btn"
            ref={voiceStageMicBtnRef}
            type="button"
            onClick={handleToggleVoice}
            aria-label={
              isListening
                ? isEn
                  ? 'Stop recording'
                  : 'Dừng ghi âm'
                : isEn
                  ? 'Start recording'
                  : 'Bắt đầu ghi âm'
            }
            className={cn(
              'flex size-14 items-center justify-center rounded-full transition cursor-pointer active:scale-95',
              isListening
                ? 'bg-[#D82D8B] text-white shadow-[0_10px_24px_rgba(216,45,139,0.36)] ring-2 ring-pink-200'
                : 'bg-white text-[#A50064] ring-1 ring-pink-200 shadow-sm hover:bg-pink-50'
            )}
          >
            {isListening ? <Mic className="size-6 animate-pulse" /> : <Mic className="size-6" />}
          </button>

          <button
            type="button"
            onClick={switchToChatMode}
            aria-label={isEn ? 'Open message chat' : 'Mở giao diện tin nhắn'}
            title={isEn ? 'Switch to text chat' : 'Chuyển sang chat tin nhắn'}
            className="flex size-12 items-center justify-center rounded-full bg-white text-slate-700 ring-1 ring-slate-200 shadow-sm transition hover:bg-slate-50 cursor-pointer active:scale-95"
          >
            <MessageSquare className="size-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              abortVoiceCapture();
              onClose();
            }}
            aria-label={isEn ? 'Close voice mode' : 'Đóng chế độ ghi âm'}
            className="flex size-14 items-center justify-center rounded-full bg-rose-500 text-white shadow-[0_8px_22px_rgba(244,63,94,0.3)] transition hover:bg-rose-600 cursor-pointer active:scale-95"
          >
            <X className="size-6" />
          </button>
        </div>

        {!hideHomeIndicator && (
          <div className="shrink-0 pb-2 pt-0.5" aria-hidden="true">
            <div className="mx-auto h-1 w-32 rounded-full bg-slate-900/80" />
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      key="chat-stage"
      className={cn(
        'absolute inset-0 z-50 flex flex-col bg-gradient-to-b from-[#FDF5FB] via-[#FFF6FC] to-[#FFFFFF] text-slate-900 will-change-transform',
        isClosing
          ? 'animate-mira-close pointer-events-none'
          : hasSwitchedStage
            ? 'mira-step-in'
            : 'animate-mira-open'
      )}
      style={{ transformOrigin }}
      role="dialog"
      aria-label={isEn ? 'AI Assistant - MIRA' : 'Trợ thủ AI - MIRA'}
    >
      {/* Top Header 2.5D đồng bộ Mascot MoMo */}
      <div className="relative z-10 flex shrink-0 items-center justify-between gap-2 border-b border-pink-100/80 bg-white/70 px-3.5 pb-2.5 pt-1.5 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              abortVoiceCapture();
              onClose();
            }}
            aria-label={isEn ? 'Back' : 'Quay lại'}
            className="flex size-8 shrink-0 items-center justify-center rounded-full border border-pink-100/90 bg-white text-slate-700 shadow-[0_4px_10px_rgba(165,0,100,0.09),inset_0_1px_0_#fff] transition hover:bg-pink-50 cursor-pointer"
          >
            <ArrowLeft className="size-4" />
          </button>
          <div className="flex min-w-0 items-center gap-2">
            <MiraOrbIcon size="sm" className="size-8 shrink-0 ring-pink-200" />
            <div className="min-w-0 leading-tight">
              <h2 className="truncate text-[13.5px] font-extrabold tracking-tight text-slate-900">
                {isEn ? 'AI Assistant - MIRA' : 'Trợ thủ AI - MIRA'}
              </h2>
              <p className="flex items-center gap-1 whitespace-nowrap text-[10px] font-semibold text-[#A50064]/80">
                <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
                <span className="truncate">
                  {isEn ? 'MoMo AI · Online' : 'MoMo AI · Trực tuyến'}
                </span>
              </p>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {/* Nút chuyển nhanh ngôn ngữ Việt / Anh (đồng bộ cả Micro & Giao diện) */}
          <div
            className="flex items-center rounded-full border border-pink-100/90 bg-white p-0.5 shadow-[0_3px_10px_rgba(165,0,100,0.08),inset_0_1px_0_#fff]"
            role="group"
            aria-label={isEn ? 'Switch language' : 'Đổi ngôn ngữ'}
          >
            <button
              type="button"
              onClick={() => onChangeLang('vi')}
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-extrabold transition cursor-pointer',
                lang === 'vi'
                  ? 'bg-gradient-to-b from-[#E1258C] to-[#A50064] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              VI
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('en')}
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-extrabold transition cursor-pointer',
                lang === 'en'
                  ? 'bg-gradient-to-b from-[#E1258C] to-[#A50064] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              )}
            >
              EN
            </button>
          </div>

          {messages.length > 0 ? (
            <button
              type="button"
              onClick={onClearMessages}
              title={isEn ? 'New chat' : 'Cuộc trò chuyện mới'}
              aria-label={isEn ? 'New chat' : 'Cuộc trò chuyện mới'}
              className="flex size-7 items-center justify-center rounded-full border border-pink-100/90 bg-white text-slate-600 shadow-[0_3px_8px_rgba(165,0,100,0.08),inset_0_1px_0_#fff] hover:bg-pink-50 cursor-pointer"
            >
              <RotateCcw className="size-3.5" />
            </button>
          ) : (
            <span
              className="flex size-7 items-center justify-center rounded-full border border-pink-100/90 bg-white text-[#D82D8B] shadow-[0_3px_8px_rgba(165,0,100,0.08),inset_0_1px_0_#fff]"
              aria-hidden="true"
            >
              <Star className="size-3.5 fill-pink-100" />
            </span>
          )}
          <button
            type="button"
            onClick={() => {
              abortVoiceCapture();
              onGoHome();
            }}
            aria-label={isEn ? 'Go to MoMo Home' : 'Về trang chủ MoMo'}
            className="flex size-7 items-center justify-center rounded-full border border-pink-100/90 bg-white text-slate-700 shadow-[0_3px_8px_rgba(165,0,100,0.08),inset_0_1px_0_#fff] hover:text-[#D82D8B] cursor-pointer"
          >
            <Home className="size-3.5" />
          </button>
        </div>
      </div>

      {/* Nội dung trò chuyện phong cách 2.5D MoMo Mascot */}
      <div className="relative min-h-0 flex-1 overflow-y-auto px-3.5 pb-3">
        {messages.length === 0 ? (
          <div className="relative flex min-h-full flex-col items-center justify-center py-3 text-center">
            {/* Quầng sáng pastel 2.5D mềm mại phía sau Mascot */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-8 top-6 h-44 rounded-full opacity-85 blur-2xl"
              style={{
                background:
                  'radial-gradient(circle, rgba(244,114,182,0.26) 0%, rgba(216,45,139,0.14) 48%, rgba(255,255,255,0) 80%)',
              }}
            />

            {/* Sân khấu bệ nổi 2.5D nâng Mascot MoMo */}
            <div className="relative flex flex-col items-center">
              <div className="relative flex size-[124px] items-center justify-center rounded-[34px] border border-white/95 bg-gradient-to-b from-white via-[#FFF5FA] to-[#FCE4F1] shadow-[0_16px_34px_-10px_rgba(216,45,139,0.26),inset_0_2px_6px_rgba(255,255,255,1)]">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full bg-gradient-to-br from-[#F472B6] to-[#A50064] text-white shadow-[0_4px_10px_rgba(165,0,100,0.3)] ring-2 ring-white"
                >
                  <Sparkles className="size-3" />
                </span>
                <MiraOrbIcon
                  size="lg"
                  behavior={introWinkDone ? 'auto' : 'wink'}
                  autoMode="full"
                />
              </div>

              <div className="mt-3 max-w-[300px]">
                <p className="text-[17px] font-extrabold leading-snug tracking-tight text-slate-900">
                  {isEn
                    ? `Hi ${shortName}, how can MIRA help you today?`
                    : `Chào ${shortName}, MIRA có thể giúp gì cho bạn?`}
                </p>
                <p className="mt-1 text-[11.5px] text-slate-500">
                  {isEn ? (
                    <>
                      Tap <span className="font-bold text-[#D82D8B]">Speak</span> for voice commands
                      or pick a quick card below.
                    </>
                  ) : (
                    <>
                      Chạm nút <span className="font-bold text-[#D82D8B]">Nói</span> để ra lệnh thoại
                      hoặc chọn nhanh gợi ý bên dưới.
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Thẻ gợi ý nhanh nổi khối 2.5D */}
            <div className="relative z-10 mt-3.5 grid w-full max-w-[336px] grid-cols-2 gap-2">
              {QUICK_PROMPTS[lang].slice(0, 4).map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => submitPrompt(prompt)}
                  className="rounded-2xl border border-pink-100/95 bg-white/95 px-3 py-2 text-left text-[11px] font-bold leading-snug text-slate-700 shadow-[0_6px_14px_-4px_rgba(165,0,100,0.12),inset_0_1.5px_0_#ffffff] transition hover:-translate-y-0.5 hover:border-[#D82D8B]/50 hover:text-[#A50064] active:translate-y-0 cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 pt-2.5">
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id}
                  className={cn('flex flex-col', isUser ? 'items-end' : 'items-start')}
                >
                  <div
                    className={cn(
                      'flex max-w-[88%] items-end gap-2',
                      isUser ? 'flex-row-reverse' : 'flex-row'
                    )}
                  >
                    {!isUser && <MiraOrbIcon size="sm" className="mb-0.5 size-7" />}
                    <div
                      className={cn(
                        'rounded-[20px] px-3.5 py-2.5 text-[13px] leading-relaxed',
                        isUser
                          ? 'rounded-br-md bg-gradient-to-br from-[#B50068] via-[#D82D8B] to-[#EC4899] text-white shadow-[0_8px_18px_-5px_rgba(216,45,139,0.42),inset_0_1px_1px_rgba(255,255,255,0.35)]'
                          : 'rounded-bl-md border border-pink-100/95 bg-white text-slate-800 shadow-[0_8px_18px_-6px_rgba(165,0,100,0.13),inset_0_1.5px_0_#ffffff]'
                      )}
                    >
                      {!isUser && (
                        <div className="mb-0.5 flex items-center gap-1">
                          <span className="text-[10.5px] font-extrabold text-[#A50064]">MIRA AI</span>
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
                  </div>

                  {msg.action && (
                    <button
                      type="button"
                      onClick={() => handleActionClick(msg.action!)}
                      className={cn(
                        'mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-pink-200/90 bg-gradient-to-b from-[#FFF5FA] to-[#FCE4F1] px-3.5 py-1.5 text-xs font-extrabold text-[#A50064] shadow-[0_5px_12px_-3px_rgba(216,45,139,0.22),inset_0_1px_0_#ffffff] transition hover:brightness-98 active:scale-98 cursor-pointer',
                        !isUser && 'ml-9'
                      )}
                    >
                      <Sparkles className="size-3.5" />
                      {msg.action.label}
                    </button>
                  )}
                </div>
              );
            })}
            {isReplying && (
              <div className="flex items-end gap-2">
                <MiraOrbIcon size="sm" className="mb-0.5 size-7 animate-pulse" />
                <div className="max-w-[82%] rounded-[20px] rounded-bl-md border border-pink-100/95 bg-white px-3.5 py-2.5 text-[13px] text-slate-500 shadow-[0_8px_18px_-6px_rgba(165,0,100,0.13),inset_0_1.5px_0_#ffffff]">
                  <div className="mb-0.5 flex items-center gap-1.5">
                    <span className="text-[10.5px] font-extrabold text-[#A50064]">MIRA AI</span>
                  </div>
                  <p>{isEn ? 'Thinking...' : 'MIRA đang trả lời...'}</p>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Bảng gợi ý nhanh 2.5D */}
      {showQuickMenu && !isListening && (
        <div className="mx-3 mb-2 rounded-2xl border border-pink-100 bg-white/95 p-2.5 shadow-[0_12px_26px_-6px_rgba(165,0,100,0.18),inset_0_1.5px_0_#ffffff]">
          <p className="px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {isEn ? 'Suggested prompts for MIRA' : 'Câu hỏi gợi ý cho MIRA'}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {QUICK_PROMPTS[lang].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => submitPrompt(prompt)}
                className="rounded-xl border border-pink-100 bg-pink-50/70 px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 shadow-[inset_0_1px_0_#fff] transition hover:border-[#D82D8B] hover:text-[#A50064] cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Khung đang nghe Micro 2.5D */}
      {isListening && (
        <div className="mx-3 mb-2 rounded-2xl border border-pink-200/90 bg-gradient-to-br from-[#FFF4FA] via-white to-[#F9F2FF] p-3 shadow-[0_12px_28px_-6px_rgba(216,45,139,0.2),inset_0_1.5px_0_#ffffff]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="relative flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-[#E1258C] to-[#A50064] text-white shadow-sm">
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

      {/* Thanh nhập liệu dưới cùng nổi khối 2.5D */}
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
            'flex size-10 shrink-0 items-center justify-center rounded-full border bg-white shadow-[0_6px_14px_-4px_rgba(165,0,100,0.14),inset_0_1.5px_0_#ffffff] transition cursor-pointer',
            showQuickMenu
              ? 'border-[#D82D8B] text-[#A50064]'
              : 'border-pink-100/90 text-slate-700 hover:bg-pink-50/50'
          )}
        >
          <Menu className="size-4" />
        </button>

        <div className="flex flex-1 items-center gap-2 rounded-full border border-pink-100/95 bg-white py-1.5 pl-4 pr-1.5 shadow-[0_10px_24px_-6px_rgba(165,0,100,0.14),inset_0_1.5px_0_#ffffff]">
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
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#E1258C] to-[#A50064] text-white shadow-[0_4px_10px_rgba(165,0,100,0.35),inset_0_1px_0_rgba(255,255,255,0.35)] hover:brightness-105 cursor-pointer"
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
                'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold transition cursor-pointer',
                isListening
                  ? 'bg-gradient-to-b from-[#E1258C] to-[#A50064] text-white shadow-[0_4px_10px_rgba(165,0,100,0.32)]'
                  : 'border border-pink-200/80 bg-gradient-to-b from-[#FFF2F8] to-[#FCE2F0] text-[#A50064] shadow-[0_3px_8px_rgba(216,45,139,0.14),inset_0_1px_0_#ffffff] hover:brightness-98'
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
        <div className="shrink-0 pb-2 pt-0.5">
          <button
            type="button"
            onClick={onGoPhoneHome ?? onClose}
            aria-label={isEn ? 'Return to iPhone Home Screen' : 'Về màn hình chính điện thoại'}
            className="mx-auto block cursor-pointer rounded-full px-6 py-1 transition hover:opacity-75"
          >
            <div className="mx-auto h-1 w-32 rounded-full bg-slate-900/80" />
          </button>
        </div>
      )}
    </div>
  );
}
