'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  PiggyBank,
  Receipt,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { ActiveFlowModal, AppLang, WalletTransaction } from '@/types/wallet';
import { cn, formatVnd } from '@/lib/utils';

interface HistoryTabProps {
  lang?: AppLang;
  transactions: WalletTransaction[];
  onOpenReceipt: (txId: string) => void;
  onOpenFlow?: (flow: ActiveFlowModal) => void;
}

type HistoryFilter = 'all' | 'out' | 'in' | 'service';

export function HistoryTab({
  lang = 'vi',
  transactions,
  onOpenReceipt,
  onOpenFlow,
}: HistoryTabProps) {
  const isEn = lang === 'en';
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [query, setQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filter === 'out' && tx.direction !== 'out') return false;
      if (filter === 'in' && tx.direction !== 'in') return false;
      if (
        filter === 'service' &&
        !['Hóa đơn', 'Nạp ĐT', 'Thanh toán QR'].includes(tx.category)
      ) {
        return false;
      }
      if (!q) return true;
      return (
        tx.title.toLowerCase().includes(q) ||
        tx.counterparty.toLowerCase().includes(q) ||
        tx.id.toLowerCase().includes(q) ||
        tx.note.toLowerCase().includes(q)
      );
    });
  }, [transactions, filter, query]);

  const totalOut = transactions
    .filter((t) => t.direction === 'out' && t.status !== 'Bị chặn')
    .reduce((acc, t) => acc + t.amount, 0);
  const totalIn = transactions
    .filter((t) => t.direction === 'in')
    .reduce((acc, t) => acc + t.amount, 0);

  return (
    <div className="flex flex-col pb-6">
      {/* Top blush pink wash giống MoMo Tab Giao dịch */}
      <div className="bg-gradient-to-b from-[#FCEBF5] via-[#FAF3F8] to-[#F5F6FA] px-3.5 pb-3 pt-1.5">
        {/* Thanh tìm kiếm giao dịch */}
        <div className="flex items-center gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-white px-3.5 py-2 shadow-xs ring-1 ring-black/5">
            <Search className="size-4 shrink-0 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isEn ? 'Search transactions' : 'Tìm kiếm giao dịch'}
              className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => setShowFilters((prev) => !prev)}
            aria-label={isEn ? 'Filter transactions' : 'Lọc giao dịch'}
            className={cn(
              'flex size-9 shrink-0 items-center justify-center rounded-full bg-white shadow-xs ring-1 ring-black/5 cursor-pointer',
              showFilters || filter !== 'all' ? 'text-[#D82D8B]' : 'text-slate-600'
            )}
          >
            <SlidersHorizontal className="size-4" />
          </button>
        </div>

        {/* Bộ lọc nhanh */}
        {(showFilters || filter !== 'all') && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {(
              [
                { id: 'all', label: isEn ? 'All' : 'Tất cả' },
                { id: 'out', label: isEn ? 'Outgoing' : 'Tiền ra' },
                { id: 'in', label: isEn ? 'Incoming' : 'Tiền vào' },
                { id: 'service', label: isEn ? 'Bills & QR' : 'Hóa đơn & QR' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={cn(
                  'rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer',
                  filter === tab.id
                    ? 'bg-[#D82D8B] text-white shadow-xs'
                    : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        {/* Thẻ Tổng quan tháng giống MoMo thật */}
        <div className="mt-3 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-black/5">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-extrabold text-slate-900">
              {isEn ? 'November Overview' : 'Tổng quan tháng 11'}
            </h2>
            <span className="flex size-5 items-center justify-center rounded-full bg-pink-50 text-[#D82D8B]">
              <ChevronRight className="size-3.5" />
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
              <span className="block text-[11px] text-slate-500">
                {isEn ? 'Total Spent' : 'Tổng chi'}
              </span>
              <span className="mt-0.5 flex items-center gap-0.5 text-sm font-extrabold text-slate-900">
                {formatVnd(totalOut)}
                <ChevronRight className="size-3.5 text-slate-400" />
              </span>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5">
              <span className="block text-[11px] text-slate-500">
                {isEn ? 'Total Received' : 'Tổng nhận'}
              </span>
              <span className="mt-0.5 flex items-center gap-0.5 text-sm font-extrabold text-emerald-600">
                +{formatVnd(totalIn)}
                <ChevronRight className="size-3.5 text-emerald-500" />
              </span>
            </div>
          </div>

          <div className="mt-2.5 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px]">
            <span className="text-slate-500">
              {isEn ? 'Want to save more each month?' : 'Bạn muốn tiết kiệm tiền hơn?'}
            </span>
            <button
              type="button"
              onClick={() => onOpenFlow?.({ type: 'lucky_bag' })}
              className="inline-flex items-center gap-1 font-bold text-[#D82D8B] cursor-pointer"
            >
              <PiggyBank className="size-3.5" /> Túi Thần Tài
            </button>
          </div>
        </div>
      </div>

      {/* Danh sách Giao dịch gần đây */}
      <div className="px-3.5 pt-1">
        <h3 className="mb-2 text-[14px] font-extrabold text-slate-900">
          {isEn ? 'Recent Transactions' : 'Giao dịch gần đây'}
        </h3>

        <div className="overflow-hidden rounded-2xl bg-white shadow-xs ring-1 ring-black/5">
          <div className="border-b border-slate-100 bg-slate-50/70 px-3.5 py-2">
            <span className="text-xs font-bold text-slate-700">
              {isEn ? 'Nov 2026' : 'Tháng 11/2026'}
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-slate-400">
              <Receipt className="size-7" />
              <p className="text-xs">
                {isEn ? 'No matching transactions found' : 'Không tìm thấy giao dịch phù hợp'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filtered.map((tx) => {
                const isIn = tx.direction === 'in';
                const isHeld = tx.status === 'Tạm giữ 15 phút';
                const isBlocked = tx.status === 'Bị chặn';
                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => onOpenReceipt(tx.id)}
                    className="flex w-full items-center justify-between gap-2.5 px-3.5 py-3 text-left transition hover:bg-pink-50/30 cursor-pointer"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={cn(
                          'flex size-9 shrink-0 items-center justify-center rounded-full',
                          isBlocked
                            ? 'bg-rose-50 text-rose-600'
                            : isHeld
                              ? 'bg-amber-50 text-amber-600'
                              : isIn
                                ? 'bg-emerald-50 text-emerald-600'
                                : 'bg-pink-50 text-[#D82D8B]'
                        )}
                      >
                        {isIn ? (
                          <ArrowDownLeft className="size-4" />
                        ) : (
                          <ArrowUpRight className="size-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-slate-900">{tx.title}</p>
                        <p className="mt-0.5 truncate text-[10px] text-slate-400">
                          {new Date(tx.created_at).toLocaleString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            day: '2-digit',
                            month: '2-digit',
                            timeZone: 'Asia/Ho_Chi_Minh',
                          })}{' '}
                          · {tx.category}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p
                        className={cn(
                          'text-xs font-extrabold',
                          isBlocked
                            ? 'text-rose-600 line-through'
                            : isHeld
                              ? 'text-amber-700'
                              : isIn
                                ? 'text-emerald-600'
                                : 'text-slate-900'
                        )}
                      >
                        {isIn ? '+' : '-'}
                        {formatVnd(tx.amount)}
                      </p>
                      <p
                        className={cn(
                          'mt-0.5 text-[10px]',
                          isBlocked
                            ? 'font-bold text-rose-600'
                            : isHeld
                              ? 'font-bold text-amber-600'
                              : 'text-slate-400'
                        )}
                      >
                        {tx.status}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
