import { createDefaultWalletState } from '@/data/mock-wallet';
import { WalletState } from '@/types/wallet';

class ServerWalletMirror {
  private state: WalletState = createDefaultWalletState();

  getState(): WalletState {
    return {
      ...this.state,
      profile: { ...this.state.profile },
      linked_banks: [...this.state.linked_banks],
      recent_contacts: [...this.state.recent_contacts],
      phone_contacts: [...(this.state.phone_contacts ?? [])],
      transactions: [...this.state.transactions],
    };
  }

  updateFromAdmin(patch: {
    wallet_balance?: number;
    lucky_bag_balance?: number;
    momo_xu?: number;
    verified_ekyc?: boolean;
    tier_label?: string;
    full_name?: string;
  }): WalletState {
    this.state = {
      ...this.state,
      wallet_balance:
        typeof patch.wallet_balance === 'number' && Number.isFinite(patch.wallet_balance)
          ? Math.max(0, Math.round(patch.wallet_balance))
          : this.state.wallet_balance,
      lucky_bag_balance:
        typeof patch.lucky_bag_balance === 'number' && Number.isFinite(patch.lucky_bag_balance)
          ? Math.max(0, Math.round(patch.lucky_bag_balance))
          : this.state.lucky_bag_balance,
      momo_xu:
        typeof patch.momo_xu === 'number' && Number.isFinite(patch.momo_xu)
          ? Math.max(0, Math.round(patch.momo_xu))
          : this.state.momo_xu,
      profile: {
        ...this.state.profile,
        verified_ekyc:
          typeof patch.verified_ekyc === 'boolean'
            ? patch.verified_ekyc
            : this.state.profile.verified_ekyc,
        tier_label:
          typeof patch.tier_label === 'string' && patch.tier_label.trim()
            ? patch.tier_label.trim()
            : this.state.profile.tier_label,
        full_name:
          typeof patch.full_name === 'string' && patch.full_name.trim()
            ? patch.full_name.trim()
            : this.state.profile.full_name,
      },
    };
    return this.getState();
  }

  syncFromClient(clientState: Partial<WalletState>): WalletState {
    if (typeof clientState.wallet_balance === 'number') {
      this.state.wallet_balance = clientState.wallet_balance;
    }
    if (typeof clientState.lucky_bag_balance === 'number') {
      this.state.lucky_bag_balance = clientState.lucky_bag_balance;
    }
    if (typeof clientState.momo_xu === 'number') {
      this.state.momo_xu = clientState.momo_xu;
    }
    if (clientState.profile) {
      this.state.profile = { ...this.state.profile, ...clientState.profile };
    }
    if (Array.isArray(clientState.transactions)) {
      this.state.transactions = clientState.transactions;
    }
    return this.getState();
  }
}

const globalForWallet = globalThis as typeof globalThis & {
  __miraWalletMirror?: ServerWalletMirror;
};

export const walletMirror =
  globalForWallet.__miraWalletMirror ?? (globalForWallet.__miraWalletMirror = new ServerWalletMirror());
