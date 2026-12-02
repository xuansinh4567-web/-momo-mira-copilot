'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowUpRight,
  BadgeCheck,
  BookUser,
  CheckCircle2,
  CreditCard,
  Droplets,
  Landmark,
  PiggyBank,
  QrCode,
  Receipt,
  ScanFace,
  ScanLine,
  ShieldBan,
  Smartphone,
  Sparkles,
  Tag,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import {
  ActiveFlowModal,
  LinkedBank,
  RecentContact,
  VoucherItem,
  WalletState,
  WalletTransaction,
} from '@/types/wallet';
import { V2EvaluationResult } from '@/types/mira';
import type { MiraDebugFormState } from '@/types/mira-debug';
import { buildRecipientKey, normalizeBankOrWalletCode } from '@/lib/db/seed-data';
import {
  classifyRecipientPhoneBoundary,
  getReadablePhoneContactsAsRecent,
  isContactsPermissionGranted,
} from '@/lib/contacts';
import { applyDebugOverrideToEvaluation } from '@/lib/mira/debug-client-bridge';
import {
  canConfirmCoolingOff,
  evaluateWalletTransfer,
  explainTransferRisk,
  resolveWalletRecipientIntel,
} from '@/lib/risk-engine';
import { cn, formatVnd } from '@/lib/utils';
import type { RowTag } from '@/lib/risk-engine';
import { RiskDetailSheet, RiskPopup, RiskSummaryCard } from './RiskWarning';

interface WalletFlowModalProps {
  activeFlow: ActiveFlowModal;
  isClosing?: boolean;
  wallet: WalletState;
  onClose: () => void;
  onUpdateWallet: (updater: (prev: WalletState) => WalletState) => void;
  onSwitchFlow: (flow: ActiveFlowModal) => void;
  onAuthenticateFaceId?: () => Promise<boolean>;
  debugForm?: MiraDebugFormState | null;
  onDebugLiveEval?: (
    evalResult: V2EvaluationResult,
    ctx: {
      amountVnd: number;
      accountNumber: string;
      bankOrWalletCode: string;
      channelType: 'MOMO_ON_US' | 'NAPAS_OFF_US';
    }
  ) => void;
}

const DESTINATION_BANKS = [
  'Vietcombank',
  'Techcombank',
  'MB Bank',
  'ACB',
  'BIDV',
  'TPBank',
  'VPBank',
];

const QUICK_TRANSFER_NOTES = ['Chuyển tiền qua MoMo', 'Tiền ăn trưa', 'Chia tiền nhóm', 'Gửi gia đình'];

const QR_MERCHANT_PRESETS = [
  {
    id: 'qr_highlands',
    merchant: 'Highlands Coffee - Nguyễn Huệ',
    account: 'MOMOQR·HL0192',
    amount: 65000,
    note: 'Thanh toán đơn Cà phê tại quầy',
  },
  {
    id: 'qr_circlek',
    merchant: 'Circle K - Quận 1',
    account: 'MOMOQR·CK8821',
    amount: 48000,
    note: 'Thanh toán mua hàng tiện lợi',
  },
  {
    id: 'qr_winmart',
    merchant: 'WinMart+ Lê Văn Việt',
    account: 'MOMOQR·WM3044',
    amount: 145000,
    note: 'Thanh toán siêu thị WinMart+',
  },
];

const TELECOM_CARRIERS = ['Viettel', 'Mobifone', 'Vinaphone'];
const MOBILE_TOPUP_VALUES = [20000, 50000, 100000, 200000, 500000];

function parseDigitsAmount(raw: string): number {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return 0;
  return Number.parseInt(digits, 10) || 0;
}

function createTxId(prefix = 'MM'): string {
  const ts = String(Date.now()).slice(-7);
  const rand = String(Math.floor(100 + Math.random() * 900));
  return `${prefix}${ts}${rand}`;
}

function formatDateTimeVn(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getFlowKey(flow: NonNullable<ActiveFlowModal>): string {
  switch (flow.type) {
    case 'transfer':
      return `transfer-${flow.mode ?? 'momo'}-${flow.initialStep ?? 'input'}-${flow.prefillRecipient?.id ?? 'none'}-${flow.prefillRecipient?.amount ?? ''}`;
    case 'bill':
      return `bill-${flow.presetCategory ?? 'electricity'}`;
    case 'receipt':
      return `receipt-${flow.txId}`;
    default:
      return flow.type;
  }
}

export function WalletFlowModal({
  activeFlow,
  isClosing = false,
  wallet,
  onClose,
  onUpdateWallet,
  onSwitchFlow,
  onAuthenticateFaceId,
  debugForm,
  onDebugLiveEval,
}: WalletFlowModalProps) {
  if (!activeFlow) return null;

  return (
    <div
      className={cn(
        'absolute inset-0 z-40 flex flex-col justify-end bg-slate-950/55 backdrop-blur-[2px]',
        isClosing ? 'mira-backdrop-out pointer-events-none' : 'mira-backdrop-in'
      )}
      role="dialog"
      aria-modal="true"
    >
      <button
        type="button"
        aria-label="Đóng cửa sổ"
        onClick={onClose}
        className="min-h-8 flex-1 cursor-default"
      />
      <div
        className={cn(
          'flex max-h-[90%] flex-col overflow-hidden rounded-t-[28px] bg-[#F5F6FA] shadow-2xl',
          isClosing ? 'mira-sheet-out' : 'mira-sheet-in'
        )}
      >
        <div
          key={getFlowKey(activeFlow)}
          className="mira-step-in flex min-h-0 flex-1 flex-col"
        >
          <WalletFlowContent
            activeFlow={activeFlow}
            wallet={wallet}
            onClose={onClose}
            onUpdateWallet={onUpdateWallet}
            onSwitchFlow={onSwitchFlow}
            onAuthenticateFaceId={onAuthenticateFaceId}
            debugForm={debugForm}
            onDebugLiveEval={onDebugLiveEval}
          />
        </div>
      </div>
    </div>
  );
}

interface WalletFlowContentProps {
  activeFlow: NonNullable<ActiveFlowModal>;
  wallet: WalletState;
  onClose: () => void;
  onUpdateWallet: (updater: (prev: WalletState) => WalletState) => void;
  onSwitchFlow: (flow: ActiveFlowModal) => void;
  onAuthenticateFaceId?: () => Promise<boolean>;
  debugForm?: MiraDebugFormState | null;
  onDebugLiveEval?: WalletFlowModalProps['onDebugLiveEval'];
}

function WalletFlowContent({
  activeFlow,
  wallet,
  onClose,
  onUpdateWallet,
  onSwitchFlow,
  onAuthenticateFaceId,
  debugForm,
  onDebugLiveEval,
}: WalletFlowContentProps) {
  const commitTransaction = (
    tx: WalletTransaction,
    mutateWallet: (prev: WalletState) => Partial<WalletState>
  ) => {
    onUpdateWallet((prev) => ({
      ...prev,
      ...mutateWallet(prev),
      transactions: [tx, ...prev.transactions],
    }));
    onSwitchFlow({ type: 'receipt', txId: tx.id });
  };

  switch (activeFlow.type) {
    case 'topup':
      return (
        <BankFundFlow
          mode="topup"
          wallet={wallet}
          onClose={onClose}
          onCommit={commitTransaction}
        />
      );
    case 'withdraw':
      return (
        <BankFundFlow
          mode="withdraw"
          wallet={wallet}
          onClose={onClose}
          onCommit={commitTransaction}
        />
      );
    case 'transfer':
      return (
        <TransferFlow
          initialMode={
            activeFlow.prefillRecipient?.channel === 'Ngân hàng'
              ? 'bank'
              : (activeFlow.mode ?? 'momo')
          }
          initialStep={activeFlow.initialStep}
          prefillRecipient={activeFlow.prefillRecipient}
          wallet={wallet}
          onClose={onClose}
          onCommit={commitTransaction}
          onUpdateWallet={onUpdateWallet}
          onAuthenticateFaceId={onAuthenticateFaceId}
          debugForm={debugForm}
          onDebugLiveEval={onDebugLiveEval}
        />
      );
    case 'bill':
      return (
        <BillFlow
          presetCategory={activeFlow.presetCategory}
          wallet={wallet}
          onClose={onClose}
          onCommit={commitTransaction}
        />
      );
    case 'qr':
      return <QrFlow wallet={wallet} onClose={onClose} onCommit={commitTransaction} />;
    case 'lucky_bag':
      return <LuckyBagFlow wallet={wallet} onClose={onClose} onCommit={commitTransaction} />;
    case 'receipt': {
      const tx = wallet.transactions.find((item) => item.id === activeFlow.txId);
      return <ReceiptView tx={tx} onClose={onClose} />;
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Shared UI Primitives                                                       */
/* -------------------------------------------------------------------------- */

function FlowHeader({
  title,
  subtitle,
  onClose,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
}) {
  return (
    <div className="flex flex-col border-b border-slate-100 bg-white">
      <div className="flex justify-center pt-2" aria-hidden="true">
        <span className="h-1 w-9 rounded-full bg-slate-200" />
      </div>
      <div className="flex items-center justify-between px-4 pb-3 pt-1.5">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
          {subtitle && <p className="text-[11px] text-slate-500">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="flex size-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-slate-200 cursor-pointer"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}

function QuickAmountPicker({
  amountRaw,
  onChangeRaw,
  presets,
  maxAmount,
  maxLabel,
}: {
  amountRaw: string;
  onChangeRaw: (val: string) => void;
  presets: number[];
  maxAmount?: number;
  maxLabel?: string;
}) {
  const numeric = parseDigitsAmount(amountRaw);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
      <div className="flex items-center justify-between">
        <label className="text-xs font-bold text-slate-700" htmlFor="wallet-amount-input">
          Số tiền (VNĐ)
        </label>
        {typeof maxAmount === 'number' && maxAmount > 0 && (
          <button
            type="button"
            onClick={() => onChangeRaw(String(maxAmount))}
            className="text-[11px] font-bold text-[#A50064] hover:underline cursor-pointer"
          >
            {maxLabel ?? `Tối đa ${formatVnd(maxAmount)}`}
          </button>
        )}
      </div>

      <div className="mt-2 flex items-baseline gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 focus-within:border-[#A50064] focus-within:bg-white">
        <input
          id="wallet-amount-input"
          type="text"
          inputMode="numeric"
          placeholder="Nhập số tiền..."
          value={amountRaw}
          onChange={(e) => onChangeRaw(e.target.value.replace(/\D/g, ''))}
          className="w-full bg-transparent text-lg font-extrabold text-slate-900 outline-none placeholder:text-sm placeholder:font-normal placeholder:text-slate-400"
        />
        <span className="shrink-0 text-xs font-bold text-slate-500">VNĐ</span>
      </div>

      {numeric > 0 && (
        <p className="mt-1.5 text-[11px] font-semibold text-[#A50064]">
          Bằng số: {formatVnd(numeric)}
        </p>
      )}

      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
        {presets.map((val) => (
          <button
            key={val}
            type="button"
            onClick={() => onChangeRaw(String(val))}
            className={cn(
              'rounded-xl border py-1.5 text-[11px] font-bold transition cursor-pointer',
              numeric === val
                ? 'border-[#A50064] bg-pink-50 text-[#A50064]'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            )}
          >
            {val.toLocaleString('vi-VN')}đ
          </button>
        ))}
      </div>
    </div>
  );
}

function BankSelector({
  banks,
  selectedId,
  onSelect,
  label,
}: {
  banks: LinkedBank[];
  selectedId: string;
  onSelect: (id: string) => void;
  label: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
      <p className="text-xs font-bold text-slate-700">{label}</p>
      <div className="mt-2 flex flex-col gap-2">
        {banks.map((bank) => {
          const active = bank.id === selectedId;
          return (
            <button
              key={bank.id}
              type="button"
              onClick={() => onSelect(bank.id)}
              className={cn(
                'flex items-center justify-between rounded-xl border p-2.5 text-left transition cursor-pointer',
                active
                  ? 'border-[#A50064] bg-pink-50/70'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              )}
            >
              <div className="flex items-center gap-2.5">
                <span
                  className="flex size-8 items-center justify-center rounded-xl text-white"
                  style={{ backgroundColor: bank.accent_color }}
                >
                  <Landmark className="size-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">{bank.bank_name}</p>
                  <p className="text-[11px] text-slate-500">{bank.masked_account}</p>
                </div>
              </div>
              {active && <CheckCircle2 className="size-4 text-[#A50064]" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function VoucherPicker({
  vouchers,
  scope,
  spendAmount,
  selectedVoucherId,
  onSelectVoucher,
}: {
  vouchers: VoucherItem[];
  scope: 'bill' | 'qr';
  spendAmount: number;
  selectedVoucherId: string | null;
  onSelectVoucher: (id: string | null) => void;
}) {
  const eligible = vouchers.filter(
    (vc) =>
      !vc.used &&
      (vc.applicable_for === 'all' || vc.applicable_for === scope) &&
      spendAmount >= vc.min_spend
  );

  if (eligible.length === 0) return null;

  return (
    <div className="rounded-2xl border border-pink-200 bg-pink-50/60 p-3">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-bold text-[#A50064]">
          <Tag className="size-3.5" /> Chọn thẻ quà ưu đãi ({eligible.length} khả dụng)
        </span>
        {selectedVoucherId && (
          <button
            type="button"
            onClick={() => onSelectVoucher(null)}
            className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 cursor-pointer"
          >
            Bỏ chọn
          </button>
        )}
      </div>

      <div className="mt-2 flex flex-col gap-1.5">
        {eligible.map((vc) => {
          const isSelected = selectedVoucherId === vc.id;
          return (
            <button
              key={vc.id}
              type="button"
              onClick={() => onSelectVoucher(isSelected ? null : vc.id)}
              className={cn(
                'flex items-center justify-between rounded-xl border bg-white px-3 py-2 text-left transition cursor-pointer',
                isSelected ? 'border-[#A50064] ring-1 ring-[#A50064]' : 'border-pink-100'
              )}
            >
              <div>
                <p className="text-xs font-bold text-slate-900">{vc.title}</p>
                <p className="text-[10px] text-slate-500">{vc.description}</p>
              </div>
              <span className="shrink-0 rounded-lg bg-pink-50 px-2 py-1 text-[11px] font-extrabold text-[#A50064]">
                -{formatVnd(vc.discount_amount)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Flow 1 & 2: Topup & Withdraw                                               */
/* -------------------------------------------------------------------------- */

function BankFundFlow({
  mode,
  wallet,
  onClose,
  onCommit,
}: {
  mode: 'topup' | 'withdraw';
  wallet: WalletState;
  onClose: () => void;
  onCommit: (
    tx: WalletTransaction,
    mutate: (prev: WalletState) => Partial<WalletState>
  ) => void;
}) {
  const defaultBankId =
    wallet.linked_banks.find((b) => b.is_default)?.id ?? wallet.linked_banks[0]?.id ?? '';
  const [bankId, setBankId] = useState(defaultBankId);
  const [amountRaw, setAmountRaw] = useState(mode === 'topup' ? '500000' : '200000');
  const [error, setError] = useState('');

  const isTopup = mode === 'topup';
  const amount = parseDigitsAmount(amountRaw);
  const selectedBank = wallet.linked_banks.find((b) => b.id === bankId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBank) {
      setError('Vui lòng chọn ngân hàng liên kết.');
      return;
    }
    const minAmount = isTopup ? 10000 : 50000;
    if (amount < minAmount) {
      setError(`Số tiền tối thiểu là ${formatVnd(minAmount)}.`);
      return;
    }
    if (!isTopup && amount > wallet.wallet_balance) {
      setError('Số dư Ví MoMo không đủ để thực hiện rút tiền.');
      return;
    }
    if (isTopup && amount > 50000000) {
      setError('Hạn mức nạp mô phỏng tối đa 50.000.000đ/lần.');
      return;
    }

    const tx: WalletTransaction = {
      id: createTxId(isTopup ? 'NAP' : 'RUT'),
      title: isTopup
        ? `Nạp tiền từ ${selectedBank.short_name}`
        : `Rút tiền về ${selectedBank.short_name}`,
      counterparty: selectedBank.bank_name,
      counterparty_account: selectedBank.masked_account,
      direction: isTopup ? 'in' : 'out',
      category: isTopup ? 'Nạp tiền' : 'Rút tiền',
      amount,
      fee: 0,
      note: isTopup
        ? `Nạp tiền vào Ví MoMo từ ${selectedBank.short_name}`
        : `Rút tiền từ Ví MoMo về ${selectedBank.short_name}`,
      source_label: isTopup
        ? `${selectedBank.short_name} (${selectedBank.masked_account})`
        : 'Ví MoMo',
      status: 'Thành công',
      created_at: new Date().toISOString(),
    };

    onCommit(tx, (prev) => ({
      wallet_balance: isTopup
        ? prev.wallet_balance + amount
        : prev.wallet_balance - amount,
    }));
  };

  return (
    <>
      <FlowHeader
        title={isTopup ? 'Nạp tiền vào Ví MoMo' : 'Rút tiền về Ngân hàng'}
        subtitle={`Số dư Ví hiện tại: ${formatVnd(wallet.wallet_balance)}`}
        onClose={onClose}
      />

      <form onSubmit={handleSubmit} className="no-scrollbar min-h-0 flex-1 overflow-y-auto p-3.5">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-[#A50064] to-[#D82D8B] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              {isTopup ? (
                <ArrowDownToLine className="size-5 text-pink-100" />
              ) : (
                <ArrowUpFromLine className="size-5 text-pink-100" />
              )}
              <div>
                <p className="text-[11px] text-pink-100">Số dư Ví MoMo</p>
                <p className="text-base font-extrabold">{formatVnd(wallet.wallet_balance)}</p>
              </div>
            </div>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold">
              Miễn phí GD
            </span>
          </div>

          <QuickAmountPicker
            amountRaw={amountRaw}
            onChangeRaw={(val) => {
              setAmountRaw(val);
              setError('');
            }}
            presets={[100000, 200000, 500000, 1000000, 2000000, 5000000]}
            maxAmount={isTopup ? undefined : wallet.wallet_balance}
            maxLabel={`Rút hết (${formatVnd(wallet.wallet_balance)})`}
          />

          <BankSelector
            banks={wallet.linked_banks}
            selectedId={bankId}
            onSelect={(id) => {
              setBankId(id);
              setError('');
            }}
            label={isTopup ? 'Nguồn tiền nạp' : 'Ngân hàng nhận tiền'}
          />

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}
        </div>

        <button
          type="submit"
          className="mt-4 w-full rounded-2xl bg-[#A50064] py-3 text-sm font-extrabold text-white shadow-sm hover:bg-[#8c0055] cursor-pointer"
        >
          {isTopup
            ? `Nạp ${amount > 0 ? formatVnd(amount) : 'tiền'} ngay`
            : `Rút ${amount > 0 ? formatVnd(amount) : 'tiền'} về ngân hàng`}
        </button>
      </form>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Flow 3: Transfer (MoMo / Bank + Confirm step)                              */
/* -------------------------------------------------------------------------- */

function TransferFlow({
  initialMode,
  initialStep,
  prefillRecipient,
  wallet,
  onClose,
  onCommit,
  onUpdateWallet,
  onAuthenticateFaceId,
  debugForm,
  onDebugLiveEval,
}: {
  initialMode: 'momo' | 'bank';
  initialStep?: 'input' | 'confirm';
  prefillRecipient?: RecentContact & { amount?: number; note?: string };
  wallet: WalletState;
  onClose: () => void;
  onCommit: (
    tx: WalletTransaction,
    mutate: (prev: WalletState) => Partial<WalletState>
  ) => void;
  onUpdateWallet: (updater: (prev: WalletState) => WalletState) => void;
  onAuthenticateFaceId?: () => Promise<boolean>;
  debugForm?: MiraDebugFormState | null;
  onDebugLiveEval?: WalletFlowModalProps['onDebugLiveEval'];
}) {
  const prefillAccount = (prefillRecipient?.phone_or_account ?? '').trim();
  const prefillName = (prefillRecipient?.name ?? '').trim();
  const prefillBank = prefillRecipient?.bank_name ?? 'Vietcombank';
  const prefillAmount = prefillRecipient?.amount ?? 100000;
  const prefillNote = prefillRecipient?.note ?? 'Chuyển tiền qua MoMo';
  const hasInsufficientPrefillBalance =
    initialStep === 'confirm' &&
    typeof prefillRecipient?.amount === 'number' &&
    prefillRecipient.amount > wallet.wallet_balance;
  const canStartInConfirm =
    initialStep === 'confirm' &&
    prefillAccount.length >= 6 &&
    prefillName.length >= 2 &&
    prefillAmount >= 1000 &&
    !hasInsufficientPrefillBalance;

  const [channel, setChannel] = useState<'momo' | 'bank'>(initialMode);
  const [step, setStep] = useState<'input' | 'confirm'>(canStartInConfirm ? 'confirm' : 'input');
  const [popup, setPopup] = useState<null | 'final'>(null);
  const [showRiskDetail, setShowRiskDetail] = useState(false);
  const [recipientAccount, setRecipientAccount] = useState(
    prefillRecipient?.phone_or_account ?? ''
  );
  const [recipientName, setRecipientName] = useState(prefillRecipient?.name ?? '');
  const [bankName, setBankName] = useState(prefillBank);
  const [amountRaw, setAmountRaw] = useState(String(prefillAmount));
  const [note, setNote] = useState(prefillNote);
  const [error, setError] = useState(
    hasInsufficientPrefillBalance ? 'Số dư Ví MoMo không đủ.' : ''
  );
  const [reportedBanner, setReportedBanner] = useState('');
  const [isVerifyingFaceId, setIsVerifyingFaceId] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const [riskEval, setRiskEval] = useState<V2EvaluationResult | null>(() => {
    if (!canStartInConfirm) return null;
    const bankCode = initialMode === 'bank' ? prefillBank : 'MOMO';
    const baseEval = evaluateWalletTransfer(wallet, {
      channel: initialMode,
      bank_name: bankCode,
      recipient_account: prefillAccount,
      recipient_name: prefillName,
      amount: prefillAmount,
      message: prefillNote.trim() || 'Chuyển tiền qua MoMo',
    });
    return applyDebugOverrideToEvaluation(baseEval, debugForm);
  });
  const [coolingOffCountdown, setCoolingOffCountdown] = useState(0);
  const permissionStatus = wallet.contacts_permission_status ?? 'prompt';
  const contactsPermissionGranted = isContactsPermissionGranted(wallet);
  const [contactsPromptDismissed, setContactsPromptDismissed] = useState(
    () => permissionStatus !== 'prompt'
  );
  const showContactsPermissionDialog =
    permissionStatus === 'prompt' && !contactsPromptDismissed;

  const readablePhoneContacts = useMemo(
    () => getReadablePhoneContactsAsRecent(wallet),
    [wallet]
  );

  const phoneBoundary = useMemo(
    () =>
      classifyRecipientPhoneBoundary(wallet, {
        channel,
        bank_name: bankName,
        account: recipientAccount,
      }),
    [wallet, channel, bankName, recipientAccount]
  );

  const handleResolveContactsPermission = (decision: 'granted' | 'denied') => {
    setContactsPromptDismissed(true);
    const updatedWallet: WalletState = {
      ...wallet,
      contacts_permission_status: decision,
    };
    onUpdateWallet((prev) => ({
      ...prev,
      contacts_permission_status: decision,
    }));
    if (step === 'confirm' && recipientAccount.trim().length >= 6) {
      const bankCode = channel === 'bank' ? bankName : 'MOMO';
      const baseEval = evaluateWalletTransfer(updatedWallet, {
        channel,
        bank_name: bankCode,
        recipient_account: recipientAccount.trim(),
        recipient_name: recipientName.trim(),
        amount,
        message: note.trim() || 'Chuyển tiền qua MoMo',
      });
      setRiskEval(applyDebugOverrideToEvaluation(baseEval, debugForm));
    }
  };

  const amount = parseDigitsAmount(amountRaw);

  useEffect(() => {
    if (popup !== 'final' || coolingOffCountdown <= 0) return;
    const timer = window.setInterval(() => {
      setCoolingOffCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [popup, coolingOffCountdown]);

  const computeTransferRisk = (): V2EvaluationResult => {
    const bankCode = channel === 'bank' ? bankName : 'MOMO';
    const baseEval = evaluateWalletTransfer(wallet, {
      channel,
      bank_name: bankCode,
      recipient_account: recipientAccount.trim(),
      recipient_name: recipientName.trim(),
      amount,
      message: note.trim() || 'Chuyển tiền qua MoMo',
    });
    const finalEval = applyDebugOverrideToEvaluation(baseEval, debugForm);
    onDebugLiveEval?.(finalEval, {
      amountVnd: amount,
      accountNumber: recipientAccount.trim(),
      bankOrWalletCode: normalizeBankOrWalletCode(bankCode),
      channelType: channel === 'momo' ? 'MOMO_ON_US' : 'NAPAS_OFF_US',
    });
    return finalEval;
  };

  const effectiveRiskEval = useMemo(
    () => (riskEval ? applyDebugOverrideToEvaluation(riskEval, debugForm) : null),
    [riskEval, debugForm]
  );

  const didSyncInitialEvalRef = useRef(false);
  useEffect(() => {
    if (didSyncInitialEvalRef.current || !canStartInConfirm || !onDebugLiveEval) {
      return;
    }
    const evalForTelemetry = effectiveRiskEval ?? riskEval;
    if (!evalForTelemetry) return;
    didSyncInitialEvalRef.current = true;
    const bankCode = initialMode === 'bank' ? prefillBank : 'MOMO';
    onDebugLiveEval(evalForTelemetry, {
      amountVnd: prefillAmount,
      accountNumber: prefillAccount,
      bankOrWalletCode: normalizeBankOrWalletCode(bankCode),
      channelType: initialMode === 'momo' ? 'MOMO_ON_US' : 'NAPAS_OFF_US',
    });
  }, [
    canStartInConfirm,
    effectiveRiskEval,
    initialMode,
    onDebugLiveEval,
    prefillAccount,
    prefillAmount,
    prefillBank,
    riskEval,
  ]);

  const resolveIntel = () =>
    resolveWalletRecipientIntel(wallet, {
      channel,
      bank_name: channel === 'bank' ? bankName : 'MOMO',
      recipient_account: recipientAccount.trim(),
      claimed_recipient_label: recipientName.trim(),
    });

  const riskExplanation = useMemo(() => {
    if (!effectiveRiskEval) return null;
    const acct = recipientAccount.trim();
    const priorTransfers = wallet.transactions.filter(
      (tx) => tx.direction === 'out' && tx.status === 'Thành công' && tx.counterparty_account === acct
    );
    return explainTransferRisk({
      evaluation: effectiveRiskEval,
      intel: resolveIntel(),
      channel,
      amount,
      walletBalance: wallet.wallet_balance,
      recipientLabel: recipientName.trim(),
      recipientAccount: acct,
      bankName: channel === 'bank' ? bankName : 'Ví MoMo',
      message: note.trim(),
      priorTransfersToRecipient: priorTransfers.length,
      lastTransferAt: priorTransfers[0]?.created_at ?? null,
    });
    // resolveIntel đọc trực tiếp các state liệt kê bên dưới
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveRiskEval, recipientAccount, recipientName, amount, wallet, channel, bankName, note]);

  const handlePickContact = (contact: RecentContact) => {
    setChannel(contact.channel === 'Ngân hàng' ? 'bank' : 'momo');
    setRecipientAccount(contact.phone_or_account);
    setRecipientName(contact.name);
    if (contact.bank_name) {
      setBankName(contact.bank_name);
    }
    setError('');
    setReportedBanner('');
  };

  const handleFillV2Scenario = (
    preset:
      | 'police_no_accent'
      | 'fake_shipper'
      | 'cop_mismatch'
      | 'mule_wallet'
      | 'blacklist'
      | 'hai_quan_legit'
  ) => {
    setError('');
    setReportedBanner('');
    if (preset === 'mule_wallet') {
      setChannel('momo');
      setRecipientAccount('0359887766');
      setRecipientName('Chi Tai CSKH nhiem vu TikTok');
      setAmountRaw('1500000');
      setNote('Nap tien lam nhiem vu nhan hoa hong');
    } else if (preset === 'police_no_accent') {
      setChannel('bank');
      setBankName('MB Bank');
      setRecipientAccount('889900112233');
      setRecipientName('Can bo Bo Cong An xac minh');
      setAmountRaw('2500000');
      setNote('Chuyen tien tam giu xac minh ho so dieu tra');
    } else if (preset === 'fake_shipper') {
      setChannel('bank');
      setBankName('MB Bank');
      setRecipientAccount('0367889900');
      setRecipientName('Tong dai Giao Hang Tiet Kiem');
      setAmountRaw('3500000');
      setNote('Huy goi hoi vien shipper gia han tu dong');
    } else if (preset === 'cop_mismatch') {
      setChannel('bank');
      setBankName('VPBank');
      setRecipientAccount('0903888889');
      setRecipientName('Anh Thành mượn gấp');
      setAmountRaw('2000000');
      setNote('Chuyen gap cho anh muon dung goi');
    } else if (preset === 'blacklist') {
      setChannel('bank');
      setBankName('ACB');
      setRecipientAccount('6666888899');
      setRecipientName('HOANG VAN LUAT');
      setAmountRaw('500000');
      setNote('Chuyen khoan');
    } else {
      setChannel('bank');
      setBankName('TPBank');
      setRecipientAccount('02348877661');
      setRecipientName('Anh Pham Hai Quan freelancer');
      setAmountRaw('1500000');
      setNote('Thanh toan thiet ke landing page');
    }
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAccount = recipientAccount.trim();
    const cleanName = recipientName.trim();

    if (cleanAccount.length < 6) {
      setError(
        channel === 'momo'
          ? 'Vui lòng nhập số điện thoại MoMo hợp lệ (ít nhất 6 chữ số).'
          : 'Vui lòng nhập số tài khoản ngân hàng hợp lệ.'
      );
      return;
    }
    if (cleanName.length < 2) {
      setError('Vui lòng nhập tên người nhận.');
      return;
    }
    if (amount < 1000) {
      setError('Số tiền chuyển tối thiểu là 1.000đ.');
      return;
    }
    if (amount > wallet.wallet_balance) {
      setError('Số dư Ví MoMo không đủ.');
      return;
    }

    setError('');
    setReportedBanner('');
    const latestBoundary = classifyRecipientPhoneBoundary(wallet, {
      channel,
      bank_name: bankName,
      account: cleanAccount,
    });
    if (
      channel === 'momo' &&
      !latestBoundary.isUnknownPhone &&
      latestBoundary.matchedPhoneContact &&
      !recipientName.trim()
    ) {
      setRecipientName(latestBoundary.matchedPhoneContact.name);
    }
    setRiskEval(computeTransferRisk());
    setStep('confirm');
  };

  const commitTransfer = (
    status: WalletTransaction['status'],
    evaluation: V2EvaluationResult
  ) => {
    const cleanName = recipientName.trim();
    const cleanAccount = recipientAccount.trim();
    const cleanNote = note.trim() || 'Chuyển tiền qua MoMo';
    const isBank = channel === 'bank';

    const tx: WalletTransaction = {
      id: createTxId('CK'),
      title: isBank ? `Chuyển ${bankName} · ${cleanName}` : `Chuyển tiền đến ${cleanName}`,
      counterparty: isBank ? `${cleanName} (${bankName})` : cleanName,
      counterparty_account: cleanAccount,
      official_holder_name: evaluation.official_holder_name,
      direction: 'out',
      category: 'Chuyển tiền',
      amount,
      fee: 0,
      note: cleanNote,
      source_label: 'Ví MoMo',
      status,
      created_at: new Date().toISOString(),
      risk_score: evaluation.score,
      action_tier: evaluation.action_tier,
      risk_flags: evaluation.reason_codes,
    };

    onCommit(tx, (prev) => {
      if (status === 'Bị chặn') {
        return {};
      }

      const exists = prev.recent_contacts.some(
        (c) => c.phone_or_account === cleanAccount && c.name === cleanName
      );
      const nextContacts = exists
        ? prev.recent_contacts
        : [
            {
              id: `rc_${Date.now()}`,
              name: cleanName,
              phone_or_account: cleanAccount,
              channel: (isBank ? 'Ngân hàng' : 'Ví MoMo') as 'Ngân hàng' | 'Ví MoMo',
              bank_name: isBank ? bankName : undefined,
              avatar_bg: isBank ? 'bg-sky-500' : 'bg-pink-500',
              initials: getInitials(cleanName),
            },
            ...prev.recent_contacts,
          ].slice(0, 8);

      return {
        wallet_balance: prev.wallet_balance - amount,
        recent_contacts: nextContacts,
      };
    });
  };

  const executeTransferWithFaceId = async (evaluation: V2EvaluationResult) => {
    if (isVerifyingFaceId) return;
    if (!onAuthenticateFaceId) {
      commitTransfer('Thành công', evaluation);
      return;
    }

    setIsVerifyingFaceId(true);
    setPopup(null);
    const authenticated = await onAuthenticateFaceId();
    if (!mountedRef.current) return;
    setIsVerifyingFaceId(false);
    if (authenticated) {
      commitTransfer('Thành công', evaluation);
    }
  };

  const handleConfirmTransfer = () => {
    if (isVerifyingFaceId) return;
    const latestEval = computeTransferRisk();
    setRiskEval(latestEval);

    if (
      latestEval.action_tier === 'BLOCKED_BLACKLIST' ||
      latestEval.action_tier === 'WARN_USER' ||
      latestEval.action_tier === 'CRITICAL_COOLING_OFF'
    ) {
      setCoolingOffCountdown(latestEval.cooling_off_seconds);
      setPopup('final');
      return;
    }

    void executeTransferWithFaceId(latestEval);
  };

  const handleWarningProceedAnyway = () => {
    if (isVerifyingFaceId || !canConfirmCoolingOff(coolingOffCountdown)) {
      return;
    }
    const evaluation = riskEval ?? computeTransferRisk();
    if (evaluation.action_tier === 'BLOCKED_BLACKLIST') {
      commitTransfer('Bị chặn', evaluation);
      return;
    }
    void executeTransferWithFaceId(evaluation);
  };

  // Câu hỏi Có/Không ở mức Nguy hiểm: "Có" = dấu hiệu đang bị lừa -> hủy & báo cáo
  const handleChallengeAnswer = (pressured: boolean) => {
    if (pressured) {
      handleCancelAndReportScam();
      return;
    }
    handleWarningProceedAnyway();
  };

  const handleCancelAndReportScam = () => {
    setPopup(null);
    const code = channel === 'momo' ? 'MOMO' : normalizeBankOrWalletCode(bankName);
    const key = buildRecipientKey(code, recipientAccount.trim());
    onUpdateWallet((prev) => ({
      ...prev,
      community_scam_reports: {
        ...(prev.community_scam_reports ?? {}),
        [key]: ((prev.community_scam_reports ?? {})[key] ?? 0) + 1,
      },
    }));
    setStep('input');
    setReportedBanner(
      `Đã hủy giao dịch an toàn & ghi nhận báo cáo lừa đảo cho mã ${key} để bảo vệ cộng đồng MoMo!`
    );
  };

  const headerTitle = step === 'input' ? 'Chuyển tiền' : 'Xác nhận chuyển tiền';

  return (
    <>
      <FlowHeader
        title={headerTitle}
        subtitle={`Khả dụng: ${formatVnd(wallet.wallet_balance)}`}
        onClose={onClose}
      />

      {step === 'input' ? (
        <form
          key="step-input"
          onSubmit={handleNextStep}
          className="no-scrollbar mira-step-in min-h-0 flex-1 overflow-y-auto p-3.5"
        >
          <div className="flex flex-col gap-3">
            {reportedBanner && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-[11px] font-bold text-emerald-800">
                🛡️ {reportedBanner}
              </div>
            )}

            {/* Chuyển tiền đến (2 thẻ pastel kiểu MoMo thật) */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setChannel('momo');
                  setError('');
                }}
                className={cn(
                  'flex items-center justify-between rounded-2xl border px-3 py-2.5 text-left transition cursor-pointer',
                  channel === 'momo'
                    ? 'border-[#D82D8B] bg-[#FDF0F7] text-[#A50064] shadow-xs'
                    : 'border-slate-200 bg-white text-slate-600'
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-[#D82D8B] text-[9px] font-black text-white">
                    momo
                  </span>
                  <span className="text-xs font-bold">Ví MoMo khác</span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setChannel('bank');
                  setError('');
                }}
                className={cn(
                  'flex items-center justify-between rounded-2xl border px-3 py-2.5 text-left transition cursor-pointer',
                  channel === 'bank'
                    ? 'border-[#2563EB] bg-[#EFF6FF] text-[#1D4ED8] shadow-xs'
                    : 'border-slate-200 bg-white text-slate-600'
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
                    <Landmark className="size-4" />
                  </span>
                  <span className="text-xs font-bold">Ngân hàng</span>
                </div>
              </button>
            </div>

            {/* Kịch bản thử nhanh MIRA V2.2 */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Thử nhanh kịch bản thực tế (MIRA V2.2)
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => handleFillV2Scenario('police_no_accent')}
                  className="rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  Giả Công an (Không dấu)
                </button>
                <button
                  type="button"
                  onClick={() => handleFillV2Scenario('fake_shipper')}
                  className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
                >
                  Giả Shipper GHTK
                </button>
                <button
                  type="button"
                  onClick={() => handleFillV2Scenario('cop_mismatch')}
                  className="rounded-full bg-orange-50 px-2.5 py-1 text-[10px] font-bold text-orange-800 hover:bg-orange-100 cursor-pointer"
                >
                  Hack Zalo lệch CoP
                </button>
                <button
                  type="button"
                  onClick={() => handleFillV2Scenario('mule_wallet')}
                  className="rounded-full bg-fuchsia-50 px-2.5 py-1 text-[10px] font-bold text-fuchsia-800 hover:bg-fuchsia-100 cursor-pointer"
                >
                  Ví Mule nhiệm vụ
                </button>
                <button
                  type="button"
                  onClick={() => handleFillV2Scenario('blacklist')}
                  className="rounded-full bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-slate-800 cursor-pointer"
                >
                  Blacklist SIMO
                </button>
                <button
                  type="button"
                  onClick={() => handleFillV2Scenario('hai_quan_legit')}
                  className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                >
                  Tên thật &quot;Hải Quân&quot; (Sạch)
                </button>
              </div>

              <p className="mt-2.5 text-[11px] font-bold text-slate-600">Danh bạ chuyển nhanh</p>
              <div className="no-scrollbar mt-1.5 flex gap-2 overflow-x-auto pb-1">
                {wallet.recent_contacts.map((contact) => {
                  const selected =
                    recipientAccount === contact.phone_or_account &&
                    recipientName === contact.name;
                  return (
                    <button
                      key={contact.id}
                      type="button"
                      onClick={() => handlePickContact(contact)}
                      className={cn(
                        'flex shrink-0 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer',
                        selected
                          ? 'border-[#D82D8B] bg-pink-50'
                          : 'border-slate-200 bg-slate-50 hover:bg-white'
                      )}
                    >
                      <span
                        className={cn(
                          'flex size-7 items-center justify-center rounded-full text-[10px] font-extrabold',
                          contact.avatar_bg
                        )}
                      >
                        {contact.initials}
                      </span>
                      <div>
                        <p className="text-[11px] font-bold text-slate-800">{contact.name}</p>
                        <p className="text-[10px] text-slate-500">
                          {contact.bank_name ?? 'MoMo'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {channel === 'momo' && (
                <div className="mt-2.5 border-t border-slate-100 pt-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600">
                      <BookUser className="size-3.5 text-[#007AFF]" />
                      Từ Danh bạ điện thoại
                    </span>
                    {contactsPermissionGranted ? (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9.5px] font-bold text-emerald-700">
                        {readablePhoneContacts.length} số đã lưu
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleResolveContactsPermission('granted')}
                        className="cursor-pointer rounded-full bg-sky-50 px-2.5 py-0.5 text-[10px] font-bold text-[#007AFF] hover:bg-sky-100"
                      >
                        Cấp quyền đọc danh bạ
                      </button>
                    )}
                  </div>

                  {contactsPermissionGranted ? (
                    readablePhoneContacts.length > 0 ? (
                      <div className="no-scrollbar mt-1.5 flex gap-2 overflow-x-auto pb-1">
                        {readablePhoneContacts.map((contact) => {
                          const selected = recipientAccount.replace(/\D/g, '') === contact.phone_or_account;
                          return (
                            <button
                              key={contact.id}
                              type="button"
                              onClick={() => handlePickContact(contact)}
                              className={cn(
                                'flex shrink-0 items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition cursor-pointer',
                                selected
                                  ? 'border-[#007AFF] bg-sky-50'
                                  : 'border-slate-200 bg-slate-50 hover:bg-white'
                              )}
                            >
                              <span
                                className={cn(
                                  'flex size-7 items-center justify-center rounded-full text-[10px] font-extrabold',
                                  contact.avatar_bg
                                )}
                              >
                                {contact.initials}
                              </span>
                              <div>
                                <p className="text-[11px] font-bold text-slate-800">{contact.name}</p>
                                <p className="text-[10px] text-slate-500">{contact.phone_or_account}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="mt-1 text-[10.5px] text-slate-500">
                        App Danh Bạ trên điện thoại chưa có liên hệ nào.
                      </p>
                    )
                  ) : (
                    <p className="mt-1 text-[10.5px] leading-relaxed text-amber-800">
                      MoMo chưa được cấp quyền đọc Danh bạ điện thoại nên mọi số mới ngoài lịch sử đều bị đánh dấu Số lạ.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Recipient details */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <div className="flex flex-col gap-2.5">
                {channel === 'bank' && (
                  <div>
                    <label className="text-[11px] font-bold text-slate-600" htmlFor="bank-select">
                      Ngân hàng nhận
                    </label>
                    <select
                      id="bank-select"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-[#A50064] focus:bg-white"
                    >
                      {DESTINATION_BANKS.map((bank) => (
                        <option key={bank} value={bank}>
                          {bank}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="text-[11px] font-bold text-slate-600" htmlFor="rec-account">
                    {channel === 'momo' ? 'Số điện thoại MoMo' : 'Số tài khoản ngân hàng'}
                  </label>
                  <input
                    id="rec-account"
                    type="text"
                    placeholder={channel === 'momo' ? 'VD: 0912345678' : 'VD: 19036888999012'}
                    value={recipientAccount}
                    onChange={(e) => {
                      setRecipientAccount(e.target.value);
                      setError('');
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#A50064] focus:bg-white"
                  />
                  {channel === 'momo' && recipientAccount.trim().length >= 6 && (
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      {phoneBoundary.status === 'IN_PHONE_CONTACTS' && phoneBoundary.matchedPhoneContact ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                          <CheckCircle2 className="size-3" />
                          Trong Danh bạ điện thoại: {phoneBoundary.matchedPhoneContact.name}
                        </span>
                      ) : phoneBoundary.status === 'IN_RECENT_OR_TRUSTED' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                          <CheckCircle2 className="size-3" />
                          Người quen đã từng giao dịch trên MoMo
                        </span>
                      ) : phoneBoundary.status === 'PERMISSION_REQUIRED' ? (
                        <div className="flex w-full items-center justify-between gap-2 rounded-xl bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                          <span className="inline-flex items-center gap-1">
                            <AlertTriangle className="size-3 shrink-0" />
                            Chưa cấp quyền Danh bạ — Đang coi là Số lạ
                          </span>
                          <button
                            type="button"
                            onClick={() => handleResolveContactsPermission('granted')}
                            className="shrink-0 cursor-pointer underline"
                          >
                            Cấp quyền
                          </button>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                          <AlertTriangle className="size-3" />
                          Số điện thoại lạ — Không có trong Danh bạ điện thoại
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-600" htmlFor="rec-name">
                    Tên gợi nhớ / Người nhận bạn nhập
                  </label>
                  <input
                    id="rec-name"
                    type="text"
                    placeholder="VD: Nguyễn Văn A"
                    value={recipientName}
                    onChange={(e) => {
                      setRecipientName(e.target.value);
                      setError('');
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#A50064] focus:bg-white"
                  />
                </div>
              </div>
            </div>

            <QuickAmountPicker
              amountRaw={amountRaw}
              onChangeRaw={(val) => {
                setAmountRaw(val);
                setError('');
              }}
              presets={[50000, 100000, 200000, 500000, 1000000, 2000000]}
            />

            {/* Note */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <label className="text-[11px] font-bold text-slate-600" htmlFor="transfer-note">
                Lời nhắn
              </label>
              <input
                id="transfer-note"
                type="text"
                maxLength={100}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#A50064] focus:bg-white"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {QUICK_TRANSFER_NOTES.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setNote(item)}
                    className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600 hover:bg-pink-50 hover:text-[#A50064] cursor-pointer"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
                {error}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="mt-4 w-full rounded-2xl bg-[#A50064] py-3 text-sm font-extrabold text-white shadow-sm hover:bg-[#8c0055] cursor-pointer"
          >
            Tiếp tục
          </button>
        </form>
      ) : (
        <div
          key="step-confirm"
          className="no-scrollbar mira-step-in min-h-0 flex-1 overflow-y-auto p-3.5"
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-center text-xs font-semibold text-slate-500">Số tiền chuyển</p>
            <p className="mt-1 text-center text-2xl font-extrabold text-[#A50064]">
              {formatVnd(amount)}
            </p>

            {/* Kết quả phân tích tự động MIRA V2.2 & Đối chiếu tên thật NAPAS/MoMo (CoP) */}
            {riskEval && (
              <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    Xác thực Thụ hưởng tự động (MIRA AI)
                  </span>
                  <span className="text-[10px] font-semibold text-slate-400">
                    {riskEval.latency_ms}ms
                  </span>
                </div>

                <div className="mt-2 rounded-lg border border-slate-200 bg-white p-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <span className="shrink-0 whitespace-nowrap text-slate-500">Chủ TK chính thức:</span>
                    <span className="flex min-w-0 flex-col items-end gap-0.5">
                      <span className="text-right font-extrabold text-slate-900">
                        {riskEval.official_holder_name}
                      </span>
                      {riskExplanation?.rowFlags.officialHolder && (
                        <RowTagChip tag={riskExplanation.rowFlags.officialHolder} />
                      )}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-slate-500">Phân loại pháp lý:</span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[10px] font-bold',
                        riskEval.account_holder_type === 'CORPORATE_MERCHANT'
                          ? 'bg-sky-50 text-sky-700'
                          : 'bg-slate-100 text-slate-700'
                      )}
                    >
                      {riskEval.account_holder_type === 'CORPORATE_MERCHANT'
                        ? 'Pháp nhân / Tổ chức'
                        : 'Tài khoản Cá nhân'}
                    </span>
                  </div>
                </div>

                {riskExplanation && (
                  <div className="mt-2">
                    <RiskSummaryCard
                      key={`${riskExplanation.light}-${riskExplanation.score}`}
                      explanation={riskExplanation}
                      onOpenDetail={() => setShowRiskDetail(true)}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-3 text-xs">
              <DetailRow label="Kênh chuyển" value={channel === 'bank' ? bankName : 'Ví MoMo'} />
              <DetailRow
                label="Tên bạn nhập"
                value={recipientName.trim()}
                bold
                tag={riskExplanation?.rowFlags.claimedLabel}
              />
              <DetailRow
                label={channel === 'bank' ? 'Số tài khoản' : 'Số điện thoại'}
                value={recipientAccount.trim()}
                tag={
                  channel === 'momo'
                    ? effectiveRiskEval?.reason_codes.includes('UNKNOWN_PHONE_NUMBER')
                      ? { label: 'Số lạ · Ngoài danh bạ', tone: 'warn' }
                      : phoneBoundary.status === 'IN_PHONE_CONTACTS'
                        ? { label: 'Trong danh bạ ĐT', tone: 'good' }
                        : phoneBoundary.status === 'IN_RECENT_OR_TRUSTED'
                          ? { label: 'Đã từng chuyển', tone: 'good' }
                          : null
                    : null
                }
              />
              <DetailRow label="Nguồn tiền" value="Ví MoMo" />
              <DetailRow label="Phí giao dịch" value="Miễn phí" highlight />
              <DetailRow
                label="Lời nhắn"
                value={note.trim() || 'Chuyển tiền qua MoMo'}
                tag={riskExplanation?.rowFlags.message}
              />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={isVerifyingFaceId}
              onClick={() => setStep('input')}
              className="rounded-2xl border border-slate-200 bg-white py-3 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer"
            >
              Chỉnh sửa
            </button>
            <button
              type="button"
              disabled={isVerifyingFaceId}
              onClick={handleConfirmTransfer}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-2xl py-3 text-xs font-extrabold text-white shadow-sm transition',
                isVerifyingFaceId
                  ? 'bg-slate-900 cursor-wait'
                  : 'bg-[#A50064] hover:bg-[#8c0055] cursor-pointer'
              )}
            >
              {isVerifyingFaceId ? (
                <>
                  <ScanFace className="size-4 animate-pulse text-sky-400" />
                  <span>Đang quét Face ID...</span>
                </>
              ) : (
                'Xác nhận chuyển'
              )}
            </button>
          </div>
        </div>
      )}

      {showRiskDetail && step === 'confirm' && !popup && riskExplanation && (
        <RiskDetailSheet explanation={riskExplanation} onClose={() => setShowRiskDetail(false)} />
      )}

      {showContactsPermissionDialog && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/55 px-6 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Xin quyền đọc Danh bạ điện thoại"
        >
          <div className="w-full max-w-[285px] overflow-hidden rounded-[20px] bg-white/95 text-center shadow-2xl backdrop-blur-xl">
            <div className="px-5 pb-4 pt-5">
              <div className="mx-auto mb-2.5 flex size-10 items-center justify-center rounded-2xl bg-sky-50 text-[#007AFF]">
                <BookUser className="size-5" />
              </div>
              <h3 className="text-[15px] font-extrabold leading-snug text-slate-950">
                &ldquo;MoMo&rdquo; muốn truy cập Danh bạ của bạn
              </h3>
              <p className="mt-1.5 text-[12px] leading-relaxed text-slate-600">
                MoMo đọc Danh bạ trên điện thoại để nhận diện người quen và cảnh báo khi bạn chuyển tiền tới số điện thoại lạ.
              </p>
            </div>
            <div className="grid grid-cols-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => handleResolveContactsPermission('denied')}
                className="cursor-pointer border-r border-slate-200 py-3 text-[14px] font-medium text-[#007AFF] transition hover:bg-slate-50"
              >
                Không cho phép
              </button>
              <button
                type="button"
                onClick={() => handleResolveContactsPermission('granted')}
                className="cursor-pointer py-3 text-[14px] font-bold text-[#007AFF] transition hover:bg-slate-50"
              >
                Cho phép
              </button>
            </div>
          </div>
        </div>
      )}

      {popup && riskExplanation && (
        <RiskPopup
          key={popup}
          variant={popup}
          explanation={riskExplanation}
          amount={amount}
          countdown={coolingOffCountdown}
          onCancelFlow={
            popup === 'final' && riskEval?.action_tier === 'BLOCKED_BLACKLIST'
              ? () => commitTransfer('Bị chặn', riskEval)
              : onClose
          }
          onChangeRecipient={() => {
            setPopup(null);
            setRecipientAccount('');
            setRecipientName('');
          }}
          onDismissEarly={() => {
            setPopup(null);
          }}
          onReport={handleCancelAndReportScam}
          onProceed={handleWarningProceedAnyway}
          onChallengeAnswer={handleChallengeAnswer}
        />
      )}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Flow 4: Bill & Mobile Top-up                                               */
/* -------------------------------------------------------------------------- */

function BillFlow({
  presetCategory,
  wallet,
  onClose,
  onCommit,
}: {
  presetCategory?: 'electricity' | 'water' | 'mobile';
  wallet: WalletState;
  onClose: () => void;
  onCommit: (
    tx: WalletTransaction,
    mutate: (prev: WalletState) => Partial<WalletState>
  ) => void;
}) {
  const [subTab, setSubTab] = useState<'utility' | 'mobile'>(
    presetCategory === 'mobile' ? 'mobile' : 'utility'
  );

  // Utility bill state
  const defaultBillId = useMemo(() => {
    const unpaid = wallet.pending_bills.filter((b) => !b.paid);
    if (presetCategory === 'water') {
      return unpaid.find((b) => b.category === 'water')?.id ?? unpaid[0]?.id ?? '';
    }
    return unpaid.find((b) => b.category === 'electricity')?.id ?? unpaid[0]?.id ?? '';
  }, [presetCategory, wallet.pending_bills]);

  const [selectedBillId, setSelectedBillId] = useState(defaultBillId);
  const [selectedVoucherId, setSelectedVoucherId] = useState<string | null>(null);

  // Mobile topup state
  const [mobilePhone, setMobilePhone] = useState(wallet.profile.phone);
  const [carrier, setCarrier] = useState(TELECOM_CARRIERS[0]);
  const [mobileValue, setMobileValue] = useState(100000);
  const [error, setError] = useState('');

  const selectedBill = wallet.pending_bills.find((b) => b.id === selectedBillId && !b.paid);
  const baseAmount = subTab === 'utility' ? (selectedBill?.amount ?? 0) : mobileValue;

  const activeVoucher = wallet.vouchers.find(
    (vc) =>
      vc.id === selectedVoucherId &&
      !vc.used &&
      (vc.applicable_for === 'all' || (subTab === 'utility' && vc.applicable_for === 'bill')) &&
      baseAmount >= vc.min_spend
  );

  const discount = activeVoucher?.discount_amount ?? 0;
  const finalAmount = Math.max(0, baseAmount - discount);

  const handlePayUtility = () => {
    if (!selectedBill) {
      setError('Vui lòng chọn hóa đơn chưa thanh toán.');
      return;
    }
    if (finalAmount > wallet.wallet_balance) {
      setError('Số dư Ví MoMo không đủ để thanh toán hóa đơn này.');
      return;
    }

    const tx: WalletTransaction = {
      id: createTxId('HD'),
      title: `Thanh toán ${selectedBill.category === 'electricity' ? 'tiền điện' : 'tiền nước'} ${selectedBill.period_label}`,
      counterparty: selectedBill.provider_name,
      counterparty_account: selectedBill.customer_code,
      direction: 'out',
      category: 'Hóa đơn',
      amount: finalAmount,
      fee: 0,
      discount_applied: discount > 0 ? discount : undefined,
      note: `${selectedBill.customer_name} · ${selectedBill.period_label}`,
      source_label: 'Ví MoMo',
      status: 'Thành công',
      created_at: new Date().toISOString(),
    };

    onCommit(tx, (prev) => ({
      wallet_balance: prev.wallet_balance - finalAmount,
      pending_bills: prev.pending_bills.map((bill) =>
        bill.id === selectedBill.id ? { ...bill, paid: true } : bill
      ),
      vouchers: activeVoucher
        ? prev.vouchers.map((vc) =>
            vc.id === activeVoucher.id ? { ...vc, used: true } : vc
          )
        : prev.vouchers,
    }));
  };

  const handlePayMobile = () => {
    const cleanPhone = mobilePhone.trim();
    if (cleanPhone.length < 9) {
      setError('Vui lòng nhập số điện thoại hợp lệ.');
      return;
    }
    if (finalAmount > wallet.wallet_balance) {
      setError('Số dư Ví MoMo không đủ để nạp tiền điện thoại.');
      return;
    }

    const tx: WalletTransaction = {
      id: createTxId('DT'),
      title: `Nạp tiền ĐT ${carrier} (${cleanPhone})`,
      counterparty: `Nhà mạng ${carrier}`,
      counterparty_account: cleanPhone,
      direction: 'out',
      category: 'Nạp ĐT',
      amount: finalAmount,
      fee: 0,
      discount_applied: discount > 0 ? discount : undefined,
      note: `Mệnh giá ${formatVnd(mobileValue)} cho thuê bao ${cleanPhone}`,
      source_label: 'Ví MoMo',
      status: 'Thành công',
      created_at: new Date().toISOString(),
    };

    onCommit(tx, (prev) => ({
      wallet_balance: prev.wallet_balance - finalAmount,
      vouchers: activeVoucher
        ? prev.vouchers.map((vc) =>
            vc.id === activeVoucher.id ? { ...vc, used: true } : vc
          )
        : prev.vouchers,
    }));
  };

  return (
    <>
      <FlowHeader
        title="Hóa đơn & Nạp điện thoại"
        subtitle={`Số dư Ví: ${formatVnd(wallet.wallet_balance)}`}
        onClose={onClose}
      />

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto p-3.5">
        <div className="flex flex-col gap-3">
          {/* Sub-tab switch */}
          <div className="grid grid-cols-2 rounded-2xl bg-slate-200/75 p-1">
            <button
              type="button"
              onClick={() => {
                setSubTab('utility');
                setSelectedVoucherId(null);
                setError('');
              }}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition cursor-pointer',
                subTab === 'utility' ? 'bg-white text-[#A50064] shadow-xs' : 'text-slate-600'
              )}
            >
              <Zap className="size-3.5" /> Điện / Nước
            </button>
            <button
              type="button"
              onClick={() => {
                setSubTab('mobile');
                setSelectedVoucherId(null);
                setError('');
              }}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition cursor-pointer',
                subTab === 'mobile' ? 'bg-white text-[#A50064] shadow-xs' : 'text-slate-600'
              )}
            >
              <Smartphone className="size-3.5" /> Nạp tiền ĐT
            </button>
          </div>

          {subTab === 'utility' ? (
            <div className="flex flex-col gap-2">
              {wallet.pending_bills.map((bill) => {
                const isSelected = !bill.paid && selectedBillId === bill.id;
                const isElec = bill.category === 'electricity';
                return (
                  <button
                    key={bill.id}
                    type="button"
                    disabled={bill.paid}
                    onClick={() => {
                      setSelectedBillId(bill.id);
                      setSelectedVoucherId(null);
                      setError('');
                    }}
                    className={cn(
                      'flex items-center justify-between rounded-2xl border bg-white p-3.5 text-left transition',
                      bill.paid
                        ? 'border-slate-200 opacity-55 cursor-not-allowed'
                        : isSelected
                          ? 'border-[#A50064] bg-pink-50/40 shadow-xs cursor-pointer'
                          : 'border-slate-200 hover:bg-slate-50 cursor-pointer'
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          'flex size-10 items-center justify-center rounded-xl',
                          isElec ? 'bg-amber-50 text-amber-600' : 'bg-cyan-50 text-cyan-700'
                        )}
                      >
                        {isElec ? <Zap className="size-5" /> : <Droplets className="size-5" />}
                      </span>
                      <div>
                        <p className="text-xs font-bold text-slate-900">{bill.provider_name}</p>
                        <p className="text-[11px] text-slate-500">
                          Mã KH: {bill.customer_code} · {bill.period_label}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="text-xs font-extrabold text-slate-900">
                        {formatVnd(bill.amount)}
                      </p>
                      {bill.paid ? (
                        <span className="text-[10px] font-bold text-emerald-600">
                          Đã thanh toán
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-amber-600">
                          Chờ thanh toán
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
                <label className="text-[11px] font-bold text-slate-600" htmlFor="topup-phone">
                  Số điện thoại nạp
                </label>
                <input
                  id="topup-phone"
                  type="text"
                  value={mobilePhone}
                  onChange={(e) => {
                    setMobilePhone(e.target.value);
                    setError('');
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 outline-none focus:border-[#A50064] focus:bg-white"
                />

                <p className="mt-3 text-[11px] font-bold text-slate-600">Chọn nhà mạng</p>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {TELECOM_CARRIERS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCarrier(c)}
                      className={cn(
                        'rounded-xl border py-2 text-xs font-bold transition cursor-pointer',
                        carrier === c
                          ? 'border-[#A50064] bg-pink-50 text-[#A50064]'
                          : 'border-slate-200 bg-white text-slate-700'
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
                <p className="text-[11px] font-bold text-slate-600">Chọn mệnh giá nạp</p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {MOBILE_TOPUP_VALUES.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        setMobileValue(val);
                        setSelectedVoucherId(null);
                        setError('');
                      }}
                      className={cn(
                        'rounded-xl border py-2.5 text-xs font-extrabold transition cursor-pointer',
                        mobileValue === val
                          ? 'border-[#A50064] bg-pink-50 text-[#A50064]'
                          : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                      )}
                    >
                      {val.toLocaleString('vi-VN')}đ
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {baseAmount > 0 && (
            <VoucherPicker
              vouchers={wallet.vouchers}
              scope="bill"
              spendAmount={baseAmount}
              selectedVoucherId={activeVoucher?.id ?? null}
              onSelectVoucher={setSelectedVoucherId}
            />
          )}

          {baseAmount > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <div className="flex flex-col gap-1.5 text-xs">
                <DetailRow label="Giá gốc" value={formatVnd(baseAmount)} />
                {discount > 0 && (
                  <DetailRow label="Ưu đãi áp dụng" value={`-${formatVnd(discount)}`} highlight />
                )}
                <div className="mt-1 flex items-center justify-between border-t border-slate-100 pt-2">
                  <span className="font-bold text-slate-700">Tổng thanh toán</span>
                  <span className="text-base font-extrabold text-[#A50064]">
                    {formatVnd(finalAmount)}
                  </span>
                </div>
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={subTab === 'utility' && !selectedBill}
          onClick={subTab === 'utility' ? handlePayUtility : handlePayMobile}
          className="mt-4 w-full rounded-2xl bg-[#A50064] py-3 text-sm font-extrabold text-white shadow-sm hover:bg-[#8c0055] disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
        >
          {subTab === 'utility'
            ? selectedBill
              ? `Thanh toán ${formatVnd(finalAmount)}`
              : 'Không còn hóa đơn chờ'
            : `Thanh toán ${formatVnd(finalAmount)}`}
        </button>
      </div>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Flow 5: QR Scan & Receive QR                                               */
/* -------------------------------------------------------------------------- */

function QrFlow({
  wallet,
  onClose,
  onCommit,
}: {
  wallet: WalletState;
  onClose: () => void;
  onCommit: (
    tx: WalletTransaction,
    mutate: (prev: WalletState) => Partial<WalletState>
  ) => void;
}) {
  const [tab, setTab] = useState<'scan' | 'my_qr'>('scan');
  const [selectedPresetId, setSelectedPresetId] = useState<string>(QR_MERCHANT_PRESETS[0].id);
  const [customMerchant, setCustomMerchant] = useState('Cửa hàng đối tác MoMo');
  const [customAmountRaw, setCustomAmountRaw] = useState('90000');
  const [selectedVoucherId, setSelectedVoucherId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const preset = QR_MERCHANT_PRESETS.find((p) => p.id === selectedPresetId);
  const baseAmount = preset ? preset.amount : parseDigitsAmount(customAmountRaw);
  const merchantName = preset ? preset.merchant : customMerchant.trim() || 'Cửa hàng đối tác';
  const merchantAccount = preset ? preset.account : 'MOMOQR·CUSTOM';
  const payNote = preset ? preset.note : `Thanh toán QR tại ${merchantName}`;

  const activeVoucher = wallet.vouchers.find(
    (vc) =>
      vc.id === selectedVoucherId &&
      !vc.used &&
      (vc.applicable_for === 'all' || vc.applicable_for === 'qr') &&
      baseAmount >= vc.min_spend
  );

  const discount = activeVoucher?.discount_amount ?? 0;
  const finalAmount = Math.max(0, baseAmount - discount);

  const handlePayQr = () => {
    if (baseAmount < 1000) {
      setError('Vui lòng nhập số tiền thanh toán QR từ 1.000đ trở lên.');
      return;
    }
    if (finalAmount > wallet.wallet_balance) {
      setError('Số dư Ví MoMo không đủ để thanh toán QR.');
      return;
    }

    const tx: WalletTransaction = {
      id: createTxId('QR'),
      title: `Thanh toán QR · ${merchantName}`,
      counterparty: merchantName,
      counterparty_account: merchantAccount,
      direction: 'out',
      category: 'Thanh toán QR',
      amount: finalAmount,
      fee: 0,
      discount_applied: discount > 0 ? discount : undefined,
      note: payNote,
      source_label: 'Ví MoMo',
      status: 'Thành công',
      created_at: new Date().toISOString(),
    };

    onCommit(tx, (prev) => ({
      wallet_balance: prev.wallet_balance - finalAmount,
      vouchers: activeVoucher
        ? prev.vouchers.map((vc) =>
            vc.id === activeVoucher.id ? { ...vc, used: true } : vc
          )
        : prev.vouchers,
    }));
  };

  const handleSimulateIncomingQr = () => {
    const incomingAmount = 200000;
    const tx: WalletTransaction = {
      id: createTxId('INQR'),
      title: 'Nhận tiền qua mã QR cá nhân',
      counterparty: 'Khách chuyển qua MoMo QR',
      counterparty_account: 'QR·MOMO·ME',
      direction: 'in',
      category: 'Nhận tiền',
      amount: incomingAmount,
      fee: 0,
      note: 'Chuyển khoản quét mã QR MoMo',
      source_label: 'Ví MoMo',
      status: 'Thành công',
      created_at: new Date().toISOString(),
    };

    onCommit(tx, (prev) => ({
      wallet_balance: prev.wallet_balance + incomingAmount,
    }));
  };

  return (
    <>
      <FlowHeader
        title="Quét mã & Nhận tiền QR"
        subtitle={`Số dư Ví: ${formatVnd(wallet.wallet_balance)}`}
        onClose={onClose}
      />

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto p-3.5">
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 rounded-2xl bg-slate-200/75 p-1">
            <button
              type="button"
              onClick={() => {
                setTab('scan');
                setError('');
              }}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition cursor-pointer',
                tab === 'scan' ? 'bg-white text-[#A50064] shadow-xs' : 'text-slate-600'
              )}
            >
              <ScanLine className="size-3.5" /> Quét thanh toán
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('my_qr');
                setError('');
              }}
              className={cn(
                'flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition cursor-pointer',
                tab === 'my_qr' ? 'bg-white text-[#A50064] shadow-xs' : 'text-slate-600'
              )}
            >
              <QrCode className="size-3.5" /> QR Nhận tiền
            </button>
          </div>

          {tab === 'scan' ? (
            <>
              {/* Simulated QR Scanner Viewport */}
              <div className="relative overflow-hidden rounded-2xl bg-slate-900 px-4 py-5 text-center text-white">
                <div className="mx-auto flex size-28 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-pink-400/80 bg-slate-800/70">
                  <QrCode className="size-10 text-pink-300" />
                  <span className="mt-1.5 text-[10px] font-semibold text-pink-100">
                    Đưa mã QR vào khung
                  </span>
                </div>
                <p className="mt-2.5 text-[11px] text-slate-300">
                  Chọn nhanh hóa đơn quầy mẫu bên dưới để mô phỏng quét mã thanh toán.
                </p>
              </div>

              {/* Preset merchant selector */}
              <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
                <p className="text-[11px] font-bold text-slate-600">Mã QR tại quầy giả lập</p>
                <div className="mt-2 flex flex-col gap-1.5">
                  {QR_MERCHANT_PRESETS.map((item) => {
                    const active = selectedPresetId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSelectedPresetId(item.id);
                          setSelectedVoucherId(null);
                          setError('');
                        }}
                        className={cn(
                          'flex items-center justify-between rounded-xl border px-3 py-2 text-left transition cursor-pointer',
                          active
                            ? 'border-[#A50064] bg-pink-50/70'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        )}
                      >
                        <div>
                          <p className="text-xs font-bold text-slate-900">{item.merchant}</p>
                          <p className="text-[10px] text-slate-500">{item.account}</p>
                        </div>
                        <span className="text-xs font-extrabold text-[#A50064]">
                          {formatVnd(item.amount)}
                        </span>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPresetId('custom');
                      setSelectedVoucherId(null);
                      setError('');
                    }}
                    className={cn(
                      'flex items-center justify-between rounded-xl border px-3 py-2 text-left transition cursor-pointer',
                      selectedPresetId === 'custom'
                        ? 'border-[#A50064] bg-pink-50/70'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    )}
                  >
                    <span className="text-xs font-bold text-slate-800">
                      Nhập cửa hàng & số tiền tùy chỉnh
                    </span>
                    <CreditCard className="size-4 text-slate-400" />
                  </button>
                </div>

                {selectedPresetId === 'custom' && (
                  <div className="mt-2.5 flex flex-col gap-2 border-t border-slate-100 pt-2.5">
                    <input
                      type="text"
                      placeholder="Tên cửa hàng"
                      value={customMerchant}
                      onChange={(e) => setCustomMerchant(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#A50064] focus:bg-white"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Số tiền thanh toán (VNĐ)"
                      value={customAmountRaw}
                      onChange={(e) => setCustomAmountRaw(e.target.value.replace(/\D/g, ''))}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-[#A50064] focus:bg-white"
                    />
                  </div>
                )}
              </div>

              {baseAmount > 0 && (
                <VoucherPicker
                  vouchers={wallet.vouchers}
                  scope="qr"
                  spendAmount={baseAmount}
                  selectedVoucherId={activeVoucher?.id ?? null}
                  onSelectVoucher={setSelectedVoucherId}
                />
              )}

              {error && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
                  {error}
                </p>
              )}

              <button
                type="button"
                onClick={handlePayQr}
                className="w-full rounded-2xl bg-[#A50064] py-3 text-sm font-extrabold text-white shadow-sm hover:bg-[#8c0055] cursor-pointer"
              >
                Thanh toán {formatVnd(finalAmount)}
                {discount > 0 ? ` (Đã giảm ${formatVnd(discount)})` : ''}
              </button>
            </>
          ) : (
            <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-pink-50 px-3 py-1 text-[11px] font-bold text-[#A50064]">
                <Wallet className="size-3.5" /> Mã QR MoMo cá nhân
              </span>

              <div className="mt-3 rounded-2xl border-2 border-pink-100 bg-white p-3 shadow-xs">
                <DeterministicQrSvg seed={wallet.profile.phone} />
              </div>

              <p className="mt-3 text-sm font-extrabold text-slate-900">
                {wallet.profile.full_name}
              </p>
              <p className="text-xs font-medium text-slate-500">{wallet.profile.phone}</p>

              <button
                type="button"
                onClick={handleSimulateIncomingQr}
                className="mt-4 inline-flex items-center gap-1.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
              >
                <Sparkles className="size-4" /> Giả lập vừa nhận 200.000đ qua QR
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function DeterministicQrSvg({ seed }: { seed: string }) {
  const size = 15;
  const cells: { x: number; y: number }[] = [];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const inTopLeft = x < 4 && y < 4;
      const inTopRight = x >= size - 4 && y < 4;
      const inBottomLeft = x < 4 && y >= size - 4;
      const inCenter = x >= 6 && x <= 8 && y >= 6 && y <= 8;

      if (inCenter) continue;

      if (inTopLeft || inTopRight || inBottomLeft) {
        const lx = inTopRight ? x - (size - 4) : x;
        const ly = inBottomLeft ? y - (size - 4) : y;
        const border = lx === 0 || lx === 3 || ly === 0 || ly === 3;
        const dot = lx >= 1 && lx <= 2 && ly >= 1 && ly <= 2;
        if (border || dot) cells.push({ x, y });
        continue;
      }

      const charCode = seed.charCodeAt((x * 7 + y * 13) % Math.max(1, seed.length)) || 48;
      if ((charCode + x * 3 + y * 5) % 2 === 0) {
        cells.push({ x, y });
      }
    }
  }

  return (
    <div className="relative flex size-40 items-center justify-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="size-full text-slate-900">
        {cells.map((cell) => (
          <rect
            key={`${cell.x}-${cell.y}`}
            x={cell.x}
            y={cell.y}
            width={0.9}
            height={0.9}
            rx={0.15}
            fill="currentColor"
          />
        ))}
      </svg>
      <span className="absolute flex size-7 items-center justify-center rounded-lg bg-[#A50064] text-[10px] font-black text-white shadow-xs">
        M
      </span>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Flow 6: Lucky Bag (Túi Thần Tài)                                           */
/* -------------------------------------------------------------------------- */

function LuckyBagFlow({
  wallet,
  onClose,
  onCommit,
}: {
  wallet: WalletState;
  onClose: () => void;
  onCommit: (
    tx: WalletTransaction,
    mutate: (prev: WalletState) => Partial<WalletState>
  ) => void;
}) {
  const [action, setAction] = useState<'deposit' | 'withdraw_bag'>('deposit');
  const [amountRaw, setAmountRaw] = useState('500000');
  const [error, setError] = useState('');

  const isDeposit = action === 'deposit';
  const amount = parseDigitsAmount(amountRaw);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (amount < 10000) {
      setError('Số tiền giao dịch Túi Thần Tài tối thiểu 10.000đ.');
      return;
    }
    if (isDeposit && amount > wallet.wallet_balance) {
      setError('Số dư Ví MoMo không đủ để gửi vào Túi Thần Tài.');
      return;
    }
    if (!isDeposit && amount > wallet.lucky_bag_balance) {
      setError('Số dư Túi Thần Tài không đủ để rút.');
      return;
    }

    const tx: WalletTransaction = {
      id: createTxId('TTT'),
      title: isDeposit ? 'Gửi tiền vào Túi Thần Tài' : 'Rút tiền từ Túi Thần Tài',
      counterparty: 'Túi Thần Tài',
      counterparty_account: '4.5%/năm (Mô phỏng)',
      direction: isDeposit ? 'out' : 'in',
      category: 'Túi Thần Tài',
      amount,
      fee: 0,
      note: isDeposit ? 'Chuyển từ Ví MoMo vào Túi Thần Tài' : 'Rút từ Túi Thần Tài về Ví MoMo',
      source_label: isDeposit ? 'Ví MoMo' : 'Túi Thần Tài',
      status: 'Thành công',
      created_at: new Date().toISOString(),
    };

    onCommit(tx, (prev) => ({
      wallet_balance: isDeposit
        ? prev.wallet_balance - amount
        : prev.wallet_balance + amount,
      lucky_bag_balance: isDeposit
        ? prev.lucky_bag_balance + amount
        : prev.lucky_bag_balance - amount,
    }));
  };

  return (
    <>
      <FlowHeader
        title="Túi Thần Tài"
        subtitle="Tích lũy linh hoạt · Lãi suất giả lập 4.5%/năm"
        onClose={onClose}
      />

      <form onSubmit={handleSubmit} className="no-scrollbar min-h-0 flex-1 overflow-y-auto p-3.5">
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-gradient-to-br from-[#A50064] to-[#D82D8B] p-3.5 text-white">
              <div className="flex items-center gap-1.5 text-[11px] text-pink-100">
                <PiggyBank className="size-3.5" /> Túi Thần Tài
              </div>
              <p className="mt-1 text-base font-extrabold">
                {formatVnd(wallet.lucky_bag_balance)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <Wallet className="size-3.5 text-[#A50064]" /> Ví MoMo
              </div>
              <p className="mt-1 text-base font-extrabold text-slate-900">
                {formatVnd(wallet.wallet_balance)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 rounded-2xl bg-slate-200/75 p-1">
            <button
              type="button"
              onClick={() => {
                setAction('deposit');
                setError('');
              }}
              className={cn(
                'rounded-xl py-2 text-xs font-bold transition cursor-pointer',
                isDeposit ? 'bg-white text-[#A50064] shadow-xs' : 'text-slate-600'
              )}
            >
              Nạp vào Túi
            </button>
            <button
              type="button"
              onClick={() => {
                setAction('withdraw_bag');
                setError('');
              }}
              className={cn(
                'rounded-xl py-2 text-xs font-bold transition cursor-pointer',
                !isDeposit ? 'bg-white text-[#A50064] shadow-xs' : 'text-slate-600'
              )}
            >
              Rút về Ví
            </button>
          </div>

          <QuickAmountPicker
            amountRaw={amountRaw}
            onChangeRaw={(val) => {
              setAmountRaw(val);
              setError('');
            }}
            presets={[100000, 200000, 500000, 1000000, 2000000, 5000000]}
            maxAmount={isDeposit ? wallet.wallet_balance : wallet.lucky_bag_balance}
            maxLabel={isDeposit ? 'Nạp tối đa' : 'Rút hết Túi'}
          />

          {error && (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600">
              {error}
            </p>
          )}
        </div>

        <button
          type="submit"
          className="mt-4 w-full rounded-2xl bg-[#A50064] py-3 text-sm font-extrabold text-white shadow-sm hover:bg-[#8c0055] cursor-pointer"
        >
          {isDeposit ? 'Gửi vào Túi Thần Tài' : 'Rút về Ví MoMo'}
        </button>
      </form>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Flow 7: Transaction Receipt Detail                                         */
/* -------------------------------------------------------------------------- */

function ReceiptView({
  tx,
  onClose,
}: {
  tx?: WalletTransaction;
  onClose: () => void;
}) {
  if (!tx) {
    return (
      <>
        <FlowHeader title="Chi tiết giao dịch" onClose={onClose} />
        <div className="p-6 text-center text-xs text-slate-500">
          Không tìm thấy thông tin biên lai giao dịch.
        </div>
      </>
    );
  }

  const isIncoming = tx.direction === 'in';
  const isBlocked = tx.status === 'Bị chặn';

  return (
    <>
      <FlowHeader title="Kết quả & Biên lai" subtitle={tx.id} onClose={onClose} />

      <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto p-3.5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-col items-center text-center">
            <span
              className={cn(
                'flex size-12 items-center justify-center rounded-full',
                isBlocked
                  ? 'bg-rose-50 text-rose-600'
                  : isIncoming
                    ? 'bg-emerald-50 text-emerald-600'
                    : 'bg-pink-50 text-[#A50064]'
              )}
            >
              {isBlocked ? (
                <ShieldBan className="size-6" />
              ) : isIncoming ? (
                <ArrowDownLeft className="size-6" />
              ) : (
                <ArrowUpRight className="size-6" />
              )}
            </span>

            <span
              className={cn(
                'mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                isBlocked ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'
              )}
            >
              {isBlocked ? (
                <ShieldBan className="size-3.5" />
              ) : (
                <BadgeCheck className="size-3.5" />
              )}{' '}
              {tx.status}
              {typeof tx.risk_score === 'number' && ` · MIRA ${tx.risk_score}/100`}
            </span>

            <p className="mt-2 text-2xl font-extrabold text-slate-900">
              {isIncoming ? '+' : '-'}
              {formatVnd(tx.amount)}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-slate-600">{tx.title}</p>
          </div>

          {isBlocked && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] font-semibold text-rose-800">
              Tài khoản nhận này nằm trong danh sách đen cảnh báo lừa đảo liên ngân hàng (SIMO / An
              ninh MoMo). Giao dịch đã bị chặn tự động và số dư ví của bạn được giữ nguyên 100%.
            </div>
          )}

          <div className="mt-4 flex flex-col gap-2.5 border-t border-dashed border-slate-200 pt-3.5 text-xs">
            <DetailRow label="Mã giao dịch" value={tx.id} bold />
            <DetailRow label="Thời gian" value={formatDateTimeVn(tx.created_at)} />
            <DetailRow label="Loại giao dịch" value={tx.category} />
            <DetailRow label="Đối tác / Dịch vụ" value={tx.counterparty} bold />
            {tx.official_holder_name && (
              <DetailRow label="Chủ TK chính thức" value={tx.official_holder_name} bold />
            )}
            <DetailRow label="Tài khoản / Mã" value={tx.counterparty_account} />
            <DetailRow label="Nguồn tiền" value={tx.source_label} />
            {typeof tx.discount_applied === 'number' && tx.discount_applied > 0 && (
              <DetailRow
                label="Ưu đãi đã trừ"
                value={`-${formatVnd(tx.discount_applied)}`}
                highlight
              />
            )}
            <DetailRow
              label="Phí giao dịch"
              value={tx.fee === 0 ? 'Miễn phí' : formatVnd(tx.fee)}
              highlight={tx.fee === 0}
            />
            <DetailRow label="Nội dung" value={tx.note} />
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-2xl bg-[#A50064] py-3 text-sm font-extrabold text-white shadow-sm hover:bg-[#8c0055] cursor-pointer"
        >
          <Receipt className="size-4" /> Hoàn tất
        </button>
      </div>
    </>
  );
}

function RowTagChip({ tag }: { tag: RowTag }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9.5px] font-extrabold ring-1',
        tag.tone === 'bad'
          ? 'bg-rose-50 text-rose-700 ring-rose-200'
          : tag.tone === 'good'
            ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
            : 'bg-amber-50 text-amber-800 ring-amber-200'
      )}
    >
      {tag.tone === 'good' ? (
        <CheckCircle2 className="size-2.5" />
      ) : (
        <AlertTriangle className="size-2.5" />
      )}{' '}
      {tag.label}
    </span>
  );
}

function DetailRow({
  label,
  value,
  bold,
  highlight,
  tag,
}: {
  label: string;
  value: string;
  bold?: boolean;
  highlight?: boolean;
  /** Nhãn cảnh báo của MIRA: tô màu giá trị và gắn nhãn giải thích ngay trên dòng. */
  tag?: RowTag | null;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="shrink-0 text-slate-500">{label}</span>
      <span className="flex min-w-0 flex-col items-end gap-0.5">
        <span
          className={cn(
            'text-right break-words',
            bold ? 'font-bold text-slate-900' : 'font-medium text-slate-800',
            highlight && 'font-bold text-emerald-600',
            tag &&
              (tag.tone === 'bad'
                ? 'text-rose-700'
                : tag.tone === 'good'
                  ? 'text-emerald-700'
                  : 'text-amber-800')
          )}
        >
          {value}
        </span>
        {tag && <RowTagChip tag={tag} />}
      </span>
    </div>
  );
}
