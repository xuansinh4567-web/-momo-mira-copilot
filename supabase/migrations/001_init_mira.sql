-- MoMo MIRA V2.2 — Automated Receiver-Centric & Impersonation Anti-Fraud Schema
-- Pure End-User Protection + Automated Backend AI Crowd-Immunity (No Manual Fraud Ops Hold Queue)

create extension if not exists "pgcrypto";

-- 1. Kho tình báo tài khoản thụ hưởng (On-Us MoMo Ledger + Off-Us NAPAS Inquiry & SIMO Intel)
create table if not exists public.recipient_intel (
  recipient_key text primary key, -- Format: <BANK_OR_MOMO>:<ACCOUNT_NUMBER>
  bank_or_wallet_code text not null,
  account_number text not null,
  official_holder_name text not null,
  account_holder_type text not null default 'INDIVIDUAL'
    check (account_holder_type in ('INDIVIDUAL', 'CORPORATE_MERCHANT')),
  is_verified_merchant boolean not null default false,
  external_intel_status text not null default 'CLEAN'
    check (external_intel_status in ('CLEAN', 'SIMO_WATCHLIST', 'SIMO_BLACKLIST')),
  momo_tenure_or_first_seen_days integer not null default 0,
  momo_fan_in_60m integer not null default 0,
  on_us_cashout_ratio_15m numeric(5,4),
  off_us_60m_volume_vnd bigint,
  active_scam_reports integer not null default 0,
  scam_archetype_hint text,
  updated_at timestamptz not null default now()
);

-- 2. Nhật ký giao dịch và quyết định bảo vệ người dùng theo thời gian thực
create table if not exists public.mira_Protected_transactions (
  id text primary key,
  sender_user_id text not null,
  sender_full_name text not null,
  channel_type text not null check (channel_type in ('MOMO_ON_US', 'NAPAS_OFF_US')),
  bank_or_wallet_code text not null,
  recipient_account text not null,
  official_holder_name text not null,
  claimed_recipient_label text not null default '',
  amount_vnd bigint not null check (amount_vnd >= 0),
  message text not null default '',
  risk_score integer not null check (risk_score between 0 and 100),
  action_tier text not null check (
    action_tier in (
      'ALLOW_SMOOTHLY',
      'CAUTION_BANNER',
      'WARN_USER',
      'CRITICAL_COOLING_OFF',
      'BLOCKED_BLACKLIST'
    )
  ),
  reason_codes jsonb not null default '[]'::jsonb,
  final_status text not null check (final_status in ('COMPLETED', 'CANCELLED_BY_USER', 'BLOCKED_BLACKLIST')),
  created_at timestamptz not null default now()
);

-- 3. Báo cáo lừa đảo tự động từ cộng đồng (Automated AI Crowd-Immunity)
create table if not exists public.scam_reports (
  id text primary key,
  reporter_user_id text not null,
  recipient_key text not null,
  bank_or_wallet_code text not null,
  account_number text not null,
  official_holder_name text not null,
  claimed_label text not null default '',
  amount_vnd bigint not null default 0,
  risk_score integer not null default 0,
  reason_codes jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter publication supabase_realtime add table public.recipient_intel;
alter publication supabase_realtime add table public.scam_reports;
