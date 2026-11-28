import { WalletState } from '@/types/wallet';
import { createDefaultWalletState } from '@/data/mock-wallet';

const WALLET_STORAGE_KEY = 'momo_wallet_simulator_state_v1';

export function loadWalletState(): WalletState {
  if (typeof window === 'undefined') {
    return createDefaultWalletState();
  }
  try {
    const raw = window.localStorage.getItem(WALLET_STORAGE_KEY);
    if (!raw) {
      const initial = createDefaultWalletState();
      window.localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as WalletState;
  } catch {
    return createDefaultWalletState();
  }
}

export function saveWalletState(state: WalletState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Bỏ qua lỗi quota localStorage trong môi trường hạn chế
  }
}

export function resetWalletState(): WalletState {
  const fresh = createDefaultWalletState();
  saveWalletState(fresh);
  return fresh;
}
