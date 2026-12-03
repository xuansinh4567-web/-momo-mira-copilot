import { createDefaultWalletState } from '@/data/mock-wallet';
import { WalletState } from '@/types/wallet';

class WalletAdminStore {
  private wallet: WalletState;
  private updatedAt: string;

  constructor() {
    this.wallet = createDefaultWalletState();
    this.updatedAt = new Date().toISOString();
  }

  getWallet(): { wallet: WalletState; updatedAt: string } {
    return {
      wallet: structuredClone(this.wallet),
      updatedAt: this.updatedAt,
    };
  }

  syncFromClient(wallet: WalletState): { wallet: WalletState; updatedAt: string } {
    this.wallet = structuredClone(wallet);
    this.updatedAt = new Date().toISOString();
    return this.getWallet();
  }

  updateWallet(patch: {
    wallet_balance?: number;
    lucky_bag_balance?: number;
    momo_xu?: number;
    verified_ekyc?: boolean;
    tier_label?: string;
    full_name?: string;
  }): { wallet: WalletState; updatedAt: string } {
    if (typeof patch.wallet_balance === 'number' && Number.isFinite(patch.wallet_balance) && patch.wallet_balance >= 0) {
      this.wallet.wallet_balance = Math.round(patch.wallet_balance);
    }
    if (typeof patch.lucky_bag_balance === 'number' && Number.isFinite(patch.lucky_bag_balance) && patch.lucky_bag_balance >= 0) {
      this.wallet.lucky_bag_balance = Math.round(patch.lucky_bag_balance);
    }
    if (typeof patch.momo_xu === 'number' && Number.isFinite(patch.momo_xu) && patch.momo_xu >= 0) {
      this.wallet.momo_xu = Math.round(patch.momo_xu);
    }
    if (typeof patch.verified_ekyc === 'boolean') {
      this.wallet.profile.verified_ekyc = patch.verified_ekyc;
    }
    if (typeof patch.tier_label === 'string' && patch.tier_label.trim()) {
      this.wallet.profile.tier_label = patch.tier_label.trim();
    }
    if (typeof patch.full_name === 'string' && patch.full_name.trim()) {
      this.wallet.profile.full_name = patch.full_name.trim();
    }
    this.updatedAt = new Date().toISOString();
    return this.getWallet();
  }
}

export const walletAdminStore = new WalletAdminStore();
