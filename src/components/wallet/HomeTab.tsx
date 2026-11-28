'use client';

import React from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Bell,
  ChevronRight,
  Droplets,
  Eye,
  EyeOff,
  Landmark,
  MessageCircle,
  PiggyBank,
  QrCode,
  ReceiptText,
  Search,
  Send,
  Smartphone,
  WalletCards,
  Zap,
} from 'lucide-react';
import { ActiveFlowModal, AppLang, RecentContact, WalletState, WalletTab } from '@/types/wallet';
import { cn, formatMaskedVnd, formatVnd } from '@/lib/utils';

interface HomeTabProps {
  lang?: AppLang;
  wallet: WalletState;
  hideBalance: boolean;
  onToggleHideBalance: () => void;
  onOpenFlow: (flow: ActiveFlowModal) => void;
  onSwitchTab: (tab: WalletTab) => void;
  onOpenMira: () => void;
}

function getShortName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  return parts[parts.length - 1] ?? 'Bạn';
}

export function HomeTab({
  lang = 'vi',
  wallet,
  hideBalance,
  onToggleHideBalance,
  onOpenFlow,
  onSwitchTab,
  onOpenMira,
}: HomeTabProps) {
  const isEn = lang === 'en';
  const unpaidBills = wallet.pending_bills.filter((b) => !b.paid);
  const shortName = getShortName(wallet.profile.full_name);

  const topQuickActions = [
    {
      id: 'qa_topup',
      label: isEn ? 'Top Up' : 'Nạp/Rút',
      icon: ArrowDownToLine,
      onClick: () => onOpenFlow({ type: 'topup' }),
    },
    {
      id: 'qa_receive',
      label: isEn ? 'Withdraw' : 'Nhận tiền',
      icon: ArrowUpFromLine,
      onClick: () => onOpenFlow({ type: 'withdraw' }),
    },
    {
      id: 'qa_qr',
      label: isEn ? 'QR Pay' : 'QR Thanh toán',
      icon: QrCode,
      onClick: () => onOpenFlow({ type: 'qr' }),
    },
    {
      id: 'qa_utility',
      label: isEn ? 'History' : 'Ví tiện ích',
      icon: WalletCards,
      onClick: () => onSwitchTab('history'),
    },
  ];

  const serviceShortcuts: {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
    onClick: () => void;
  }[] = [
    {
      id: 'srv_momo',
      label: isEn ? 'Transfer' : 'Chuyển tiền',
      icon: Send,
      iconColor: 'text-rose-500 bg-rose-50',
      onClick: () => onOpenFlow({ type: 'transfer', mode: 'momo' }),
    },
    {
      id: 'srv_bank',
      label: isEn ? 'Bank Transfer' : 'Chuyển tiền Ngân hàng',
      icon: Landmark,
      iconColor: 'text-sky-600 bg-sky-50',
      onClick: () => onOpenFlow({ type: 'transfer', mode: 'bank' }),
    },
    {
      id: 'srv_bill',
      label: isEn ? 'Pay Bills' : 'Thanh toán hóa đơn',
      icon: ReceiptText,
      iconColor: 'text-teal-600 bg-teal-50',
      onClick: () => onOpenFlow({ type: 'bill', presetCategory: 'electricity' }),
    },
    {
      id: 'srv_mobile',
      label: isEn ? 'Mobile Top-up' : 'Nạp tiền điện thoại',
      icon: Smartphone,
      iconColor: 'text-blue-600 bg-blue-50',
      onClick: () => onOpenFlow({ type: 'bill', presetCategory: 'mobile' }),
    },
    {
      id: 'srv_elec',
      label: isEn ? 'Electricity' : 'Tiền Điện',
      icon: Zap,
      iconColor: 'text-amber-500 bg-amber-50',
      onClick: () => onOpenFlow({ type: 'bill', presetCategory: 'electricity' }),
    },
    {
      id: 'srv_water',
      label: isEn ? 'Water Bill' : 'Tiền Nước',
      icon: Droplets,
      iconColor: 'text-cyan-600 bg-cyan-50',
      onClick: () => onOpenFlow({ type: 'bill', presetCategory: 'water' }),
    },
    {
      id: 'srv_qr',
      label: isEn ? 'Scan QR' : 'Quét mã QR',
      icon: QrCode,
      iconColor: 'text-[#D82D8B] bg-pink-50',
      onClick: () => onOpenFlow({ type: 'qr' }),
    },
    {
      id: 'srv_lucky',
      label: isEn ? 'Lucky Bag' : 'Túi Thần Tài',
      icon: PiggyBank,
      iconColor: 'text-orange-600 bg-orange-50',
      onClick: () => onOpenFlow({ type: 'lucky_bag' }),
    },
  ];

  const handleSelectContact = (contact: RecentContact) => {
    onOpenFlow({
      type: 'transfer',
      mode: contact.channel === 'Ngân hàng' ? 'bank' : 'momo',
      prefillRecipient: contact,
    });
  };

  return (
    <div className="flex flex-col pb-6">
      {/* Header Pastel xanh nhạt kiểu MoMo mới */}
      <div className="bg-gradient-to-b from-[#EAF8D6] via-[#F2FBE7] to-[#F5F6FA] px-3.5 pb-3 pt-1.5">
        {/* Search & Notification Row */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSwitchTab('history')}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-white/95 px-3 py-2 text-left shadow-xs ring-1 ring-black/5 cursor-pointer"
          >
            <Search className="size-4 shrink-0 text-[#D82D8B]" />
            <span className="truncate text-[12px] font-medium text-slate-500">
              {isEn ? 'Search services on MoMo' : 'Tìm dịch vụ mới trên MoMo'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSwitchTab('history')}
            aria-label="Thông báo giao dịch"
            className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/55 cursor-pointer"
          >
            <Bell className="size-4" />
            {unpaidBills.length > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-extrabold text-white ring-2 ring-[#EAF8D6]">
                {unpaidBills.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenMira}
            aria-label="Mở Trợ thủ AI MIRA"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/55 cursor-pointer"
          >
            <MessageCircle className="size-4" />
          </button>
        </div>

        {/* 4 Nút nhanh trên Header (Nạp/Rút, Nhận tiền, QR, Tiện ích) */}
        <div className="mt-3.5 grid grid-cols-4 gap-2">
          {topQuickActions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="flex flex-col items-center gap-1.5 cursor-pointer group"
              >
                <span className="flex size-11 items-center justify-center rounded-2xl border border-pink-200/80 bg-white text-[#D82D8B] shadow-xs transition group-hover:scale-105">
                  <Icon className="size-5" />
                </span>
                <span className="text-[11px] font-semibold text-slate-800">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Thẻ Số dư Ví MoMo & Túi Thần Tài */}
        <div className="mt-3.5 overflow-hidden rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleHideBalance}
              aria-label="Ẩn hiện số dư"
              className="flex size-7 shrink-0 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              {hideBalance ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>

            <div className="min-w-0 flex-1 border-r border-slate-100 pr-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-slate-600">
                  {isEn ? 'MoMo Wallet' : 'Ví MoMo'}
                </span>
                <span className="rounded bg-[#D82D8B] px-1 py-0.5 text-[8px] font-black leading-none text-white">
                  momo
                </span>
              </div>
              <button
                type="button"
                onClick={() => onOpenFlow({ type: 'topup' })}
                className="mt-0.5 flex items-center gap-0.5 text-[15px] font-extrabold text-slate-900 cursor-pointer"
              >
                <span>{formatMaskedVnd(wallet.wallet_balance, hideBalance)}</span>
                <ChevronRight className="size-3.5 text-slate-400" />
              </button>
              {(wallet.held_balance ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => onSwitchTab('history')}
                  className="mt-0.5 inline-flex items-center gap-1 rounded bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 cursor-pointer"
                >
                  <span>
                    {isEn ? 'Held:' : 'Tạm giữ:'}{' '}
                    {formatMaskedVnd(wallet.held_balance ?? 0, hideBalance)}
                  </span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => onOpenFlow({ type: 'lucky_bag' })}
              className="min-w-0 text-left cursor-pointer"
            >
              <span className="block text-[11px] font-semibold text-slate-600">
                {isEn ? 'Lucky Bag' : 'Túi Thần Tài'}
              </span>
              <span className="mt-0.5 flex items-center gap-0.5 text-[13px] font-bold text-amber-600">
                <span>{formatMaskedVnd(wallet.lucky_bag_balance, hideBalance)}</span>
                <ChevronRight className="size-3.5 text-amber-500" />
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => onSwitchTab('history')}
            className="mt-2.5 flex w-full items-center justify-between rounded-xl bg-[#EAF3FF] px-3 py-2 text-left transition hover:bg-sky-100/80 cursor-pointer"
          >
            <span className="flex items-center gap-2 text-[12px] font-bold text-[#1D5FAD]">
              <WalletCards className="size-4 text-[#2563EB]" />
              {isEn ? `${shortName}'s Financial Hub` : `Trung Tâm Tài Chính của ${shortName}`}
            </span>
            <ChevronRight className="size-4 text-[#1D5FAD]" />
          </button>
        </div>
      </div>

      {/* Lưới Dịch vụ chính (4 cột kiểu MoMo) */}
      <div className="px-3.5 pt-1">
        <div className="rounded-2xl bg-white p-3 shadow-xs ring-1 ring-black/5">
          <div className="grid grid-cols-4 gap-x-1.5 gap-y-3.5">
            {serviceShortcuts.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  className="flex flex-col items-center gap-1.5 rounded-xl p-1 text-center transition hover:bg-slate-50 cursor-pointer"
                >
                  <span
                    className={cn(
                      'flex size-10 items-center justify-center rounded-2xl',
                      item.iconColor
                    )}
                  >
                    <Icon className="size-5" />
                  </span>
                  <span className="text-[11px] font-medium leading-tight text-slate-800">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Chuyển tiền nhanh gần đây */}
      <div className="mt-3 px-3.5">
        <div className="rounded-2xl bg-white p-3.5 shadow-xs ring-1 ring-black/5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-extrabold text-slate-900">
              {isEn ? 'Quick Transfer' : 'Chuyển nhanh gần đây'}
            </h2>
            <button
              type="button"
              onClick={() => onOpenFlow({ type: 'transfer', mode: 'momo' })}
              className="text-[11px] font-bold text-[#D82D8B] cursor-pointer"
            >
              {isEn ? 'More' : 'Xem thêm'}
            </button>
          </div>

          <div className="mt-2.5 grid grid-cols-4 gap-2">
            {wallet.recent_contacts.slice(0, 4).map((ct) => (
              <button
                key={ct.id}
                type="button"
                onClick={() => handleSelectContact(ct)}
                className="flex flex-col items-center gap-1 rounded-xl p-1 transition hover:bg-slate-50 cursor-pointer"
              >
                <div className="relative">
                  <span
                    className={cn(
                      'flex size-11 items-center justify-center rounded-full text-xs font-bold',
                      ct.avatar_bg
                    )}
                  >
                    {ct.initials}
                  </span>
                  {ct.channel === 'Ví MoMo' && (
                    <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-[#D82D8B] px-1 py-0.5 text-[7px] font-black leading-none text-white ring-1 ring-white">
                      m
                    </span>
                  )}
                </div>
                <span className="w-full truncate text-center text-[11px] font-semibold text-slate-800">
                  {ct.name}
                </span>
                <span className="text-[9px] text-slate-400">
                  {ct.channel === 'Ngân hàng' ? ct.bank_name : 'Ví MoMo'}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Hóa đơn chờ thanh toán */}
      {unpaidBills.length > 0 && (
        <div className="mt-3 px-3.5">
          <div className="rounded-2xl border border-pink-100 bg-gradient-to-r from-[#FFF5FA] to-white p-3.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  {isEn
                    ? `${unpaidBills.length} bill(s) due`
                    : `Có ${unpaidBills.length} hóa đơn kỳ mới`}
                </span>
                <p className="mt-1 truncate text-xs font-semibold text-slate-800">
                  {unpaidBills[0].provider_name} ·{' '}
                  <span className="font-extrabold text-[#A50064]">
                    {formatVnd(unpaidBills[0].amount)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenFlow({ type: 'bill', presetCategory: unpaidBills[0].category })
                }
                className="shrink-0 rounded-xl bg-[#D82D8B] px-3 py-2 text-[11px] font-bold text-white shadow-xs hover:bg-[#A50064] cursor-pointer"
              >
                {isEn ? 'Pay now' : 'Thanh toán'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
