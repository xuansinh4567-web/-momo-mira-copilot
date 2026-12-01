import { V2ActionTier } from './mira';

export type AppLang = 'vi' | 'en';
export type WalletTab = 'home' | 'offers' | 'history' | 'profile';

export type ActiveFlowModal =
  | null
  | { type: 'topup' }
  | { type: 'withdraw' }
  | {
      type: 'transfer';
      mode?: 'momo' | 'bank';
      initialStep?: 'input' | 'confirm';
      prefillRecipient?: RecentContact & { amount?: number; note?: string };
    }
  | { type: 'bill'; presetCategory?: 'electricity' | 'water' | 'mobile' }
  | { type: 'qr' }
  | { type: 'lucky_bag' }
  | { type: 'receipt'; txId: string };

export interface LinkedBank {
  id: string;
  bank_name: string;
  short_name: string;
  masked_account: string;
  accent_color: string;
  is_default: boolean;
}

export interface RecentContact {
  id: string;
  name: string;
  phone_or_account: string;
  channel: 'Ví MoMo' | 'Ngân hàng';
  bank_name?: string;
  avatar_bg: string;
  initials: string;
}

export type WalletTxDirection = 'in' | 'out';

export type WalletTxCategory =
  | 'Nạp tiền'
  | 'Rút tiền'
  | 'Chuyển tiền'
  | 'Nhận tiền'
  | 'Hóa đơn'
  | 'Nạp ĐT'
  | 'Thanh toán QR'
  | 'Túi Thần Tài';

export type WalletTxStatus = 'Thành công' | 'Bị chặn';

export interface WalletTransaction {
  id: string;
  title: string;
  counterparty: string;
  counterparty_account: string;
  official_holder_name?: string;
  direction: WalletTxDirection;
  category: WalletTxCategory;
  amount: number;
  fee: number;
  discount_applied?: number;
  note: string;
  source_label: string;
  status: WalletTxStatus;
  created_at: string;
  risk_score?: number;
  action_tier?: V2ActionTier;
  risk_flags?: string[];
}

export interface ServiceBill {
  id: string;
  provider_name: string;
  customer_code: string;
  customer_name: string;
  period_label: string;
  amount: number;
  category: 'electricity' | 'water';
  paid: boolean;
}

export interface VoucherItem {
  id: string;
  title: string;
  description: string;
  discount_amount: number;
  min_spend: number;
  applicable_for: 'bill' | 'qr' | 'all';
  expires_label: string;
  used: boolean;
  brand?: string;
}

export interface WalletUserProfile {
  id: string;
  full_name: string;
  phone: string;
  verified_ekyc: boolean;
  tier_label: string;
}

export interface WalletState {
  profile: WalletUserProfile;
  wallet_balance: number;
  lucky_bag_balance: number;
  momo_xu?: number;
  daily_checkin_claimed?: boolean;
  linked_banks: LinkedBank[];
  recent_contacts: RecentContact[];
  /** Danh sách khóa tin cậy `<BANK_OR_MOMO>:<ACCOUNT_NUMBER>` của người dùng */
  trusted_keys?: string[];
  /** Bộ đếm báo cáo lừa đảo từ cộng đồng (Automated AI Crowd-Immunity) */
  community_scam_reports?: Record<string, number>;
  transactions: WalletTransaction[];
  pending_bills: ServiceBill[];
  vouchers: VoucherItem[];
}
