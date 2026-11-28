'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  ClipboardPaste,
  CreditCard,
  Droplets,
  Landmark,
  Lock,
  Moon,
  PhoneCall,
  PhoneOff,
  PiggyBank,
  QrCode,
  Receipt,
  ScanLine,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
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
import { DeviceContext, RiskEvaluationResult } from '@/types/mira';
import { canConfirmWakeupPrompt, evaluateWalletTransfer } from '@/lib/risk-engine';
import { cn, formatVnd } from '@/lib/utils';

interface WalletFlowModalProps {
  activeFlow: ActiveFlowModal;
  wallet: WalletState;
  onClose: () => void;
  onUpdateWallet: (updater: (prev: WalletState) => WalletState) => void;
  onSwitchFlow: (flow: ActiveFlowModal) => void;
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
      return `transfer-${flow.mode ?? 'momo'}-${flow.prefillRecipient?.id ?? 'none'}`;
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
  wallet,
  onClose,
  onUpdateWallet,
  onSwitchFlow,
}: WalletFlowModalProps) {
  if (!activeFlow) return null;

  return (
    <div
      className="absolute inset-0 z-40 flex flex-col justify-end bg-slate-950/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <button
        type="button"
        aria-label="Đóng cửa sổ"
        onClick={onClose}
        className="min-h-8 flex-1 cursor-default"
      />
      <div className="flex max-h-[90%] flex-col overflow-hidden rounded-t-[28px] bg-[#F5F6FA] shadow-2xl">
        <WalletFlowContent
          key={getFlowKey(activeFlow)}
          activeFlow={activeFlow}
          wallet={wallet}
          onClose={onClose}
          onUpdateWallet={onUpdateWallet}
          onSwitchFlow={onSwitchFlow}
        />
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
}

function WalletFlowContent({
  activeFlow,
  wallet,
  onClose,
  onUpdateWallet,
  onSwitchFlow,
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
          prefillRecipient={activeFlow.prefillRecipient}
          wallet={wallet}
          onClose={onClose}
          onCommit={commitTransaction}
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
    <div className="flex items-center justify-between border-b border-slate-100 bg-white px-4 py-3.5">
      <div>
        <h3 className="text-sm font-extrabold text-slate-900">{title}</h3>
        {subtitle && <p className="text-[11px] text-slate-500">{subtitle}</p>}
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Đóng"
        className="flex size-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
      >
        <X className="size-4" />
      </button>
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

      <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto p-3.5">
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
  prefillRecipient,
  wallet,
  onClose,
  onCommit,
}: {
  initialMode: 'momo' | 'bank';
  prefillRecipient?: RecentContact;
  wallet: WalletState;
  onClose: () => void;
  onCommit: (
    tx: WalletTransaction,
    mutate: (prev: WalletState) => Partial<WalletState>
  ) => void;
}) {
  const [channel, setChannel] = useState<'momo' | 'bank'>(initialMode);
  const [step, setStep] = useState<'input' | 'confirm' | 'wakeup'>('input');
  const [recipientAccount, setRecipientAccount] = useState(
    prefillRecipient?.phone_or_account ?? ''
  );
  const [recipientName, setRecipientName] = useState(prefillRecipient?.name ?? '');
  const [bankName, setBankName] = useState(prefillRecipient?.bank_name ?? 'Vietcombank');
  const [amountRaw, setAmountRaw] = useState('100000');
  const [note, setNote] = useState('Chuyển tiền qua MoMo');
  const [error, setError] = useState('');
  const [isInCall, setIsInCall] = useState(false);
  const [recentCallEnded5m, setRecentCallEnded5m] = useState(false);
  const [isOffHours, setIsOffHours] = useState(false);
  const [fastPasteDetected, setFastPasteDetected] = useState(false);
  const [recentPhishingAlert30m, setRecentPhishingAlert30m] = useState(false);
  const [riskEval, setRiskEval] = useState<RiskEvaluationResult | null>(null);
  const [wakeupCountdown, setWakeupCountdown] = useState(30);

  const amount = parseDigitsAmount(amountRaw);

  useEffect(() => {
    if (step !== 'wakeup') return;
    const timer = window.setInterval(() => {
      setWakeupCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step]);

  const buildDeviceContext = (overrides?: Partial<DeviceContext>): DeviceContext => ({
    is_in_call: overrides?.is_in_call ?? isInCall,
    recent_call_ended_within_5m: overrides?.recent_call_ended_within_5m ?? recentCallEnded5m,
    is_off_hours: overrides?.is_off_hours ?? isOffHours,
    fast_paste_detected: overrides?.fast_paste_detected ?? fastPasteDetected,
    recent_phishing_alert_30m: overrides?.recent_phishing_alert_30m ?? recentPhishingAlert30m,
  });

  const computeTransferRisk = (overrides?: Partial<DeviceContext>): RiskEvaluationResult =>
    evaluateWalletTransfer(wallet, {
      recipient_account: recipientAccount.trim(),
      recipient_name: recipientName.trim(),
      amount,
      message: note.trim() || 'Chuyển tiền qua MoMo',
      device_context: buildDeviceContext(overrides),
    });

  const handlePickContact = (contact: RecentContact) => {
    setChannel(contact.channel === 'Ngân hàng' ? 'bank' : 'momo');
    setRecipientAccount(contact.phone_or_account);
    setRecipientName(contact.name);
    if (contact.bank_name) {
      setBankName(contact.bank_name);
    }
    setError('');
  };

  const handleFillTestScenario = (preset: 'blacklist' | 'mule') => {
    setChannel('bank');
    if (preset === 'blacklist') {
      setBankName('ACB');
      setRecipientAccount('6666888899');
      setRecipientName('HOANG VAN LUAT');
      setAmountRaw('500000');
      setNote('Chuyen tien xac minh tai khoan');
    } else {
      setBankName('MB Bank');
      setRecipientAccount('9988776655');
      setRecipientName('NGUYEN VAN HUNG');
      setAmountRaw('3000000');
      setNote('Chuyen khoan phuc vu dieu tra');
      setIsInCall(true);
      setRecentCallEnded5m(false);
    }
    setError('');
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
    setRiskEval(computeTransferRisk());
    setStep('confirm');
  };

  const commitTransfer = (
    status: WalletTransaction['status'],
    evaluation: RiskEvaluationResult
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
      direction: 'out',
      category: 'Chuyển tiền',
      amount,
      fee: 0,
      note: cleanNote,
      source_label: 'Ví MoMo',
      status,
      created_at: new Date().toISOString(),
      risk_score: evaluation.pillar_scores.total,
      action_tier: evaluation.action_tier,
      risk_flags: evaluation.risk_flags,
    };

    onCommit(tx, (prev) => {
      if (status === 'Bị chặn') {
        return {};
      }
      if (status === 'Tạm giữ 15 phút') {
        return {
          wallet_balance: prev.wallet_balance - amount,
          held_balance: (prev.held_balance ?? 0) + amount,
        };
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

  const handleConfirmTransfer = () => {
    const latestEval = computeTransferRisk();
    setRiskEval(latestEval);

    if (latestEval.action_tier === 'BLOCKED_BLACKLIST') {
      commitTransfer('Bị chặn', latestEval);
      return;
    }

    if (
      latestEval.action_tier === 'WAKE_UP_PROMPT' ||
      latestEval.action_tier === 'CRITICAL_ESCROW_HOLD'
    ) {
      setWakeupCountdown(30);
      setStep('wakeup');
      return;
    }

    commitTransfer('Thành công', latestEval);
  };

  const handleWakeupConfirmGenuine = () => {
    if (!canConfirmWakeupPrompt(wakeupCountdown)) {
      return;
    }
    const evaluation = riskEval ?? computeTransferRisk();
    if (evaluation.action_tier === 'CRITICAL_ESCROW_HOLD') {
      commitTransfer('Tạm giữ 15 phút', evaluation);
      return;
    }
    commitTransfer('Thành công', evaluation);
  };

  const handleWakeupEscrowHold = () => {
    const evaluation = riskEval ?? computeTransferRisk();
    commitTransfer('Tạm giữ 15 phút', evaluation);
  };

  const headerTitle =
    step === 'input'
      ? 'Chuyển tiền'
      : step === 'confirm'
        ? 'Xác nhận chuyển tiền'
        : 'Khiên Cảnh Tỉnh MIRA 30s';

  return (
    <>
      <FlowHeader
        title={headerTitle}
        subtitle={`Khả dụng: ${formatVnd(wallet.wallet_balance)}`}
        onClose={onClose}
      />

      {step === 'input' ? (
        <form onSubmit={handleNextStep} className="min-h-0 flex-1 overflow-y-auto p-3.5">
          <div className="flex flex-col gap-3">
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

            {/* Recent contacts quick pick */}
            <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold text-slate-600">Chọn chuyển nhanh</p>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleFillTestScenario('blacklist')}
                    className="rounded-full bg-rose-50 px-2 py-0.5 text-[9px] font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                  >
                    Test Blacklist
                  </button>
                  <button
                    type="button"
                    onClick={() => handleFillTestScenario('mule')}
                    className="rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold text-amber-700 hover:bg-amber-100 cursor-pointer"
                  >
                    Test Mule
                  </button>
                </div>
              </div>
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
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
                    onPaste={() => setFastPasteDetected(true)}
                    onChange={(e) => {
                      setRecipientAccount(e.target.value);
                      setError('');
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-[#A50064] focus:bg-white"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-bold text-slate-600" htmlFor="rec-name">
                    Tên người nhận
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
                maxLength={80}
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
      ) : step === 'confirm' ? (
        <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-center text-xs font-semibold text-slate-500">Số tiền chuyển</p>
            <p className="mt-1 text-center text-2xl font-extrabold text-[#A50064]">
              {formatVnd(amount)}
            </p>

            {/* Bối cảnh bảo vệ MIRA giả lập */}
            <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Kiểm tra bối cảnh MIRA (Trước khi chuyển)
              </p>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const nextCall = !isInCall;
                    const nextRecent = nextCall ? false : recentCallEnded5m;
                    setIsInCall(nextCall);
                    if (nextCall) setRecentCallEnded5m(false);
                    setRiskEval(
                      computeTransferRisk({
                        is_in_call: nextCall,
                        recent_call_ended_within_5m: nextRecent,
                      })
                    );
                  }}
                  className={cn(
                    'flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition cursor-pointer',
                    isInCall
                      ? 'border-rose-300 bg-rose-50 text-rose-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  )}
                >
                  <PhoneCall className="size-3" /> Đang gọi điện
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextRecent = !recentCallEnded5m;
                    const nextCall = nextRecent ? false : isInCall;
                    setRecentCallEnded5m(nextRecent);
                    if (nextRecent) setIsInCall(false);
                    setRiskEval(
                      computeTransferRisk({
                        is_in_call: nextCall,
                        recent_call_ended_within_5m: nextRecent,
                      })
                    );
                  }}
                  className={cn(
                    'flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition cursor-pointer',
                    recentCallEnded5m
                      ? 'border-rose-300 bg-rose-50 text-rose-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  )}
                >
                  <PhoneOff className="size-3" /> Vừa cúp ≤5p
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !isOffHours;
                    setIsOffHours(next);
                    setRiskEval(computeTransferRisk({ is_off_hours: next }));
                  }}
                  className={cn(
                    'flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition cursor-pointer',
                    isOffHours
                      ? 'border-amber-300 bg-amber-50 text-amber-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  )}
                >
                  <Moon className="size-3" /> Đêm khuya 02:15
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !fastPasteDetected;
                    setFastPasteDetected(next);
                    setRiskEval(computeTransferRisk({ fast_paste_detected: next }));
                  }}
                  className={cn(
                    'flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition cursor-pointer',
                    fastPasteDetected
                      ? 'border-amber-300 bg-amber-50 text-amber-700'
                      : 'border-slate-200 bg-white text-slate-600'
                  )}
                >
                  <ClipboardPaste className="size-3" /> Dán vội STK
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !recentPhishingAlert30m;
                  setRecentPhishingAlert30m(next);
                  setRiskEval(computeTransferRisk({ recent_phishing_alert_30m: next }));
                }}
                className={cn(
                  'mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition cursor-pointer',
                  recentPhishingAlert30m
                    ? 'border-amber-300 bg-amber-50 text-amber-700'
                    : 'border-slate-200 bg-white text-slate-600'
                )}
              >
                <AlertTriangle className="size-3" /> Vừa gặp cảnh báo phishing trong 30p
              </button>

              {riskEval && (
                <div
                  className={cn(
                    'mt-2 flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[10px] font-bold',
                    riskEval.action_tier === 'BLOCKED_BLACKLIST' ||
                      riskEval.action_tier === 'CRITICAL_ESCROW_HOLD'
                      ? 'bg-rose-100 text-rose-800'
                      : riskEval.action_tier === 'WAKE_UP_PROMPT'
                        ? 'bg-amber-100 text-amber-800'
                        : riskEval.action_tier === 'NOTICE'
                          ? 'bg-sky-100 text-sky-800'
                          : 'bg-emerald-100 text-emerald-800'
                  )}
                >
                  <span className="flex items-center gap-1">
                    {riskEval.action_tier === 'SAFE' || riskEval.action_tier === 'NOTICE' ? (
                      <ShieldCheck className="size-3.5" />
                    ) : riskEval.action_tier === 'BLOCKED_BLACKLIST' ? (
                      <ShieldBan className="size-3.5" />
                    ) : (
                      <ShieldAlert className="size-3.5" />
                    )}
                    MIRA 3 Trụ cột: {riskEval.pillar_scores.total}/100 ({riskEval.action_tier})
                  </span>
                  <span>{riskEval.latency_ms}ms</span>
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-3 text-xs">
              <DetailRow label="Kênh chuyển" value={channel === 'bank' ? bankName : 'Ví MoMo'} />
              <DetailRow label="Người nhận" value={recipientName.trim()} bold />
              <DetailRow
                label={channel === 'bank' ? 'Số tài khoản' : 'Số điện thoại'}
                value={recipientAccount.trim()}
              />
              <DetailRow label="Nguồn tiền" value="Ví MoMo" />
              <DetailRow label="Phí giao dịch" value="Miễn phí" highlight />
              <DetailRow label="Lời nhắn" value={note.trim() || 'Chuyển tiền qua MoMo'} />
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setStep('input')}
              className="rounded-2xl border border-slate-200 bg-white py-3 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Chỉnh sửa
            </button>
            <button
              type="button"
              onClick={handleConfirmTransfer}
              className="rounded-2xl bg-[#A50064] py-3 text-xs font-extrabold text-white shadow-sm hover:bg-[#8c0055] cursor-pointer"
            >
              Xác nhận chuyển
            </button>
          </div>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
          <div className="rounded-2xl border-2 border-rose-300 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-extrabold text-rose-700">
                <ShieldAlert className="size-3.5" /> Dừng lại {wakeupCountdown}s để kiểm tra!
              </span>
              <span className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white">
                {riskEval?.pillar_scores.total ?? 65}/100
              </span>
            </div>

            <p className="mt-3 text-sm font-extrabold text-slate-900">
              {riskEval?.action_tier === 'CRITICAL_ESCROW_HOLD'
                ? 'Phát hiện rủi ro RẤT CAO (Nghi vấn Mule / Hội tụ nhiều trụ cột)'
                : 'Giao dịch bất thường — MIRA cần xác nhận trước khi chuyển'}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Bạn đang chuẩn bị chuyển{' '}
              <span className="font-extrabold text-rose-700">{formatVnd(amount)}</span> đến{' '}
              <span className="font-bold text-slate-900">{recipientName.trim()}</span> (
              {recipientAccount.trim()}).
            </p>

            {riskEval && (
              <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-50 p-2.5 text-center text-[10px]">
                <div className="rounded-lg bg-white p-1.5 ring-1 ring-slate-200">
                  <span className="block text-slate-500">Người gửi</span>
                  <span className="font-extrabold text-slate-900">
                    {riskEval.pillar_scores.sender}/45
                  </span>
                </div>
                <div className="rounded-lg bg-white p-1.5 ring-1 ring-slate-200">
                  <span className="block text-slate-500">Bối cảnh</span>
                  <span className="font-extrabold text-slate-900">
                    {riskEval.pillar_scores.context}/35
                  </span>
                </div>
                <div className="rounded-lg bg-white p-1.5 ring-1 ring-slate-200">
                  <span className="block text-slate-500">Người nhận</span>
                  <span className="font-extrabold text-slate-900">
                    {riskEval.pillar_scores.receiver}/45
                  </span>
                </div>
              </div>
            )}

            <div className="mt-3 flex flex-col gap-1.5 rounded-xl bg-amber-50 p-3 text-[11px] text-amber-950">
              <p className="font-bold">Hãy trả lời nhanh 2 câu hỏi tự bảo vệ:</p>
              <p>• Người kia có đang thúc giục qua điện thoại, tự xưng Công an/Ngân hàng?</p>
              <p>• Họ có yêu cầu bạn giữ bí mật hoặc chuyển vào STK lạ để &quot;xác minh&quot;?</p>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-2xl bg-emerald-600 py-3 text-xs font-extrabold text-white shadow-xs hover:bg-emerald-700 cursor-pointer"
              >
                🛡️ Dừng lại &amp; Hủy giao dịch ngay
              </button>
              <button
                type="button"
                onClick={handleWakeupEscrowHold}
                className="w-full rounded-2xl border border-amber-300 bg-amber-50 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 cursor-pointer"
              >
                🚨 Có dấu hiệu bị ép / Yêu cầu giữ tiền kiểm tra 15p
              </button>
              <button
                type="button"
                disabled={!canConfirmWakeupPrompt(wakeupCountdown)}
                onClick={handleWakeupConfirmGenuine}
                className={cn(
                  'flex w-full items-center justify-center gap-1.5 rounded-2xl border py-2.5 text-xs font-bold transition',
                  !canConfirmWakeupPrompt(wakeupCountdown)
                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                    : 'cursor-pointer border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                )}
              >
                {!canConfirmWakeupPrompt(wakeupCountdown) ? (
                  <>
                    <Lock className="size-3.5" /> Chờ hết {wakeupCountdown}s suy xét mới được tiếp
                    tục
                  </>
                ) : riskEval?.action_tier === 'CRITICAL_ESCROW_HOLD' ? (
                  'Tôi vẫn muốn tiếp tục (MIRA sẽ tạm giữ 15p để bảo vệ)'
                ) : (
                  '✅ Không bị ai ép buộc — Đây là giao dịch thật'
                )}
              </button>
            </div>
          </div>
        </div>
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

      <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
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

      <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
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

      <form onSubmit={handleSubmit} className="min-h-0 flex-1 overflow-y-auto p-3.5">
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
  const isHeld = tx.status === 'Tạm giữ 15 phút';
  const isBlocked = tx.status === 'Bị chặn';

  return (
    <>
      <FlowHeader title="Kết quả & Biên lai" subtitle={tx.id} onClose={onClose} />

      <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex flex-col items-center text-center">
            <span
              className={cn(
                'flex size-12 items-center justify-center rounded-full',
                isBlocked
                  ? 'bg-rose-50 text-rose-600'
                  : isHeld
                    ? 'bg-amber-50 text-amber-600'
                    : isIncoming
                      ? 'bg-emerald-50 text-emerald-600'
                      : 'bg-pink-50 text-[#A50064]'
              )}
            >
              {isBlocked ? (
                <ShieldBan className="size-6" />
              ) : isHeld ? (
                <ShieldAlert className="size-6" />
              ) : isIncoming ? (
                <ArrowDownLeft className="size-6" />
              ) : (
                <ArrowUpRight className="size-6" />
              )}
            </span>

            <span
              className={cn(
                'mt-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold',
                isBlocked
                  ? 'bg-rose-50 text-rose-700'
                  : isHeld
                    ? 'bg-amber-50 text-amber-800'
                    : 'bg-emerald-50 text-emerald-700'
              )}
            >
              {isBlocked ? (
                <ShieldBan className="size-3.5" />
              ) : isHeld ? (
                <ShieldAlert className="size-3.5" />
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
              Tài khoản nhận này đã bị Trung tâm An ninh MoMo khóa do liên quan đến hoạt động lừa
              đảo. Số dư ví của bạn được giữ nguyên 100%.
            </div>
          )}

          {isHeld && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] font-semibold text-amber-900">
              Giao dịch đang được tạm giữ bảo vệ 15 phút để tránh thất thoát tài sản. Khoản tiền
              tạm phong tỏa chưa rời khỏi hệ thống MoMo.
            </div>
          )}

          <div className="mt-4 flex flex-col gap-2.5 border-t border-dashed border-slate-200 pt-3.5 text-xs">
            <DetailRow label="Mã giao dịch" value={tx.id} bold />
            <DetailRow label="Thời gian" value={formatDateTimeVn(tx.created_at)} />
            <DetailRow label="Loại giao dịch" value={tx.category} />
            <DetailRow label="Đối tác / Dịch vụ" value={tx.counterparty} bold />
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

function DetailRow({
  label,
  value,
  bold,
  highlight,
}: {
  label: string;
  value: string;
  bold?: boolean;
  highlight?: boolean;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <span className="shrink-0 text-slate-500">{label}</span>
      <span
        className={cn(
          'text-right break-words',
          bold ? 'font-bold text-slate-900' : 'font-medium text-slate-800',
          highlight && 'font-bold text-emerald-600'
        )}
      >
        {value}
      </span>
    </div>
  );
}
