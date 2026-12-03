import { WalletState } from '@/types/wallet';
import { createDefaultWalletState } from '@/data/mock-wallet';

const WALLET_STORAGE_KEY = 'momo_wallet_simulator_state_v1';
export const WALLET_SYNC_CHANNEL = 'momo_wallet_sync_v1';

export function broadcastWalletState(state: WalletState): void {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return;
  try {
    const channel = new BroadcastChannel(WALLET_SYNC_CHANNEL);
    channel.postMessage({ type: 'WALLET_STATE_UPDATED', state });
    channel.close();
  } catch {
    // Bỏ qua nếu trình duyệt hạn chế BroadcastChannel
  }
}

export function subscribeWalletSync(onUpdate: (state: WalletState) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  let channel: BroadcastChannel | null = null;
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel(WALLET_SYNC_CHANNEL);
      channel.onmessage = (event: MessageEvent<{ type?: string; state?: WalletState }>) => {
        if (event.data?.type === 'WALLET_STATE_UPDATED' && event.data.state) {
          onUpdate(hydrateWalletDefaults(event.data.state));
        }
      };
    } catch {
      channel = null;
    }
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === WALLET_STORAGE_KEY && event.newValue) {
      try {
        onUpdate(hydrateWalletDefaults(JSON.parse(event.newValue) as WalletState));
      } catch {
        // Ignore malformed storage payload
      }
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    channel?.close();
    window.removeEventListener('storage', onStorage);
  };
}

function hydrateWalletDefaults(parsed: WalletState): WalletState {
  const defaults = createDefaultWalletState();
  return {
    ...defaults,
    ...parsed,
    phone_contacts: Array.isArray(parsed.phone_contacts)
      ? parsed.phone_contacts
      : defaults.phone_contacts,
    contacts_permission_status: parsed.contacts_permission_status ?? defaults.contacts_permission_status,
  };
}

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
    return hydrateWalletDefaults(JSON.parse(raw) as WalletState);
  } catch {
    return createDefaultWalletState();
  }
}

export function saveWalletState(state: WalletState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify(state));
    broadcastWalletState(state);
  } catch {
    // Bỏ qua lỗi quota localStorage trong môi trường hạn chế
  }
}

export function resetWalletState(): WalletState {
  const fresh = createDefaultWalletState();
  saveWalletState(fresh);
  return fresh;
}
