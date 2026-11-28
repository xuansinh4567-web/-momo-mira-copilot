-- MoMo MIRA Initial Schema (SRS v1.0 Section 6 + Realtime Publication)

create table if not exists public.personas (
  id text primary key check (id in ('minh_sv', 'lan_tieuthuong', 'hoang_vp')),
  full_name text not null,
  phone text not null,
  age integer not null check (age > 0),
  occupation text not null,
  avatar text not null,
  wallet_balance bigint not null check (wallet_balance >= 0),
  held_balance bigint not null default 0 check (held_balance >= 0),
  avg_tx_amount bigint not null check (avg_tx_amount >= 0),
  max_historical_tx bigint not null check (max_historical_tx >= 0),
  historical_tx_count integer not null default 0 check (historical_tx_count >= 0),
  active_hours_range text not null,
  weekly_tx_count integer not null default 0,
  trusted_contacts jsonb not null default '[]'::jsonb,
  adaptive_verified_whitelist jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.budgets (
  id text primary key,
  persona_id text not null references public.personas(id) on delete cascade,
  category text not null,
  monthly_limit bigint not null check (monthly_limit > 0),
  current_spent bigint not null default 0 check (current_spent >= 0)
);

create index if not exists idx_budgets_persona on public.budgets(persona_id);

create table if not exists public.mule_account_intel (
  account_number text primary key,
  account_holder_name text not null,
  bank_or_wallet_name text not null,
  risk_status text not null check (risk_status in ('CLEAN', 'SUSPECTED_MULE', 'BLACKLISTED')),
  recent_incoming_victim_count integer not null default 0 check (recent_incoming_victim_count >= 0),
  reported_scam_type text,
  notes text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists public.transactions (
  id text primary key,
  persona_id text not null references public.personas(id) on delete cascade,
  recipient_name text not null,
  recipient_account text not null,
  bank_or_wallet_name text,
  amount bigint not null check (amount > 0),
  category text not null,
  message text not null default '',
  is_in_call boolean not null default false,
  is_off_hours boolean not null default false,
  pillar_scores jsonb not null,
  action_tier text not null check (action_tier in ('SAFE', 'NOTICE', 'WAKE_UP_PROMPT', 'CRITICAL_ESCROW_HOLD', 'BLOCKED_BLACKLIST')),
  status text not null check (status in ('COMPLETED', 'CANCELLED_BY_USER', 'PENDING_HOLD', 'BLOCKED_REFUNDED', 'APPROVED_BY_OPS', 'BLOCKED_BLACKLIST')),
  created_at timestamptz not null default now()
);

create index if not exists idx_transactions_persona_created on public.transactions(persona_id, created_at desc);

create table if not exists public.risk_cases (
  id text primary key,
  transaction_id text references public.transactions(id) on delete set null,
  persona_id text not null references public.personas(id) on delete cascade,
  case_type text not null check (case_type in ('TRANSACTION_HOLD', 'PHISHING_REPORT')),
  risk_score integer not null check (risk_score between 0 and 100),
  risk_level text not null check (risk_level in ('HIGH', 'CRITICAL')),
  scam_pattern_code text not null,
  scam_pattern_name text not null,
  confidence_percent integer not null check (confidence_percent between 0 and 100),
  risk_flags jsonb not null default '[]'::jsonb,
  wake_up_questions jsonb not null default '[]'::jsonb,
  user_answers jsonb,
  ops_summary_lines jsonb not null,
  mule_intel_snapshot jsonb,
  amount_vnd bigint not null default 0 check (amount_vnd >= 0),
  ops_decision text not null check (ops_decision in ('WAITING', 'APPROVED', 'BLOCKED_AND_REFUNDED', 'BLACKLISTED')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists idx_risk_cases_decision on public.risk_cases(ops_decision, created_at desc);

create table if not exists public.audit_logs (
  id text primary key,
  case_id text not null references public.risk_cases(id) on delete cascade,
  actor text not null check (actor in ('MIRA_AI', 'FRAUD_OPS_SPECIALIST', 'USER')),
  action text not null,
  previous_state text not null,
  new_state text not null,
  reason text not null default '',
  timestamp timestamptz not null default now()
);

create index if not exists idx_audit_logs_case on public.audit_logs(case_id, timestamp desc);

-- Enable Supabase Realtime for synchronized Split-Screen updates
alter publication supabase_realtime add table public.personas;
alter publication supabase_realtime add table public.transactions;
alter publication supabase_realtime add table public.risk_cases;
alter publication supabase_realtime add table public.mule_account_intel;
