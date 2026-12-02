'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface IosHomeIndicatorProps {
  onPress?: () => void;
  variant?: 'dark-bar' | 'light-bar';
  label?: string;
  className?: string;
}

/**
 * Thanh Home Indicator chuẩn iOS ở đáy màn hình iPhone.
 * Khi truyền `onPress`, người dùng bấm để quay về Màn hình chính điện thoại (chuyển giữa Danh Bạ & MoMo).
 */
export function IosHomeIndicator({
  onPress,
  variant = 'dark-bar',
  label = 'Về màn hình chính điện thoại',
  className,
}: IosHomeIndicatorProps) {
  const barCls =
    variant === 'light-bar' ? 'bg-white/90 shadow-xs' : 'bg-slate-900/80';

  if (!onPress) {
    return (
      <div className={cn('shrink-0 pb-2 pt-1', className)} aria-hidden="true">
        <div className={cn('mx-auto h-1 w-32 rounded-full', barCls)} />
      </div>
    );
  }

  return (
    <div className={cn('shrink-0 pb-1.5 pt-0.5', className)}>
      <button
        type="button"
        onClick={onPress}
        aria-label={label}
        title={label}
        className="group mx-auto flex w-44 cursor-pointer flex-col items-center gap-0.5 rounded-full py-1 transition active:scale-95"
      >
        <span
          className={cn(
            'block h-1 w-32 rounded-full transition-all group-hover:w-36 group-hover:opacity-90',
            barCls
          )}
        />
      </button>
    </div>
  );
}
