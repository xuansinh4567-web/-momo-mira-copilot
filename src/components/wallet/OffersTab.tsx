'use client';

import React from 'react';
import { Gift, Tag, CheckCircle2 } from 'lucide-react';
import { ActiveFlowModal, AppLang, VoucherItem } from '@/types/wallet';
import { cn, formatVnd } from '@/lib/utils';

interface OffersTabProps {
  lang?: AppLang;
  vouchers: VoucherItem[];
  onUseVoucher: (flow: ActiveFlowModal) => void;
}

export function OffersTab({ lang = 'vi', vouchers, onUseVoucher }: OffersTabProps) {
  const isEn = lang === 'en';

  return (
    <div className="flex flex-col pb-6">
      <div className="bg-gradient-to-b from-[#FCEBF5] via-[#FAF3F8] to-[#F5F6FA] px-3.5 pb-3 pt-2">
        <div className="rounded-2xl bg-gradient-to-r from-[#B80D6E] to-[#E12B8F] p-3.5 text-white shadow-sm">
          <div className="flex items-center gap-2">
            <Gift className="size-4" />
            <h2 className="text-sm font-extrabold">
              {isEn ? 'My Offers & Vouchers' : 'Ưu đãi & Quà của tôi'}
            </h2>
          </div>
          <p className="mt-1 text-[11px] text-pink-100">
            {isEn
              ? 'Apply directly when paying Electricity/Water bills, Mobile Top-up, or QR Pay.'
              : 'Áp dụng trực tiếp khi thanh toán hóa đơn Điện/Nước, Nạp ĐT hoặc Quét QR.'}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2.5 px-3.5">
        {vouchers.map((vc) => (
          <div
            key={vc.id}
            className={cn(
              'rounded-2xl border bg-white p-3.5 shadow-xs',
              vc.used ? 'border-slate-200 opacity-60' : 'border-pink-200'
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-pink-50 text-[#A50064]">
                  <Tag className="size-4" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">{vc.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{vc.description}</p>
                  <p className="mt-1 text-[10px] font-medium text-slate-400">
                    {isEn ? 'Min spend' : 'Đơn tối thiểu'} {formatVnd(vc.min_spend)} ·{' '}
                    {vc.expires_label}
                  </p>
                </div>
              </div>

              {vc.used ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-500">
                  <CheckCircle2 className="size-3" /> {isEn ? 'Used' : 'Đã dùng'}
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
                  className="shrink-0 rounded-xl bg-[#A50064] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#8c0055] cursor-pointer"
                >
                  {isEn ? 'Use now' : 'Dùng ngay'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
