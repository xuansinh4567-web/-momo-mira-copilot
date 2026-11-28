'use client';

import React from 'react';
import {
  BadgeCheck,
  ChevronRight,
  CreditCard,
  Gift,
  Landmark,
  PiggyBank,
  QrCode,
  ReceiptText,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  UserCheck,
} from 'lucide-react';
import { ActiveFlowModal, AppLang, WalletState, WalletTab } from '@/types/wallet';
import { cn, formatVnd } from '@/lib/utils';

interface ProfileTabProps {
  lang?: AppLang;
  onChangeLang?: (lang: AppLang) => void;
  wallet: WalletState;
  onSetDefaultBank: (bankId: string) => void;
  onOpenFlow: (flow: ActiveFlowModal) => void;
  onSwitchTab?: (tab: WalletTab) => void;
  onResetWallet: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfileTab({
  lang = 'vi',
  onChangeLang,
  wallet,
  onSetDefaultBank,
  onOpenFlow,
  onSwitchTab,
  onResetWallet,
}: ProfileTabProps) {
  const isEn = lang === 'en';
  return (
    <div className="flex flex-col pb-6">
      {/* Nền blush pink gradient phía trên giống màn hình Tôi của MoMo */}
      <div className="bg-gradient-to-b from-[#FCEBF5] via-[#FAF3F8] to-[#F5F6FA] px-3.5 pb-3 pt-2">
        {/* Thẻ hồ sơ cá nhân + QR nhận tiền */}
        <div className="flex items-center justify-between rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-black/5">
          <div className="flex items-center gap-3">
            <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#A50064] to-[#D82D8B] text-base font-extrabold text-white shadow-xs">
              {getInitials(wallet.profile.full_name)}
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <p className="text-[14px] font-extrabold text-slate-900">
                  {wallet.profile.full_name}
                </p>
                <BadgeCheck className="size-4 text-emerald-500" />
              </div>
              <button
                type="button"
                onClick={() => onOpenFlow({ type: 'qr' })}
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-pink-50 hover:text-[#A50064] cursor-pointer"
              >
                <span>{isEn ? 'Receive QR' : 'QR nhận tiền'}</span>
                <QrCode className="size-3.5" />
              </button>
            </div>
          </div>
          <ChevronRight className="size-4 text-slate-400" />
        </div>

        {/* 4 lối tắt tài khoản */}
        <div className="mt-3 grid grid-cols-4 gap-2 rounded-2xl bg-white p-3 shadow-xs ring-1 ring-black/5">
          <button
            type="button"
            onClick={() => onOpenFlow({ type: 'topup' })}
            className="flex flex-col items-center gap-1.5 text-center cursor-pointer"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-slate-50 text-slate-700">
              <ShieldCheck className="size-4.5" />
            </span>
            <span className="text-[10px] font-semibold leading-tight text-slate-700">
              {isEn ? 'Biometric Lock' : 'Bảo mật sinh trắc'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenFlow({ type: 'withdraw' })}
            className="flex flex-col items-center gap-1.5 text-center cursor-pointer"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-slate-50 text-slate-700">
              <CreditCard className="size-4.5" />
            </span>
            <span className="text-[10px] font-semibold leading-tight text-slate-700">
              {isEn ? 'Linked Banks' : 'Thanh toán & liên kết'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onOpenFlow({ type: 'lucky_bag' })}
            className="flex flex-col items-center gap-1.5 text-center cursor-pointer"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <PiggyBank className="size-4.5" />
            </span>
            <span className="text-[10px] font-semibold leading-tight text-slate-700">
              {isEn ? 'Lucky Bag' : 'Túi Thần Tài'}
            </span>
          </button>

          <button
            type="button"
            onClick={onResetWallet}
            className="flex flex-col items-center gap-1.5 text-center cursor-pointer"
          >
            <span className="flex size-9 items-center justify-center rounded-xl bg-pink-50 text-[#D82D8B]">
              <RotateCcw className="size-4.5" />
            </span>
            <span className="text-[10px] font-semibold leading-tight text-slate-700">
              {isEn ? 'Reset Demo' : 'Khôi phục mẫu'}
            </span>
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 px-3.5 pt-1">
        {/* Ngôn ngữ Việt / Anh */}
        {onChangeLang && (
          <div className="flex items-center justify-between rounded-2xl bg-white px-3.5 py-2.5 shadow-xs ring-1 ring-black/5">
            <span className="text-xs font-bold text-slate-800">
              {isEn ? 'Language (App & MIRA Voice)' : 'Ngôn ngữ (App & Giọng nói)'}
            </span>
            <div className="flex items-center rounded-full bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => onChangeLang('vi')}
                className={cn(
                  'rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer',
                  lang === 'vi' ? 'bg-[#D82D8B] text-white shadow-xs' : 'text-slate-600'
                )}
              >
                Tiếng Việt
              </button>
              <button
                type="button"
                onClick={() => onChangeLang('en')}
                className={cn(
                  'rounded-full px-2.5 py-1 text-[11px] font-bold transition cursor-pointer',
                  lang === 'en' ? 'bg-[#D82D8B] text-white shadow-xs' : 'text-slate-600'
                )}
              >
                English
              </button>
            </div>
          </div>
        )}

        {/* Số dư Ví & Túi */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-white p-3 shadow-xs ring-1 ring-black/5">
            <span className="text-[11px] font-medium text-slate-500">
              {isEn ? 'MoMo Balance' : 'Số dư Ví MoMo'}
            </span>
            <p className="mt-0.5 text-sm font-extrabold text-slate-900">
              {formatVnd(wallet.wallet_balance)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenFlow({ type: 'lucky_bag' })}
            className="rounded-2xl bg-white p-3 text-left shadow-xs ring-1 ring-black/5 hover:bg-rose-50/40 cursor-pointer"
          >
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700">
              <PiggyBank className="size-3.5" /> {isEn ? 'Lucky Bag' : 'Túi Thần Tài'}
            </span>
            <p className="mt-0.5 text-sm font-extrabold text-slate-900">
              {formatVnd(wallet.lucky_bag_balance)}
            </p>
          </button>
        </div>

        {/* Quản lý tiện ích 2x2 giống MoMo */}
        <div className="rounded-2xl bg-white p-3.5 shadow-xs ring-1 ring-black/5">
          <h3 className="text-[13px] font-extrabold text-slate-900">
            {isEn ? 'Services & Utilities' : 'Quản lý tiện ích'}
          </h3>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onSwitchTab?.('offers')}
              className="flex items-center gap-2 rounded-xl bg-slate-50 p-2.5 text-left hover:bg-pink-50/60 cursor-pointer"
            >
              <Gift className="size-4.5 shrink-0 text-[#D82D8B]" />
              <span className="text-[11px] font-semibold text-slate-800">
                {isEn ? 'Offers & Rewards' : 'Ưu đãi & thành viên'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchTab?.('history')}
              className="flex items-center gap-2 rounded-xl bg-slate-50 p-2.5 text-left hover:bg-pink-50/60 cursor-pointer"
            >
              <ReceiptText className="size-4.5 shrink-0 text-sky-600" />
              <span className="text-[11px] font-semibold text-slate-800">
                {isEn ? 'Transactions' : 'Lịch sử giao dịch'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenFlow({ type: 'bill', presetCategory: 'electricity' })}
              className="flex items-center gap-2 rounded-xl bg-slate-50 p-2.5 text-left hover:bg-pink-50/60 cursor-pointer"
            >
              <Landmark className="size-4.5 shrink-0 text-emerald-600" />
              <span className="text-[11px] font-semibold text-slate-800">
                {isEn ? 'Utility Bills' : 'Hóa đơn định kỳ'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onOpenFlow({ type: 'bill', presetCategory: 'mobile' })}
              className="flex items-center gap-2 rounded-xl bg-slate-50 p-2.5 text-left hover:bg-pink-50/60 cursor-pointer"
            >
              <Smartphone className="size-4.5 shrink-0 text-amber-600" />
              <span className="text-[11px] font-semibold text-slate-800">
                {isEn ? 'Mobile Top-up' : 'SIM & thẻ nạp'}
              </span>
            </button>
          </div>
        </div>

        {/* Ngân hàng liên kết */}
        <div className="rounded-2xl bg-white p-3.5 shadow-xs ring-1 ring-black/5">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Landmark className="size-3.5 text-[#D82D8B]" />{' '}
              {isEn ? 'Linked Banks' : 'Ngân hàng liên kết'}
            </h3>
            <span className="text-[10px] text-slate-400">
              {isEn ? 'Tap to set default' : 'Chạm để chọn mặc định'}
            </span>
          </div>

          <div className="mt-2.5 flex flex-col gap-2">
            {wallet.linked_banks.map((bank) => (
              <button
                key={bank.id}
                type="button"
                onClick={() => onSetDefaultBank(bank.id)}
                className={cn(
                  'flex items-center justify-between rounded-xl border p-2.5 text-left transition cursor-pointer',
                  bank.is_default
                    ? 'border-[#D82D8B] bg-pink-50/40'
                    : 'border-slate-200 bg-slate-50/60 hover:bg-slate-50'
                )}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex size-7 items-center justify-center rounded-lg text-[10px] font-black text-white"
                    style={{ backgroundColor: bank.accent_color }}
                  >
                    {bank.short_name.slice(0, 3).toUpperCase()}
                  </span>
                  <div>
                    <p className="text-xs font-bold text-slate-900">
                      {bank.short_name} {bank.masked_account}
                    </p>
                    <p className="text-[10px] text-slate-500">{bank.bank_name}</p>
                  </div>
                </div>
                {bank.is_default && (
                  <span className="rounded-full bg-[#D82D8B] px-2 py-0.5 text-[10px] font-semibold text-white">
                    {isEn ? 'Default' : 'Mặc định'}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Ghi chú bản giả lập */}
        <div className="rounded-2xl bg-white p-3.5 shadow-xs ring-1 ring-black/5">
          <div className="flex items-start gap-2 text-xs text-slate-600">
            <UserCheck className="mt-0.5 size-4 shrink-0 text-[#D82D8B]" />
            <p className="leading-relaxed">
              {isEn ? 'Phone:' : 'Số điện thoại:'}{' '}
              <strong>{wallet.profile.phone}</strong> ·{' '}
              {isEn
                ? 'Wallet data is stored locally in your browser.'
                : 'Dữ liệu được lưu cục bộ trên trình duyệt để thử nghiệm.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onResetWallet}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 cursor-pointer"
          >
            <RotateCcw className="size-3.5" />
            <span>
              {isEn ? 'Reset Sample Wallet Data' : 'Khôi phục số dư & dữ liệu Ví mẫu'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
