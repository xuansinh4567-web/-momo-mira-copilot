'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, ChevronDown, Delete, Globe, Mic, Smile } from 'lucide-react';
import { AppLang } from '@/types/wallet';
import { cn } from '@/lib/utils';

export type VirtualKeyboardMode = 'qwerty' | 'numeric';

interface IosVirtualKeyboardProps {
  mode: VirtualKeyboardMode | null;
  lang: AppLang;
  enterLabel?: string;
  onKeyChar: (char: string) => void;
  onBackspace: () => void;
  onEnter: () => void;
  onDismiss: () => void;
  onToggleLang?: () => void;
  onMicAction?: () => void;
}

const ROW_1 = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'];
const ROW_2 = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'];
const ROW_3 = ['z', 'x', 'c', 'v', 'b', 'n', 'm'];

const NUM_SYM_1 = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const NUM_SYM_2 = ['-', '/', ':', ';', '(', ')', 'đ', '&', '@', '"'];
const NUM_SYM_3 = ['.', ',', '?', '!', "'"];

function mapPhysicalKey(e: KeyboardEvent): string | null {
  if (e.code.startsWith('Key') && e.code.length === 4) {
    return e.code.slice(3).toLowerCase();
  }
  if (e.code.startsWith('Digit') && e.code.length === 6) {
    return e.code.slice(5);
  }
  if (e.code.startsWith('Numpad') && e.code.length === 7 && /\d/.test(e.code[6])) {
    return e.code[6];
  }
  if (e.code === 'Space') return 'SPACE';
  if (e.code === 'Backspace') return 'BACKSPACE';
  if (e.code === 'Enter' || e.code === 'NumpadEnter') return 'ENTER';
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') return 'SHIFT';
  if (['.', ',', '?', '!', '-'].includes(e.key)) {
    return e.key;
  }
  return null;
}

export function IosVirtualKeyboard({
  mode,
  lang,
  enterLabel,
  onKeyChar,
  onBackspace,
  onEnter,
  onDismiss,
  onToggleLang,
  onMicAction,
}: IosVirtualKeyboardProps) {
  const [shifted, setShifted] = useState(false);
  const [symbols, setSymbols] = useState(false);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const pressTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!mode) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const mapped = mapPhysicalKey(e);
      if (!mapped) return;

      setPressedKey(mapped);
      if (pressTimerRef.current !== null) {
        window.clearTimeout(pressTimerRef.current);
      }
      pressTimerRef.current = window.setTimeout(() => {
        setPressedKey(null);
        pressTimerRef.current = null;
      }, 120);
    };

    window.addEventListener('keydown', handleKeyDown, { passive: true });
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (pressTimerRef.current !== null) {
        window.clearTimeout(pressTimerRef.current);
        pressTimerRef.current = null;
      }
    };
  }, [mode]);

  if (!mode) return null;

  const isPressed = (keyToken: string) => pressedKey === keyToken;

  const isEn = lang === 'en';
  const preventFocusLoss = (e: React.PointerEvent | React.MouseEvent) => {
    e.preventDefault();
  };

  if (mode === 'numeric') {
    const numRows = [
      ['1', '2', '3'],
      ['4', '5', '6'],
      ['7', '8', '9'],
    ];

    return (
      <div
        onPointerDown={preventFocusLoss}
        onMouseDown={preventFocusLoss}
        className="animate-kb-slide relative z-40 shrink-0 border-t border-slate-300/80 bg-[#D2D5DB] px-1.5 pb-1.5 pt-1.5 select-none"
        aria-label={isEn ? 'iOS Numeric Keypad' : 'Bàn phím số iOS'}
      >
        {/* Thanh ẩn bàn phím gọn */}
        <div className="mb-1 flex items-center justify-between px-1.5">
          <span className="text-[10px] font-semibold text-slate-600">
            {isEn ? 'Numeric Keypad' : 'Bàn phím số'}
          </span>
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex items-center gap-0.5 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-slate-700 shadow-xs hover:bg-white cursor-pointer"
          >
            <span>{isEn ? 'Done' : 'Xong'}</span>
            <ChevronDown className="size-3" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {numRows.flat().map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => onKeyChar(digit)}
              className={cn(
                'flex h-11 items-center justify-center rounded-lg text-[19px] font-medium text-slate-900 shadow-[0_1px_0_rgba(15,23,42,0.3)] transition-transform duration-75 active:bg-slate-200 cursor-pointer',
                isPressed(digit) ? 'scale-95 bg-slate-200' : 'bg-white'
              )}
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            onClick={() => onKeyChar('000')}
            className="flex h-11 items-center justify-center rounded-lg bg-[#AEB4BE] text-[15px] font-semibold text-slate-900 shadow-[0_1px_0_rgba(15,23,42,0.22)] active:bg-slate-400 cursor-pointer"
          >
            000
          </button>
          <button
            type="button"
            onClick={() => onKeyChar('0')}
            className={cn(
              'flex h-11 items-center justify-center rounded-lg text-[19px] font-medium text-slate-900 shadow-[0_1px_0_rgba(15,23,42,0.3)] transition-transform duration-75 active:bg-slate-200 cursor-pointer',
              isPressed('0') ? 'scale-95 bg-slate-200' : 'bg-white'
            )}
          >
            0
          </button>
          <button
            type="button"
            onClick={onBackspace}
            aria-label="Xóa"
            className={cn(
              'flex h-11 items-center justify-center rounded-lg text-slate-900 transition-transform duration-75 active:bg-slate-400 cursor-pointer',
              isPressed('BACKSPACE') ? 'scale-95 bg-slate-400' : 'bg-[#AEB4BE]'
            )}
          >
            <Delete className="size-5" />
          </button>
        </div>

        <div className="mt-2 pb-0.5" aria-hidden="true">
          <div className="mx-auto h-1 w-32 rounded-full bg-slate-900/80" />
        </div>
      </div>
    );
  }

  const row1 = symbols ? NUM_SYM_1 : ROW_1;
  const row2 = symbols ? NUM_SYM_2 : ROW_2;
  const row3 = symbols ? NUM_SYM_3 : ROW_3;

  const handleTapLetter = (raw: string) => {
    const output = !symbols && shifted ? raw.toUpperCase() : raw;
    onKeyChar(output);
    if (shifted) {
      setShifted(false);
    }
  };

  return (
    <div
      onPointerDown={preventFocusLoss}
      onMouseDown={preventFocusLoss}
      className="animate-kb-slide relative z-40 shrink-0 border-t border-slate-300/70 bg-[#D1D5DB] px-1.5 pb-1.5 pt-2 select-none"
      aria-label={isEn ? 'iOS Keyboard' : 'Bàn phím iOS'}
    >
      {/* Hàng 1 */}
      <div className="grid grid-cols-10 gap-[5px]">
        {row1.map((k) => {
          const label = !symbols && shifted ? k.toUpperCase() : k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => handleTapLetter(k)}
              className={cn(
                'flex h-[40px] items-center justify-center rounded-[6px] text-[18px] font-normal text-slate-950 shadow-[0_1px_0_rgba(15,23,42,0.32)] transition-transform duration-75 active:bg-slate-200 cursor-pointer',
                isPressed(k) ? 'scale-95 bg-slate-200' : 'bg-white'
              )}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Hàng 2 */}
      <div className={cn('mt-[9px] flex justify-center gap-[5px]', !symbols && 'px-4')}>
        {row2.map((k) => {
          const label = !symbols && shifted ? k.toUpperCase() : k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => handleTapLetter(k)}
              className={cn(
                'flex h-[40px] flex-1 items-center justify-center rounded-[6px] text-[18px] font-normal text-slate-950 shadow-[0_1px_0_rgba(15,23,42,0.32)] transition-transform duration-75 active:bg-slate-200 cursor-pointer',
                isPressed(k) ? 'scale-95 bg-slate-200' : 'bg-white'
              )}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Hàng 3: Shift / Keys / Backspace */}
      <div className="mt-[9px] flex items-center gap-[5px]">
        {symbols ? (
          <button
            type="button"
            onClick={() => setSymbols(false)}
            className="flex h-[40px] w-11 shrink-0 items-center justify-center rounded-[6px] bg-[#AEB4BE] text-[12px] font-semibold text-slate-900 shadow-[0_1px_0_rgba(15,23,42,0.22)] active:bg-slate-400 cursor-pointer"
          >
            ABC
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShifted((prev) => !prev)}
            aria-label="Shift"
            className={cn(
              'flex h-[40px] w-11 shrink-0 items-center justify-center rounded-[6px] shadow-[0_1px_0_rgba(15,23,42,0.22)] transition-transform duration-75 cursor-pointer',
              shifted || isPressed('SHIFT')
                ? 'bg-white text-slate-950'
                : 'bg-[#AEB4BE] text-slate-900',
              isPressed('SHIFT') && 'scale-95'
            )}
          >
            <ArrowUp className={cn('size-4.5', (shifted || isPressed('SHIFT')) && 'fill-slate-900')} />
          </button>
        )}

        <div className="flex flex-1 justify-center gap-[5px]">
          {row3.map((k) => {
            const label = !symbols && shifted ? k.toUpperCase() : k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => handleTapLetter(k)}
                className={cn(
                  'flex h-[40px] flex-1 items-center justify-center rounded-[6px] text-[18px] font-normal text-slate-950 shadow-[0_1px_0_rgba(15,23,42,0.32)] transition-transform duration-75 active:bg-slate-200 cursor-pointer',
                  isPressed(k) ? 'scale-95 bg-slate-200' : 'bg-white'
                )}
              >
                {label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onBackspace}
          aria-label="Xóa ký tự"
          className={cn(
            'flex h-[40px] w-11 shrink-0 items-center justify-center rounded-[6px] text-slate-900 shadow-[0_1px_0_rgba(15,23,42,0.22)] transition-transform duration-75 active:bg-slate-400 cursor-pointer',
            isPressed('BACKSPACE') ? 'scale-95 bg-slate-400' : 'bg-[#AEB4BE]'
          )}
        >
          <Delete className="size-4.5" />
        </button>
      </div>

      {/* Hàng 4: 123 / Emoji / Space / Nhập */}
      <div className="mt-[9px] flex items-center gap-[5px]">
        <button
          type="button"
          onClick={() => setSymbols((prev) => !prev)}
          className="flex h-[40px] w-11 shrink-0 items-center justify-center rounded-[6px] bg-[#AEB4BE] text-[13px] font-medium text-slate-900 shadow-[0_1px_0_rgba(15,23,42,0.22)] active:bg-slate-400 cursor-pointer"
        >
          {symbols ? 'ABC' : '123'}
        </button>

        <button
          type="button"
          onClick={() => onKeyChar('😊')}
          aria-label="Biểu tượng cảm xúc"
          className="flex h-[40px] w-10 shrink-0 items-center justify-center rounded-[6px] bg-[#AEB4BE] text-slate-900 shadow-[0_1px_0_rgba(15,23,42,0.22)] active:bg-slate-400 cursor-pointer"
        >
          <Smile className="size-4.5" />
        </button>

        <button
          type="button"
          onClick={() => onKeyChar(' ')}
          className={cn(
            'flex h-[40px] flex-1 items-center justify-center rounded-[6px] text-[13px] font-normal text-slate-900 shadow-[0_1px_0_rgba(15,23,42,0.32)] transition-transform duration-75 active:bg-slate-200 cursor-pointer',
            isPressed('SPACE') ? 'scale-95 bg-slate-200' : 'bg-white'
          )}
        >
          {isEn ? 'space' : 'dấu cách'}
        </button>

        <button
          type="button"
          onClick={onEnter}
          className={cn(
            'flex h-[40px] w-20 shrink-0 items-center justify-center rounded-[6px] text-[13px] font-semibold text-slate-900 shadow-[0_1px_0_rgba(15,23,42,0.22)] transition-transform duration-75 active:bg-slate-400 cursor-pointer',
            isPressed('ENTER') ? 'scale-95 bg-slate-400' : 'bg-[#AEB4BE]'
          )}
        >
          {enterLabel ?? (isEn ? 'Done' : 'Nhập')}
        </button>
      </div>

      {/* Hàng 5: Globe (VI/EN) / Hide / Mic + Home Indicator */}
      <div className="mt-2.5 flex items-center justify-between px-4 pb-1">
        <button
          type="button"
          onClick={onToggleLang}
          title={isEn ? 'Switch VI / EN' : 'Đổi ngôn ngữ Việt / Anh'}
          aria-label={isEn ? 'Switch language' : 'Đổi ngôn ngữ'}
          className="flex items-center gap-1 rounded-full px-1.5 py-0.5 text-slate-700 hover:bg-black/5 cursor-pointer"
        >
          <Globe className="size-5" />
          <span className="text-[10px] font-bold uppercase">{lang}</span>
        </button>

        <button
          type="button"
          onClick={onDismiss}
          title={isEn ? 'Hide keyboard' : 'Ẩn bàn phím'}
          aria-label={isEn ? 'Hide keyboard' : 'Ẩn bàn phím'}
          className="flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 hover:bg-black/5 cursor-pointer"
        >
          <ChevronDown className="size-4" />
        </button>

        <button
          type="button"
          onClick={onMicAction ?? onDismiss}
          aria-label={isEn ? 'Voice input' : 'Nhập giọng nói'}
          className="flex items-center justify-center rounded-full p-1 text-slate-700 hover:bg-black/5 cursor-pointer"
        >
          <Mic className="size-5" />
        </button>
      </div>

      <div className="mt-1 pb-0.5" aria-hidden="true">
        <div className="mx-auto h-1 w-32 rounded-full bg-slate-900/80" />
      </div>
    </div>
  );
}
