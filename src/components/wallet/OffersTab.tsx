'use client';

import React, { useMemo, useState } from 'react';
import {
  Bell,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ChevronRight,
  Coins,
  Gamepad2,
  Gift,
  LayoutGrid,
  MessageSquareMore,
  ReceiptText,
  Search,
  Sparkles,
  Tag,
  Ticket,
  Trophy,
  X,
} from 'lucide-react';
import { ActiveFlowModal, AppLang, VoucherItem, WalletTab } from '@/types/wallet';
import { cn, formatVnd } from '@/lib/utils';

interface OffersTabProps {
  lang?: AppLang;
  vouchers: VoucherItem[];
  momoXu?: number;
  dailyCheckinClaimed?: boolean;
  onClaimDailyCheckin?: () => void;
  onRedeemXuDeal?: (deal: {
    id: string;
    title: string;
    description: string;
    discount_amount: number;
    min_spend: number;
    applicable_for: 'bill' | 'qr' | 'all';
    cost_xu: number;
    brand: string;
  }) => boolean;
  onApplyPromoCode?: (code: string) => { ok: boolean; message: string };
  onUseVoucher: (flow: ActiveFlowModal) => void;
  onSwitchTab?: (tab: WalletTab) => void;
  onOpenMira?: () => void;
}

interface BrandDeal {
  id: string;
  brandId: 'tch' | 'katinat' | 'highlands' | 'winmart';
  brandName: string;
  badgeText: string;
  badgeBg: string;
  title: string;
  subtitle: string;
  costXu: number;
  originalPriceLabel: string;
  discountAmount: number;
  minSpend: number;
  applicableFor: 'bill' | 'qr' | 'all';
}

const BRAND_DEALS: BrandDeal[] = [
  {
    id: 'deal_tch_25',
    brandId: 'tch',
    brandName: 'The Coffee House',
    badgeText: 'THE COFFEE HOUSE',
    badgeBg: 'bg-[#EA7C24] text-white',
    title: 'Ưu đãi 25%',
    subtitle: 'Tối đa 40K cho hóa đơn từ 120K tại Cafe (áp dụng mang đi & tại quầy)',
    costXu: 9,
    originalPriceLabel: '40.000',
    discountAmount: 40_000,
    minSpend: 120_000,
    applicableFor: 'qr',
  },
  {
    id: 'deal_katinat_30k',
    brandId: 'katinat',
    brandName: 'KATINAT',
    badgeText: 'KATINAT',
    badgeBg: 'bg-[#102A43] text-[#F5D08A]',
    title: 'Giảm 30K đơn từ 99K',
    subtitle: 'Áp dụng thanh toán QR MoMo toàn hệ thống KATINAT Saigon Kafe',
    costXu: 12,
    originalPriceLabel: '30.000',
    discountAmount: 30_000,
    minSpend: 99_000,
    applicableFor: 'qr',
  },
  {
    id: 'deal_highlands_25k',
    brandId: 'highlands',
    brandName: 'Highlands',
    badgeText: 'HL',
    badgeBg: 'bg-[#B91C1C] text-white',
    title: 'Giảm 25.000đ hóa đơn Trà & Phin',
    subtitle: 'Áp dụng đơn từ 79.000đ khi quét Mã QR MoMo tại quầy',
    costXu: 15,
    originalPriceLabel: '25.000',
    discountAmount: 25_000,
    minSpend: 79_000,
    applicableFor: 'qr',
  },
  {
    id: 'deal_winmart_20k',
    brandId: 'winmart',
    brandName: 'WinMart+',
    badgeText: 'WM+',
    badgeBg: 'bg-[#E11D48] text-white',
    title: 'Giảm 20.000đ đi chợ siêu thị',
    subtitle: 'Áp dụng đơn mua sắm từ 150.000đ tại chuỗi WinMart+',
    costXu: 10,
    originalPriceLabel: '20.000',
    discountAmount: 20_000,
    minSpend: 150_000,
    applicableFor: 'qr',
  },
];

const CHECKIN_DAYS = [
  { day: 1, label: 'Hôm nay', enLabel: 'Today', type: 'coin' as const, value: '+50' },
  { day: 2, label: 'Ngày 2', enLabel: 'Day 2', type: 'coin' as const, value: '+50' },
  { day: 3, label: 'Ngày 3', enLabel: 'Day 3', type: 'gift' as const, value: '???' },
  { day: 4, label: 'Ngày 4', enLabel: 'Day 4', type: 'coin' as const, value: '+50' },
  { day: 5, label: 'Ngày 5', enLabel: 'Day 5', type: 'gift' as const, value: '???' },
  { day: 6, label: 'Ngày 6', enLabel: 'Day 6', type: 'coin' as const, value: '+50' },
  { day: 7, label: 'Ngày 7', enLabel: 'Day 7', type: 'gift' as const, value: '???' },
];

const XU_MISSIONS = [
  {
    id: 'm_bill',
    title: 'Thanh toán hóa đơn Điện / Nước bất kỳ',
    reward: '+30 Xu',
    flow: { type: 'bill', presetCategory: 'electricity' } as ActiveFlowModal,
  },
  {
    id: 'm_qr',
    title: 'Quét QR thanh toán tại quầy từ 50.000đ',
    reward: '+20 Xu',
    flow: { type: 'qr' } as ActiveFlowModal,
  },
  {
    id: 'm_topup',
    title: 'Nạp tiền điện thoại Viettel / Mobi / Vina',
    reward: '+15 Xu',
    flow: { type: 'bill', presetCategory: 'mobile' } as ActiveFlowModal,
  },
];

function MoMoCoinBadge({ size = 'md' }: { size?: 'xs' | 'sm' | 'md' }) {
  const dim =
    size === 'xs'
      ? 'size-4 text-[8px] ring-1'
      : size === 'sm'
        ? 'size-6 text-[11px] ring-2'
        : 'size-7 text-[13px] ring-2';
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FCD34D] via-[#FB923C] to-[#EA580C] font-black text-white shadow-xs ring-[#FDE68A]',
        dim
      )}
    >
      m
    </span>
  );
}

function MysteryGiftBadge() {
  return (
    <span
      aria-hidden="true"
      className="relative flex size-6 items-center justify-center rounded-lg bg-gradient-to-br from-[#F43F5E] via-[#EC4899] to-[#8B5CF6] text-white shadow-xs"
    >
      <Gift className="size-3.5" />
      <span className="absolute -bottom-0.5 -right-0.5 flex size-3 items-center justify-center rounded-full bg-[#38BDF8] text-[7px] font-black text-white ring-1 ring-white">
        ?
      </span>
    </span>
  );
}

export function OffersTab({
  lang = 'vi',
  vouchers,
  momoXu = 461,
  dailyCheckinClaimed = false,
  onClaimDailyCheckin,
  onRedeemXuDeal,
  onApplyPromoCode,
  onUseVoucher,
  onSwitchTab,
  onOpenMira,
}: OffersTabProps) {
  const isEn = lang === 'en';

  const [searchQuery, setSearchQuery] = useState('');
  const [remindMe, setRemindMe] = useState(false);
  const [mainSectionTab, setMainSectionTab] = useState<'hunt' | 'earn'>('hunt');
  const [selectedBrand, setSelectedBrand] = useState<'all' | 'tch' | 'katinat' | 'highlands' | 'winmart'>('all');
  const [showMyGiftsOnly, setShowMyGiftsOnly] = useState(false);
  const [showPromoBox, setShowPromoBox] = useState(false);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [showXuHistory, setShowXuHistory] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const unusedVouchers = useMemo(() => vouchers.filter((v) => !v.used), [vouchers]);
  const qNorm = searchQuery.trim().toLowerCase();

  const filteredBrandDeals = useMemo(() => {
    return BRAND_DEALS.filter((d) => {
      if (selectedBrand !== 'all' && d.brandId !== selectedBrand) return false;
      if (!qNorm) return true;
      return (
        d.brandName.toLowerCase().includes(qNorm) ||
        d.title.toLowerCase().includes(qNorm) ||
        d.subtitle.toLowerCase().includes(qNorm)
      );
    });
  }, [selectedBrand, qNorm]);

  const filteredMyVouchers = useMemo(() => {
    if (!qNorm) return vouchers;
    return vouchers.filter(
      (v) =>
        v.title.toLowerCase().includes(qNorm) ||
        v.description.toLowerCase().includes(qNorm) ||
        (v.brand ?? '').toLowerCase().includes(qNorm)
    );
  }, [vouchers, qNorm]);

  const flashToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const handleCheckinClick = () => {
    if (dailyCheckinClaimed) {
      flashToast(isEn ? 'You already claimed today +50 Xu!' : 'Bạn đã nhận +50 Xu hôm nay rồi!');
      return;
    }
    onClaimDailyCheckin?.();
    flashToast(isEn ? '+50 Xu added to your MoMo Xu balance!' : 'Chúc mừng! Đã cộng +50 Xu vào Ví Xu của bạn.');
  };

  const handleSubmitPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoCodeInput.trim().toUpperCase();
    if (!code) return;
    if (onApplyPromoCode) {
      const res = onApplyPromoCode(code);
      flashToast(res.message);
      if (res.ok) {
        setPromoCodeInput('');
        setShowPromoBox(false);
        setShowMyGiftsOnly(true);
      }
    } else {
      flashToast(`Đã áp dụng mã "${code}" thành công!`);
      setPromoCodeInput('');
      setShowPromoBox(false);
    }
  };

  const handleExchangeBrandDeal = (deal: BrandDeal) => {
    if (onRedeemXuDeal) {
      const ok = onRedeemXuDeal({
        id: `${deal.id}_redeem_${vouchers.length + 1}`,
        title: `${deal.brandName}: ${deal.title}`,
        description: deal.subtitle,
        discount_amount: deal.discountAmount,
        min_spend: deal.minSpend,
        applicable_for: deal.applicableFor,
        cost_xu: deal.costXu,
        brand: deal.brandName,
      });
      if (!ok) {
        flashToast(isEn ? 'Not enough MoMo Xu!' : 'Số dư MoMo Xu chưa đủ để đổi quà này.');
        return;
      }
      flashToast(`Đã đổi thành công quà "${deal.brandName}" bằng ${deal.costXu} Xu!`);
      setShowMyGiftsOnly(true);
      return;
    }
    onUseVoucher({ type: 'qr' });
  };

  return (
    <div className="relative flex flex-col bg-[#F4F6FA] pb-20">
      {/* Vùng nền xanh trời nhạt vân chéo đặc trưng trang Ưu đãi MoMo */}
      <div className="relative overflow-hidden bg-gradient-to-b from-[#DCEEFF] via-[#EAF4FF] to-[#F4F6FA] px-3 pb-3 pt-1.5">
        {/* Vân sáng trang trí góc trên phải */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-6 h-36 w-52 -rotate-18 rounded-full bg-white/45 blur-md"
        />

        {/* Thanh tìm kiếm + Chuông + Chat */}
        <div className="relative z-10 flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 shadow-[0_1px_6px_rgba(15,23,42,0.06)] ring-1 ring-black/5">
            <Search className="size-4 shrink-0 text-slate-600" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isEn ? 'Search offers...' : 'Tìm kiếm ưu đãi...'}
              aria-label="Tìm kiếm ưu đãi"
              className="min-w-0 flex-1 bg-transparent text-[12px] font-medium text-slate-800 placeholder:text-slate-400 outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa tìm kiếm"
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSwitchTab?.('history')}
            aria-label="Thông báo ưu đãi"
            className="relative flex size-8.5 shrink-0 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-xs ring-1 ring-black/5 hover:bg-white cursor-pointer"
          >
            <Bell className="size-4" />
            {unusedVouchers.length > 0 && (
              <span className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-rose-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenMira?.()}
            aria-label="Hỏi Trợ lý MIRA về ưu đãi"
            className="flex size-8.5 shrink-0 items-center justify-center rounded-full bg-white/90 text-slate-700 shadow-xs ring-1 ring-black/5 hover:bg-white cursor-pointer"
          >
            <MessageSquareMore className="size-4" />
          </button>
        </div>

        {/* Toast phản hồi khi điểm danh / đổi quà / nhập mã */}
        {toastMsg && (
          <div className="mira-toast-in relative z-10 mt-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-800 shadow-xs">
            ✨ {toastMsg}
          </div>
        )}

        {/* Thẻ Số dư MoMo Xu + Quà của tôi | Nhập mã */}
        <div className="relative z-10 mt-2.5 overflow-hidden rounded-2xl bg-white shadow-[0_2px_12px_rgba(15,23,42,0.06)] ring-1 ring-black/5">
          <div className="flex items-center justify-between gap-2 px-3.5 pb-2.5 pt-3">
            <div>
              <div className="flex items-center gap-2">
                <MoMoCoinBadge size="md" />
                <span className="text-[22px] font-black tracking-tight text-slate-900 tabular-nums">
                  {momoXu}
                </span>
              </div>
              <p className="mt-1 text-[10.5px] font-medium text-slate-500">
                {isEn
                  ? '193 Xu will expire on 31-12-2026'
                  : '193 Xu sẽ hết hạn vào 31-12-2026'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowXuHistory((prev) => !prev)}
              className="shrink-0 rounded-xl bg-[#FDEBF5] px-3 py-1.5 text-[11px] font-extrabold text-[#D82D8B] hover:bg-[#FAD6EA] cursor-pointer"
            >
              {isEn ? 'Xu History' : 'Lịch sử Xu'}
            </button>
          </div>

          {showXuHistory && (
            <div className="mira-step-in border-t border-slate-100 bg-pink-50/40 px-3.5 py-2 text-[10.5px] text-slate-600">
              <div className="flex items-center justify-between py-0.5">
                <span>Thanh toán Highlands Coffee QR</span>
                <span className="font-bold text-emerald-600">+20 Xu</span>
              </div>
              <div className="flex items-center justify-between py-0.5">
                <span>Điểm danh chuỗi tuần trước</span>
                <span className="font-bold text-emerald-600">+150 Xu</span>
              </div>
            </div>
          )}

          {/* Thanh Quà của tôi | Nhập mã */}
          <div className="grid grid-cols-2 divide-x divide-slate-100 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowMyGiftsOnly((prev) => !prev)}
              className={cn(
                'flex items-center justify-center gap-1.5 py-2.5 text-[12px] font-bold transition cursor-pointer',
                showMyGiftsOnly
                  ? 'bg-pink-50/60 text-[#D82D8B]'
                  : 'text-slate-700 hover:bg-slate-50'
              )}
            >
              <span>{isEn ? 'My Gifts' : 'Quà của tôi'}</span>
              <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-[#EF233C] px-1 text-[9.5px] font-extrabold text-white">
                {unusedVouchers.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowPromoBox((prev) => !prev)}
              className={cn(
                'flex items-center justify-center gap-1 py-2.5 text-[12px] font-bold transition cursor-pointer',
                showPromoBox ? 'bg-pink-50/60 text-[#D82D8B]' : 'text-slate-700 hover:bg-slate-50'
              )}
            >
              <Ticket className="size-3.5 text-slate-500" />
              <span>{isEn ? 'Enter Code' : 'Nhập mã'}</span>
            </button>
          </div>

          {showPromoBox && (
            <form
              onSubmit={handleSubmitPromo}
              className="mira-step-in flex items-center gap-2 border-t border-slate-100 bg-slate-50 px-3 py-2"
            >
              <input
                type="text"
                value={promoCodeInput}
                onChange={(e) => setPromoCodeInput(e.target.value)}
                placeholder="Nhập mã (VD: MIRA50, MOMO40K)"
                className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 uppercase outline-none focus:border-[#D82D8B]"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg bg-[#EB228B] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#D11979] cursor-pointer"
              >
                Áp dụng
              </button>
            </form>
          )}
        </div>

        {/* Thẻ Điểm danh nhận Xu 7 ngày */}
        <div className="relative z-10 mt-2.5 overflow-hidden rounded-2xl bg-white p-3 shadow-[0_2px_12px_rgba(15,23,42,0.06)] ring-1 ring-black/5">
          {/* Mảng màu hồng trang trí góc trên trái giống MoMo thật */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-3 -top-3 size-16 rounded-br-full bg-[#FDEBF5]"
          />

          <div className="relative flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-xl bg-gradient-to-br from-[#F472B6] to-[#EB228B] text-white shadow-xs">
                <CalendarCheck2 className="size-4" />
              </span>
              <h2 className="text-[13.5px] font-extrabold text-slate-900">
                {isEn ? 'Daily Check-in for Xu' : 'Điểm danh nhận Xu'}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !remindMe;
                setRemindMe(next);
                flashToast(
                  next ? 'Đã bật nhắc điểm danh lúc 09:00 hằng ngày' : 'Đã tắt nhắc điểm danh'
                );
              }}
              className="flex items-center gap-1.5 cursor-pointer"
              aria-pressed={remindMe}
            >
              <span className="text-[11px] font-medium text-slate-500">
                {isEn ? 'Remind me' : 'Nhắc tôi'}
              </span>
              <span
                className={cn(
                  'relative inline-flex h-5 w-9 items-center rounded-full transition-colors',
                  remindMe ? 'bg-[#EB228B]' : 'bg-slate-300'
                )}
              >
                <span
                  className={cn(
                    'inline-block size-4 transform rounded-full bg-white shadow-xs transition-transform',
                    remindMe ? 'translate-x-4.5' : 'translate-x-0.5'
                  )}
                />
              </span>
            </button>
          </div>

          {/* 7 ô mốc ngày điểm danh */}
          <div className="relative mt-2.5 grid grid-cols-7 gap-1">
            {CHECKIN_DAYS.map((item) => {
              const isToday = item.day === 1;
              const todayActive = isToday && !dailyCheckinClaimed;
              const todayDone = isToday && dailyCheckinClaimed;

              return (
                <div key={item.day} className="flex flex-col items-center">
                  <div
                    className={cn(
                      'flex h-[52px] w-full flex-col items-center justify-center gap-1 rounded-xl border transition',
                      todayActive
                        ? 'border-[#F59E0B] bg-gradient-to-b from-[#FFB74D] to-[#F57C00] text-white shadow-xs'
                        : todayDone
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-slate-100 bg-slate-50/75 text-slate-600'
                    )}
                  >
                    {todayDone ? (
                      <span className="flex size-6 items-center justify-center rounded-full bg-emerald-600 text-white">
                        <Check className="size-3.5" />
                      </span>
                    ) : item.type === 'coin' ? (
                      <MoMoCoinBadge size="sm" />
                    ) : (
                      <MysteryGiftBadge />
                    )}
                    <span
                      className={cn(
                        'text-[10px] font-extrabold leading-none',
                        todayActive
                          ? 'text-white'
                          : todayDone
                            ? 'text-emerald-700'
                            : 'text-slate-600'
                      )}
                    >
                      {todayDone ? 'Đã nhận' : item.value}
                    </span>
                  </div>
                  <span
                    className={cn(
                      'mt-1 text-[9.5px] leading-tight',
                      isToday ? 'font-bold text-slate-900' : 'font-medium text-slate-400'
                    )}
                  >
                    {isEn ? item.enLabel : item.label}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Nút hồng rực Nhận ngay 50 Xu */}
          <button
            type="button"
            onClick={handleCheckinClick}
            className={cn(
              'mt-2.5 w-full rounded-xl py-2.5 text-[13px] font-extrabold active:scale-[0.99] cursor-pointer',
              dailyCheckinClaimed
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-[#EB228B] text-white shadow-xs hover:bg-[#D11979]'
            )}
          >
            {dailyCheckinClaimed
              ? isEn
                ? '✓ Checked in today (+50 Xu)'
                : '✓ Đã điểm danh hôm nay (+50 Xu)'
              : isEn
                ? 'Claim 50 Xu now'
                : 'Nhận ngay 50 Xu'}
          </button>
        </div>
      </div>

      {/* Thanh Tab "Săn quà" | "Tích Xu" + 5 Lối tắt mini game / hóa đơn */}
      <div className="bg-white shadow-2xs">
        <div className="grid grid-cols-2 border-b border-slate-100">
          <button
            type="button"
            onClick={() => {
              setMainSectionTab('hunt');
              setShowMyGiftsOnly(false);
            }}
            className={cn(
              'relative flex items-center justify-center gap-1.5 py-2.5 text-[12.5px] font-extrabold transition cursor-pointer',
              mainSectionTab === 'hunt' && !showMyGiftsOnly
                ? 'text-[#D82D8B]'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            <Gift className="size-4" />
            <span>{isEn ? 'Hunt Gifts' : 'Săn quà'}</span>
            {mainSectionTab === 'hunt' && !showMyGiftsOnly && (
              <span className="absolute bottom-0 left-3 right-3 h-[2.5px] rounded-full bg-[#D82D8B]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setMainSectionTab('earn');
              setShowMyGiftsOnly(false);
            }}
            className={cn(
              'relative flex items-center justify-center gap-1.5 py-2.5 text-[12.5px] font-extrabold transition cursor-pointer',
              mainSectionTab === 'earn' && !showMyGiftsOnly
                ? 'text-[#D82D8B]'
                : 'text-slate-600 hover:text-slate-900'
            )}
          >
            <Coins className="size-4" />
            <span>{isEn ? 'Earn Xu' : 'Tích Xu'}</span>
            {mainSectionTab === 'earn' && !showMyGiftsOnly && (
              <span className="absolute bottom-0 left-3 right-3 h-[2.5px] rounded-full bg-[#D82D8B]" />
            )}
          </button>
        </div>

        {/* 5 nút tiện ích Săn quà giống màn thật */}
        {mainSectionTab === 'hunt' && (
          <div className="grid grid-cols-5 gap-1 px-2 py-2.5">
            <button
              type="button"
              onClick={() => flashToast('Mini game "Chọn Đúng Trúng Xu": Bạn nhận được +5 Xu may mắn!')}
              className="flex flex-col items-center gap-1 text-center cursor-pointer group"
            >
              <span className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-50 to-amber-100 text-[#D82D8B] ring-1 ring-pink-200/70 transition group-hover:scale-105">
                <Sparkles className="size-4.5" />
              </span>
              <span className="text-[9.5px] font-semibold leading-tight text-slate-700">
                Chọn Đúng Trúng Xu
              </span>
            </button>

            <button
              type="button"
              onClick={() => flashToast('Lắc Xì / Lắc quà đang sẵn sàng — Chạm Quà của tôi để xem thẻ quà!')}
              className="flex flex-col items-center gap-1 text-center cursor-pointer group"
            >
              <span className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-50 to-sky-100 text-sky-600 ring-1 ring-sky-200/70 transition group-hover:scale-105">
                <Gift className="size-4.5" />
              </span>
              <span className="text-[9.5px] font-semibold leading-tight text-slate-700">
                Lắc ngay trúng quà
              </span>
            </button>

            <button
              type="button"
              onClick={() => setMainSectionTab('earn')}
              className="flex flex-col items-center gap-1 text-center cursor-pointer group"
            >
              <span className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-50 to-pink-100 text-fuchsia-600 ring-1 ring-fuchsia-200/70 transition group-hover:scale-105">
                <Trophy className="size-4.5" />
              </span>
              <span className="text-[9.5px] font-semibold leading-tight text-slate-700">
                Nhiệm vụ săn quà
              </span>
            </button>

            <button
              type="button"
              onClick={() => flashToast('Khu Giải trí & Vé xem phim giảm đến 30% đang mở!')}
              className="flex flex-col items-center gap-1 text-center cursor-pointer group"
            >
              <span className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-50 to-amber-50 text-indigo-600 ring-1 ring-indigo-200/70 transition group-hover:scale-105">
                <Gamepad2 className="size-4.5" />
              </span>
              <span className="text-[9.5px] font-semibold leading-tight text-slate-700">
                Giải trí
              </span>
            </button>

            <button
              type="button"
              onClick={() => onUseVoucher({ type: 'bill', presetCategory: 'electricity' })}
              className="flex flex-col items-center gap-1 text-center cursor-pointer group"
            >
              <span className="flex size-10 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-50 to-rose-100 text-[#A50064] ring-1 ring-pink-200/70 transition group-hover:scale-105">
                <ReceiptText className="size-4.5" />
              </span>
              <span className="text-[9.5px] font-semibold leading-tight text-slate-700">
                Thanh toán hóa đơn
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Nội dung bên dưới theo tab đang chọn */}
      {showMyGiftsOnly ? (
        /* Danh sách Quà của tôi (Vouchers đang sở hữu) */
        <div
          key="offers-gifts"
          className="mira-step-in mx-3 mt-3 flex flex-col gap-2.5 rounded-2xl bg-white p-3 shadow-xs ring-1 ring-slate-200/70"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-[13px] font-extrabold text-slate-900">
              {isEn ? 'My Gift Wallet' : 'Ví Quà của tôi'} ({unusedVouchers.length})
            </h3>
            <button
              type="button"
              onClick={() => setShowMyGiftsOnly(false)}
              className="text-[11px] font-bold text-[#D82D8B] hover:underline cursor-pointer"
            >
              Về Săn quà
            </button>
          </div>

          {filteredMyVouchers.map((vc) => (
            <div
              key={vc.id}
              className={cn(
                'rounded-xl border p-3',
                vc.used ? 'border-slate-200 bg-slate-50 opacity-60' : 'border-pink-200 bg-white'
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-pink-50 text-[#A50064]">
                    <Tag className="size-4" />
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-slate-900">{vc.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{vc.description}</p>
                    <p className="mt-1 text-[10px] font-medium text-slate-400">
                      Đơn tối thiểu {formatVnd(vc.min_spend)} · {vc.expires_label}
                    </p>
                  </div>
                </div>

                {vc.used ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-200 px-2.5 py-1 text-[10px] font-bold text-slate-500">
                    <CheckCircle2 className="size-3" /> Đã dùng
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onUseVoucher(
                        vc.applicable_for === 'qr'
                          ? { type: 'qr' }
                          : { type: 'bill', presetCategory: 'electricity' }
                      )
                    }
                    className="shrink-0 rounded-xl bg-[#EB228B] px-3 py-1.5 text-[11px] font-extrabold text-white hover:bg-[#D11979] cursor-pointer"
                  >
                    Dùng ngay
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : mainSectionTab === 'earn' ? (
        /* Tab Nhiệm vụ Tích Xu */
        <div
          key="offers-earn"
          className="mira-step-in mx-3 mt-3 flex flex-col gap-2 rounded-2xl bg-white p-3 shadow-xs ring-1 ring-slate-200/70"
        >
          <h3 className="text-[13px] font-extrabold text-slate-900">
            {isEn ? 'Complete tasks to earn MoMo Xu' : 'Nhiệm vụ Tích Xu hôm nay'}
          </h3>
          {XU_MISSIONS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onUseVoucher(m.flow)}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-left transition hover:border-pink-200 hover:bg-pink-50/30 cursor-pointer"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-800">{m.title}</p>
                <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-extrabold text-[#EA580C]">
                  <MoMoCoinBadge size="xs" /> {m.reward}
                </span>
              </div>
              <span className="inline-flex items-center gap-0.5 rounded-xl bg-[#FDEBF5] px-2.5 py-1.5 text-[11px] font-extrabold text-[#D82D8B]">
                Làm ngay <ChevronRight className="size-3.5" />
              </span>
            </button>
          ))}
        </div>
      ) : (
        /* Khối Săn ưu đãi thương hiệu giống hệt ảnh MoMo thật */
        <div
          key="offers-hunt"
          className="mira-step-in mx-3 mt-3 rounded-2xl bg-white p-3 shadow-xs ring-1 ring-slate-200/70"
        >
          {/* Thanh lọc Thương hiệu ngang (ẩn scrollbar kiểu iOS) */}
          <div className="no-scrollbar flex items-center gap-3 overflow-x-auto pb-2.5">
            <button
              type="button"
              onClick={() => setSelectedBrand('all')}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-full px-1 py-0.5 text-[12px] font-extrabold transition cursor-pointer',
                selectedBrand === 'all' ? 'text-[#D82D8B]' : 'text-slate-600'
              )}
            >
              <span className="flex size-6 items-center justify-center rounded-lg bg-gradient-to-br from-pink-100 via-rose-50 to-amber-100 text-[#D82D8B]">
                <LayoutGrid className="size-3.5" />
              </span>
              <span>Tất cả</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedBrand('tch')}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-full pr-1 py-0.5 text-[11.5px] font-bold transition cursor-pointer',
                selectedBrand === 'tch' ? 'text-[#D82D8B]' : 'text-slate-700'
              )}
            >
              <span className="flex size-6 items-center justify-center rounded-full bg-[#EA7C24] text-[5.5px] font-black leading-none text-white text-center">
                TCH
              </span>
              <span>The Coffee House</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedBrand('katinat')}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-full pr-1 py-0.5 text-[11.5px] font-bold transition cursor-pointer',
                selectedBrand === 'katinat' ? 'text-[#D82D8B]' : 'text-slate-700'
              )}
            >
              <span className="flex size-6 items-center justify-center rounded-full bg-[#102A43] text-[5px] font-black text-[#F5D08A]">
                KATINAT
              </span>
              <span>KATINAT</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedBrand('highlands')}
              className={cn(
                'flex shrink-0 items-center gap-1.5 rounded-full pr-1 py-0.5 text-[11.5px] font-bold transition cursor-pointer',
                selectedBrand === 'highlands' ? 'text-[#D82D8B]' : 'text-slate-700'
              )}
            >
              <span className="flex size-6 items-center justify-center rounded-full bg-[#B91C1C] text-[7px] font-black text-white">
                HL
              </span>
              <span>Highlands</span>
            </button>
          </div>

          {/* Banner "Săn ưu đãi thương hiệu Ăn uống, mua sắm giảm đến 50%" */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#FFF0F7] via-[#FFE6F2] to-[#FBD6EA] p-3.5">
            <div className="relative z-10 flex items-center justify-between gap-2">
              <div>
                <p className="text-[12.5px] font-extrabold leading-snug text-slate-900">
                  Săn ưu đãi thương hiệu
                </p>
                <p className="text-[12px] font-extrabold leading-snug text-slate-800">
                  Ăn uống, mua sắm
                </p>
                <div className="mt-0.5 flex items-center gap-1 text-[12px] font-extrabold text-slate-900">
                  <span>giảm đến</span>
                  <span className="rounded-md bg-[#EB228B] px-1.5 py-0.5 text-[11px] font-black text-white">
                    50%
                  </span>
                </div>
              </div>

              {/* Khối minh họa ly trà sữa & hộp quà góc phải banner */}
              <div className="flex shrink-0 items-center gap-1.5 rounded-2xl bg-white/75 px-3 py-2 shadow-2xs ring-1 ring-pink-200/80">
                <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-orange-200 text-lg">
                  🧋
                </span>
                <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-pink-100 to-rose-200 text-lg">
                  🛍️
                </span>
              </div>
            </div>

            {/* Danh sách Deal thương hiệu lồng ngay phía dưới banner giống app thật */}
            <div className="relative z-10 mt-2.5 flex flex-col gap-2">
              {filteredBrandDeals.map((deal) => (
                <div
                  key={deal.id}
                  className="flex items-center justify-between gap-2.5 rounded-xl bg-white px-2.5 py-2.5 shadow-2xs ring-1 ring-black/5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <span
                      className={cn(
                        'flex size-10 shrink-0 items-center justify-center rounded-full px-1 text-center text-[7px] font-black leading-tight',
                        deal.badgeBg
                      )}
                    >
                      {deal.badgeText}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-extrabold text-slate-900">
                        {deal.title}
                      </p>
                      <p className="truncate text-[10.5px] text-slate-500">{deal.subtitle}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleExchangeBrandDeal(deal)}
                    title={`Đổi thẻ quà này bằng ${deal.costXu} Xu`}
                    className="flex shrink-0 items-center gap-1 rounded-full bg-[#FFF5FA] px-2.5 py-1 ring-1 ring-pink-200/70 transition-colors hover:bg-pink-100/80 cursor-pointer"
                  >
                    <MoMoCoinBadge size="xs" />
                    <span className="text-[11.5px] font-black text-[#D97706] tabular-nums">
                      {deal.costXu}
                    </span>
                    <span className="text-[10.5px] text-slate-400 line-through tabular-nums">
                      {deal.originalPriceLabel}
                    </span>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Mục nhỏ Thẻ quà có sẵn của ví để người dùng dùng trực tiếp cho Hóa đơn / QR */}
          <div className="mt-3 border-t border-slate-100 pt-2.5">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[11.5px] font-extrabold text-slate-800">
                Thẻ quà áp dụng thanh toán ngay ({unusedVouchers.length})
              </p>
              <button
                type="button"
                onClick={() => setShowMyGiftsOnly(true)}
                className="text-[11px] font-bold text-[#D82D8B] hover:underline cursor-pointer"
              >
                Xem tất cả
              </button>
            </div>
            <div className="flex flex-col gap-1.5">
              {unusedVouchers.slice(0, 2).map((vc) => (
                <div
                  key={vc.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-2.5 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11.5px] font-bold text-slate-900">{vc.title}</p>
                    <p className="truncate text-[10px] text-slate-500">
                      {vc.description} · {vc.expires_label}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUseVoucher(
                        vc.applicable_for === 'qr'
                          ? { type: 'qr' }
                          : { type: 'bill', presetCategory: 'electricity' }
                      )
                    }
                    className="shrink-0 rounded-lg bg-[#EB228B] px-2.5 py-1 text-[10.5px] font-extrabold text-white hover:bg-[#D11979] cursor-pointer"
                  >
                    Dùng ngay
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
