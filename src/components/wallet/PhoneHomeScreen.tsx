'use client';

import React from 'react';
import { BookUser, ShieldCheck, ShieldQuestion } from 'lucide-react';
import type { AppLang, PhoneAppId, WalletState } from '@/types/wallet';
import { cn } from '@/lib/utils';
import { IosHomeIndicator } from './IosHomeIndicator';

interface PhoneHomeScreenProps {
  lang: AppLang;
  wallet: WalletState;
  onOpenApp: (app: Exclude<PhoneAppId, 'home'>, originEl?: HTMLElement | null) => void;
}

export function ContactsAppIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 64 64"
      className={cn(
        'size-[62px] overflow-hidden rounded-[14px] shadow-[0_3px_8px_rgba(0,0,0,0.2)]',
        className
      )}
    >
      <path fill="#E8E5DF" d="M0 0h64v64H0z" />
      <path fill="#D4D1CB" d="M5 0h1v64H5zM54 0h2v64h-2z" />
      <path fill="#B5B8BC" d="M56 0h8v16h-8z" />
      <path fill="#58B7E7" d="M56 16h8v16h-8z" />
      <path fill="#F3A158" d="M56 32h8v16h-8z" />
      <path fill="#78BF82" d="M56 48h8v16h-8z" />
      <circle cx="30" cy="25" r="9" fill="#96938D" />
      <path fill="#96938D" d="M14 49v-3c0-8 7-13 16-13s16 5 16 13v3z" />
    </svg>
  );
}

export function MoMoAppIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 64 64"
      className={cn(
        'size-[62px] overflow-hidden rounded-[14px] shadow-[0_3px_8px_rgba(0,0,0,0.2)]',
        className
      )}
    >
      <path fill="#A50064" d="M0 0h64v64H0z" />
      <g fill="white">
        <path d="M13 30V21c0-4 2-6 6-6 2 0 4 1 5 2 1-1 3-2 5-2 4 0 6 2 6 6v9h-5v-9a2 2 0 0 0-4 0v9h-5v-9a2 2 0 0 0-4 0v9z" />
        <path d="M13 49V40c0-4 2-6 6-6 2 0 4 1 5 2 1-1 3-2 5-2 4 0 6 2 6 6v9h-5v-9a2 2 0 0 0-4 0v9h-5v-9a2 2 0 0 0-4 0v9z" />
      </g>
      <g fill="none" stroke="white" strokeWidth="5">
        <circle cx="44" cy="22.5" r="5.5" />
        <circle cx="44" cy="41.5" r="5.5" />
      </g>
    </svg>
  );
}

/**
 * Màn hình chính iPhone hiển thị ngay khi khởi chạy: đặt 2 ứng dụng độc lập
 * là "Danh Bạ" (danh bạ thiết bị) và "MoMo" (Ví + lá chắn MIRA).
 */
export function PhoneHomeScreen({ lang, wallet, onOpenApp }: PhoneHomeScreenProps) {
  const isEn = lang === 'en';
  const contactCount = wallet.phone_contacts?.length ?? 0;
  const permissionStatus = wallet.contacts_permission_status ?? 'prompt';

  return (
    <div className="relative flex min-h-0 flex-1 flex-col justify-between overflow-hidden bg-[radial-gradient(circle_at_22%_18%,#3B1D60_0%,#171E3E_42%,#0B1226_100%)] px-5 pb-1 pt-4 text-white">
      {/* Hiệu ứng ánh sáng nền kiểu iOS */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 top-16 size-56 rounded-full bg-[#D82D8B]/25 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-14 bottom-24 size-56 rounded-full bg-sky-500/20 blur-3xl"
      />

      <div className="relative z-10 flex flex-col gap-5">
        {/* Widget đồng hồ & ngày kiểu iOS */}
        <div className="pt-2 text-center">
          <p className="text-[12px] font-semibold tracking-wide text-white/75">
            {isEn ? 'Wednesday, December 2' : 'Thứ Tư, 2 tháng 12'}
          </p>
          <p className="mt-0.5 text-[54px] font-extralight leading-none tracking-tight text-white">
            20:52
          </p>
        </div>

        {/* Widget trạng thái ranh giới Danh Bạ <-> MoMo */}
        <div className="rounded-[24px] border border-white/15 bg-white/10 p-3.5 shadow-lg backdrop-blur-xl">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-xl bg-white/15 text-sky-300">
                <BookUser className="size-4" />
              </span>
              <div>
                <p className="text-[11px] font-bold text-white">
                  {isEn ? 'Phone Contacts & MIRA Shield' : 'Danh bạ điện thoại & Lá chắn MIRA'}
                </p>
                <p className="text-[10px] text-white/70">
                  {isEn
                    ? `${contactCount} saved contacts on device`
                    : `${contactCount} liên hệ đã lưu trên máy`}
                </p>
              </div>
            </div>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-bold',
                permissionStatus === 'granted'
                  ? 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/35'
                  : 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/35'
              )}
            >
              {permissionStatus === 'granted' ? (
                <ShieldCheck className="size-3" />
              ) : (
                <ShieldQuestion className="size-3" />
              )}
              {permissionStatus === 'granted'
                ? isEn
                  ? 'MoMo Allowed'
                  : 'MoMo: Được phép'
                : permissionStatus === 'denied'
                  ? isEn
                    ? 'MoMo Blocked'
                    : 'MoMo: Từ chối'
                  : isEn
                    ? 'Not Asked'
                    : 'Chưa hỏi quyền'}
            </span>
          </div>
          <p className="mt-2 text-[10.5px] leading-relaxed text-white/75">
            {isEn
              ? 'Manage saved numbers in Contacts, then open MoMo to test known contacts vs. unknown phone warnings.'
              : 'Thêm/xóa số quen trong app Danh Bạ, sau đó mở MoMo để kiểm tra ranh giới Số điện thoại lạ.'}
          </p>
        </div>

        {/* Lưới ứng dụng chính: Danh Bạ & MoMo */}
        <div className="grid grid-cols-4 gap-x-3 gap-y-4 px-1 pt-2">
          <button
            type="button"
            onClick={(e) =>
              onOpenApp('contacts', e.currentTarget.querySelector<HTMLElement>('[data-phone-app-icon]'))
            }
            className="group flex cursor-pointer flex-col items-center gap-1.5 transition duration-150 ease-out active:scale-[0.88] active:brightness-75"
          >
            <div
              data-phone-app-icon="contacts"
              data-phone-icon-slot="grid"
              className="relative transition-transform duration-150 group-hover:-translate-y-0.5"
            >
              <ContactsAppIcon />
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-900/90 px-1 text-[10px] font-extrabold text-white ring-2 ring-white/40">
                {contactCount}
              </span>
            </div>
            <span className="text-[11.5px] font-semibold tracking-tight text-white drop-shadow-xs">
              {isEn ? 'Contacts' : 'Danh Bạ'}
            </span>
          </button>

          <button
            type="button"
            onClick={(e) =>
              onOpenApp('momo', e.currentTarget.querySelector<HTMLElement>('[data-phone-app-icon]'))
            }
            className="group flex cursor-pointer flex-col items-center gap-1.5 transition duration-150 ease-out active:scale-[0.88] active:brightness-75"
          >
            <div
              data-phone-app-icon="momo"
              data-phone-icon-slot="grid"
              className="relative transition-transform duration-150 group-hover:-translate-y-0.5"
            >
              <MoMoAppIcon />
            </div>
            <span className="text-[11.5px] font-semibold tracking-tight text-white drop-shadow-xs">
              MoMo
            </span>
          </button>
        </div>
      </div>

      {/* Dock iOS ở đáy màn hình */}
      <div className="relative z-10 flex flex-col items-center gap-2">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="size-1.5 rounded-full bg-white" />
          <span className="size-1.5 rounded-full bg-white/35" />
        </div>

        <div className="flex w-full items-center justify-center gap-6 rounded-[28px] border border-white/20 bg-white/15 px-5 py-3 shadow-lg backdrop-blur-xl">
          <button
            type="button"
            onClick={(e) =>
              onOpenApp('contacts', e.currentTarget.querySelector<HTMLElement>('[data-phone-app-icon]'))
            }
            aria-label={isEn ? 'Open Contacts app' : 'Mở ứng dụng Danh Bạ'}
            className="cursor-pointer transition duration-150 ease-out hover:scale-105 active:scale-[0.88] active:brightness-75"
          >
            <span data-phone-app-icon="contacts" data-phone-icon-slot="dock" className="block">
              <ContactsAppIcon />
            </span>
          </button>
          <button
            type="button"
            onClick={(e) =>
              onOpenApp('momo', e.currentTarget.querySelector<HTMLElement>('[data-phone-app-icon]'))
            }
            aria-label={isEn ? 'Open MoMo app' : 'Mở ứng dụng MoMo'}
            className="cursor-pointer transition duration-150 ease-out hover:scale-105 active:scale-[0.88] active:brightness-75"
          >
            <span data-phone-app-icon="momo" data-phone-icon-slot="dock" className="block">
              <MoMoAppIcon />
            </span>
          </button>
        </div>

        <IosHomeIndicator variant="light-bar" />
      </div>
    </div>
  );
}
