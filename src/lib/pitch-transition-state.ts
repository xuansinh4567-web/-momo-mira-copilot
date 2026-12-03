let skipPitchIntroUntil = 0;

/**
 * Đánh dấu lần quay về trang Pitch (`/`) từ chuyển cảnh nội bộ (`/app`),
 * dùng mốc thời gian ngắn để an toàn trước StrictMode remount trên client.
 */
export function markReturnToPitchTransition(): void {
  if (typeof window === 'undefined') return;
  skipPitchIntroUntil = Date.now() + 3500;
}

export function shouldSkipPitchIntro(): boolean {
  if (typeof window === 'undefined') return false;
  return Date.now() < skipPitchIntroUntil;
}
