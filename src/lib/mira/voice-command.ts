import {
  findRecipientIntel,
  findRecipientIntelByAccountOnly,
  normalizeAccountNumber,
  normalizeBankOrWalletCode,
  SEED_RECIPIENT_INTEL,
} from '@/lib/db/seed-data';
import { getReadablePhoneContactsAsRecent, normalizePhoneNumber } from '@/lib/contacts';
import { normalizeNoAccent } from '@/lib/risk-engine';
import { classifyConversationIntent } from './conversation-intent';
import { ActiveFlowModal, RecentContact, WalletState } from '@/types/wallet';

export interface ParsedVoiceTransfer {
  isTransferCommand: boolean;
  channel: 'momo' | 'bank';
  bankName?: string;
  matchedContact: RecentContact | null;
  recipientAccount: string;
  recipientName: string;
  amountVnd: number | null;
  note: string;
  readyForConfirm: boolean;
  insufficientBalance: boolean;
  flow: Extract<NonNullable<ActiveFlowModal>, { type: 'transfer' }>;
}

const BANK_KEYWORDS: Array<{ patterns: string[]; displayName: string }> = [
  { patterns: ['vietcombank', 'vcb'], displayName: 'Vietcombank' },
  { patterns: ['techcombank', 'tcb'], displayName: 'Techcombank' },
  { patterns: ['mb bank', 'mbbank', 'ngan hang quan doi'], displayName: 'MB Bank' },
  { patterns: ['vpbank', 'vp bank', 'vpb'], displayName: 'VPBank' },
  { patterns: ['vietinbank', 'ctg'], displayName: 'VietinBank' },
  { patterns: ['tpbank', 'tp bank', 'tpb'], displayName: 'TPBank' },
  { patterns: ['sacombank'], displayName: 'Sacombank' },
  { patterns: ['agribank'], displayName: 'Agribank' },
  { patterns: ['bidv'], displayName: 'BIDV' },
  { patterns: ['acb'], displayName: 'ACB' },
  { patterns: ['vib'], displayName: 'VIB' },
  { patterns: ['shb'], displayName: 'SHB' },
];

const SPOKEN_DIGITS: Record<string, number> = {
  linh: 0,
  le: 0,
  khong: 0,
  mot: 1,
  hai: 2,
  ba: 3,
  bon: 4,
  tu: 4,
  nam: 5,
  lam: 5,
  sau: 6,
  bay: 7,
  tam: 8,
  chin: 9,
  muoi: 10,
  chuc: 10,
};

function parseSpokenUnderThousand(phrase: string): number | null {
  const clean = normalizeNoAccent(phrase)
    .replace(/[^a-z0-9\s.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return null;

  if (/^\d+(?:[.,]\d+)?$/.test(clean)) {
    return Number(clean.replace(',', '.'));
  }

  const tokens = clean.split(' ').filter(Boolean);
  let total = 0;
  let current: number | null = null;
  let sawDigit = false;

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    if (/^\d+(?:[.,]\d+)?$/.test(tok)) {
      current = Number(tok.replace(',', '.'));
      sawDigit = true;
      continue;
    }
    if (tok === 'tram') {
      total += (current ?? 1) * 100;
      current = null;
      sawDigit = true;
      continue;
    }
    if (tok === 'muoi') {
      total += (current ?? 1) * 10;
      current = null;
      sawDigit = true;
      continue;
    }
    if (tok in SPOKEN_DIGITS) {
      const val = SPOKEN_DIGITS[tok];
      if (val === 10) {
        total += (current ?? 1) * 10;
        current = null;
      } else if (current !== null) {
        current = current + val;
      } else {
        current = val;
      }
      sawDigit = true;
    }
  }

  if (!sawDigit) return null;
  return total + (current ?? 0);
}

/**
 * Phân tích số tiền trong câu lệnh tiếng Việt / tiếng Anh (hỗ trợ cả chữ số lẫn chữ nói):
 * "200k", "2.5tr", "2tr5", "2 triệu rưỡi", "1 triệu 500 nghìn", "hai trăm nghìn", "500.000đ".
 */
export function parseAmountFromText(rawText: string, ignoredNumericStrings: string[] = []): number | null {
  let working = normalizeNoAccent(rawText);

  // Loại bỏ các số tài khoản / SĐT đã nhận diện để không hiểu nhầm STK 10-12 số thành tiền
  for (const acct of ignoredNumericStrings) {
    const clean = acct.replace(/\s+/g, '');
    if (clean) {
      working = working.replace(new RegExp(clean, 'g'), ' ');
    }
  }
  // Bỏ số dài >= 8 chữ số dính liền không có phân tách chấm/phẩy (nhiều khả năng là STK/SĐT)
  working = working.replace(/\b\d{8,16}\b/g, ' ');

  // 1. Dạng ghép "2tr5" / "1tr2"
  const compactTrMatch = working.match(/\b(\d+)\s*tr\s*(\d{1,2})\b/i);
  if (compactTrMatch) {
    const major = Number.parseInt(compactTrMatch[1], 10);
    const minorRaw = compactTrMatch[2];
    const minor =
      minorRaw.length === 1 ? Number.parseInt(minorRaw, 10) * 100_000 : Number.parseInt(minorRaw, 10) * 10_000;
    return major * 1_000_000 + minor;
  }

  // 2. Dạng số + triệu (ưu tiên chữ số trước để tránh nhầm chữ trong tên người nhận như "Tư")
  const millionDigitCombo = working.match(
    /\b(\d+(?:[.,]\d+)?)\s*(?:trieu|tr|million|m)\b(?:\s*(?:va\s+)?(ruoi|\d+(?:[.,]\d+)?\s*(?:nghin|ngan|k)?|[a-z]+(?:\s+[a-z]+){0,2}\s+(?:nghin|ngan|k)))?/
  );
  if (millionDigitCombo) {
    const majorNum = Number(millionDigitCombo[1].replace(',', '.'));
    if (Number.isFinite(majorNum) && majorNum > 0 && majorNum < 1000) {
      let amount = Math.round(majorNum * 1_000_000);
      const tail = (millionDigitCombo[2] ?? '').trim();
      if (tail === 'ruoi') {
        amount += 500_000;
      } else if (tail && !/^(?:cho|toi|den|to|ve|vao|qua|bang)\b/.test(tail)) {
        const subRaw = tail.replace(/\s*(?:nghin|ngan|k)\s*$/, '').trim();
        const subNum = parseSpokenUnderThousand(subRaw);
        if (subNum && subNum > 0 && subNum < 1000) {
          amount += subNum < 10 ? subNum * 100_000 : subNum * 1_000;
        }
      }
      if (amount >= 1000) return amount;
    }
  }

  // 2b. Dạng chữ nói: "hai triệu rưỡi", "một triệu năm trăm nghìn"
  const millionSpokenCombo = working.match(
    /(?:\b((?:mot|hai|ba|bon|tu|nam|sau|bay|tam|chin|muoi|tram|linh|le)(?:\s+(?:mot|hai|ba|bon|tu|nam|lam|sau|bay|tam|chin|muoi|tram|linh|le)){0,3})\s+)?(?:trieu|million)\b(?:\s*(?:va\s+)?(ruoi|\d+(?:[.,]\d+)?\s*(?:nghin|ngan|k)?|(?:mot|hai|ba|bon|tu|nam|sau|bay|tam|chin|muoi|tram|linh|le)(?:\s+(?:mot|hai|ba|bon|tu|nam|lam|sau|bay|tam|chin|muoi|tram|linh|le)){0,3}\s*(?:nghin|ngan|k)?))?/
  );
  if (millionSpokenCombo) {
    const majorNum = millionSpokenCombo[1] ? parseSpokenUnderThousand(millionSpokenCombo[1]) : 1;
    if (majorNum && majorNum > 0 && majorNum < 1000) {
      let amount = Math.round(majorNum * 1_000_000);
      const tail = (millionSpokenCombo[2] ?? '').trim();
      if (tail === 'ruoi') {
        amount += 500_000;
      } else if (tail) {
        const subRaw = tail.replace(/\s*(?:nghin|ngan|k)\s*$/, '').trim();
        const subNum = parseSpokenUnderThousand(subRaw);
        if (subNum && subNum > 0 && subNum < 1000) {
          amount += subNum < 10 ? subNum * 100_000 : subNum * 1_000;
        }
      }
      if (amount >= 1000) return amount;
    }
  }

  // 3. Dạng số tiền nghìn: ưu tiên chữ số ("200k", "500 nghìn") trước rồi mới đến chữ nói ("hai trăm ngàn")
  const thousandDigitMatch = working.match(
    /\b(\d+(?:[.,]\d+)?)\s*(?:k|nghin|ngan|thousand)\b/
  );
  if (thousandDigitMatch) {
    const val = Number(thousandDigitMatch[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 0 && val < 1_000_000) {
      return Math.round(val * 1_000);
    }
  }

  const thousandSpokenMatch = working.match(
    /(?:^|\s)((?:mot|hai|ba|bon|tu|nam|sau|bay|tam|chin|muoi|tram|linh|le)(?:\s+(?:mot|hai|ba|bon|tu|nam|lam|sau|bay|tam|chin|muoi|tram|linh|le)){0,4})\s*(?:nghin|ngan|thousand|k)\b/
  );
  if (thousandSpokenMatch) {
    const val = parseSpokenUnderThousand(thousandSpokenMatch[1]);
    if (val && val > 0 && val < 1_000_000) {
      return Math.round(val * 1_000);
    }
  }

  // 4. Dạng số tiền phân tách dấu chấm/phẩy: "500.000", "1,250,000" hoặc số kèm "đ / vnd / đồng"
  const formattedMatch = working.match(/\b(\d{1,3}(?:[.,]\d{3})+)(?:\s*(?:d|dong|vnd))?\b/);
  if (formattedMatch) {
    const parsed = Number.parseInt(formattedMatch[1].replace(/[.,]/g, ''), 10);
    if (Number.isFinite(parsed) && parsed >= 1000) {
      return parsed;
    }
  }

  const plainDigitsMatch = working.match(/\b(\d{4,8})\b/);
  if (plainDigitsMatch) {
    const parsed = Number.parseInt(plainDigitsMatch[1], 10);
    if (Number.isFinite(parsed) && parsed >= 1000) {
      return parsed;
    }
  }

  return null;
}

function detectBankFromText(textNoAccent: string): string | undefined {
  for (const bank of BANK_KEYWORDS) {
    if (bank.patterns.some((p) => new RegExp(`\\b${p}\\b`, 'i').test(textNoAccent))) {
      return bank.displayName;
    }
  }
  return undefined;
}

const SINGLE_WORD_CONTACT_STOPWORDS = new Set([
  'cho',
  'toi',
  'den',
  'vao',
  've',
  'qua',
  'chi',
  'anh',
  'em',
  'co',
  'chu',
  'bac',
  'ong',
  'ba',
  'chuyen',
  'gui',
  'tien',
]);

function findMatchingContact(textNoAccent: string, contacts: RecentContact[]): RecentContact | null {
  const fullMatches = contacts.filter((c) => c.name.trim() && textNoAccent.includes(normalizeNoAccent(c.name)));
  if (fullMatches.length) return fullMatches.length === 1 ? fullMatches[0] : null;
  const partialMatches = contacts.filter((contact) => {
    const words = normalizeNoAccent(contact.name).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length >= 2);
    const phrases = words.length >= 2 ? [words.slice(0, 2).join(' '), words.slice(-2).join(' ')] : [];
    const givenName = words[words.length - 1];
    if (givenName?.length >= 3 && !SINGLE_WORD_CONTACT_STOPWORDS.has(givenName)) phrases.push(givenName);
    return phrases.some((phrase) => ` ${textNoAccent} `.includes(` ${phrase} `));
  });
  if (partialMatches.length === 1) return partialMatches[0];

  return null;
}

function extractNoteFromCommand(rawText: string): string | null {
  const match = rawText.match(/(?:nội dung|lời nhắn|ghi chú|note)\s*[:\-]?\s*(.+)$/i);
  if (!match) return null;
  const cleaned = match[1].trim().replace(/[.!?]+$/, '').slice(0, 100);
  return cleaned || null;
}

function createContactInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function parseVoiceTransferCommand(
  rawText: string,
  wallet: WalletState
): ParsedVoiceTransfer {
  const trimmed = rawText.trim();
  const qNoAccent = normalizeNoAccent(trimmed);

  const isTransferCommand = classifyConversationIntent(trimmed) === 'transfer';

  if (!isTransferCommand) {
    return {
      isTransferCommand: false,
      channel: 'momo',
      matchedContact: null,
      recipientAccount: '',
      recipientName: '',
      amountVnd: null,
      note: 'Chuyển tiền qua MoMo',
      readyForConfirm: false,
      insufficientBalance: false,
      flow: { type: 'transfer', mode: 'momo', initialStep: 'input' },
    };
  }

  const phoneContacts = getReadablePhoneContactsAsRecent(wallet);
  const seenAccounts = new Set(
    wallet.recent_contacts.map((c) => normalizePhoneNumber(c.phone_or_account) || c.phone_or_account)
  );
  const combinedContacts = [
    ...wallet.recent_contacts,
    ...phoneContacts.filter((pc) => !seenAccounts.has(normalizePhoneNumber(pc.phone_or_account))),
  ];
  const matchedContact = findMatchingContact(qNoAccent, combinedContacts);
  const acctMatches = trimmed.match(/\b\d{6,16}\b/g) ?? [];
  const spokenAcct = acctMatches[0] ? normalizeAccountNumber(acctMatches[0]) : '';
  const spokenBank = detectBankFromText(qNoAccent);

  let channel: 'momo' | 'bank' = 'momo';
  let bankName: string | undefined;
  let recipientAccount = '';
  let recipientName = '';

  if (matchedContact && (!spokenAcct || spokenAcct === matchedContact.phone_or_account)) {
    channel = matchedContact.channel === 'Ngân hàng' || spokenBank ? 'bank' : 'momo';
    bankName =
      spokenBank ?? (channel === 'bank' ? matchedContact.bank_name : undefined);
    recipientAccount = matchedContact.phone_or_account;
    recipientName = matchedContact.name;
  } else if (spokenAcct) {
    const intel =
      (spokenBank
        ? findRecipientIntel(normalizeBankOrWalletCode(spokenBank), spokenAcct, SEED_RECIPIENT_INTEL)
        : null) ?? findRecipientIntelByAccountOnly(spokenAcct, SEED_RECIPIENT_INTEL);

    const inferredCode = intel?.bank_or_wallet_code ?? (spokenBank ? normalizeBankOrWalletCode(spokenBank) : spokenAcct.startsWith('0') && spokenAcct.length === 10 ? 'MOMO' : '');
    channel = inferredCode === 'MOMO' && !spokenBank ? 'momo' : 'bank';
    bankName =
      channel === 'bank'
        ? (spokenBank ?? (inferredCode && inferredCode !== 'MOMO' ? inferredCode : undefined))
        : undefined;
    recipientAccount = spokenAcct;

    // Cố gắng lấy tên sau chữ "cho / tới / đến <Tên>" nếu người dùng nói kèm tên
    const nameMatch = trimmed.match(
      /(?:cho|tới|đến|to)\s+([^\d,.]+?)(?=\s+(?:tại|ở|ngân hàng|số|stk|vào|nội dung|lời nhắn|note|\d)|$)/i
    );
    const extractedName = nameMatch?.[1]
      ?.replace(/\b(?:tài khoản|stk|ví momo|ngân hàng)\b/gi, '')
      .trim();

    recipientName =
      (extractedName && extractedName.length >= 2 ? extractedName : null) ??
      intel?.official_holder_name ??
      '';
  } else if (spokenBank) {
    channel = 'bank';
    bankName = spokenBank;
  }

  const ignoredNums = [spokenAcct, matchedContact?.phone_or_account ?? ''].filter(Boolean);
  const amountVnd = parseAmountFromText(trimmed, ignoredNums);
  const parsedNote = extractNoteFromCommand(trimmed) ?? 'Chuyển tiền qua MoMo';

  const hasCompleteRecipient = recipientAccount.length >= 6 && recipientName.trim().length >= 2 && (channel === 'momo' || Boolean(bankName));
  const hasValidAmount = typeof amountVnd === 'number' && amountVnd >= 1000;
  const insufficientBalance =
    typeof amountVnd === 'number' && amountVnd > wallet.wallet_balance;
  const readyForConfirm = hasCompleteRecipient && hasValidAmount && !insufficientBalance;

  const prefillRecipient: RecentContact & { amount?: number; note?: string } = matchedContact
    ? {
        ...matchedContact,
        channel: channel === 'bank' ? 'Ngân hàng' : 'Ví MoMo',
        bank_name: channel === 'bank' ? bankName : undefined,
        amount: amountVnd ?? undefined,
        note: parsedNote,
      }
    : {
        id: `voice_${recipientAccount || 'draft'}`,
        name: recipientName,
        phone_or_account: recipientAccount,
        channel: channel === 'bank' ? 'Ngân hàng' : 'Ví MoMo',
        bank_name: channel === 'bank' ? bankName : undefined,
        avatar_bg: channel === 'bank' ? 'bg-sky-100 text-sky-700' : 'bg-pink-100 text-pink-700',
        initials: createContactInitials(recipientName || 'MM'),
        amount: amountVnd ?? undefined,
        note: parsedNote,
      };

  const flow: Extract<NonNullable<ActiveFlowModal>, { type: 'transfer' }> = {
    type: 'transfer',
    mode: channel,
    initialStep: readyForConfirm ? 'confirm' : 'input',
    prefillRecipient:
      matchedContact || recipientAccount || recipientName || amountVnd ? prefillRecipient : undefined,
  };

  return {
    isTransferCommand: true,
    channel,
    bankName,
    matchedContact,
    recipientAccount,
    recipientName,
    amountVnd,
    note: parsedNote,
    readyForConfirm,
    insufficientBalance,
    flow,
  };
}
