-- ============================================================================
-- MoMo MIRA — Supabase PostgreSQL Schema & Realtime Setup
-- Chạy file này trong Supabase SQL Editor để tạo bảng và bật Realtime Sync
-- cho bản triển khai Online trên Vercel (giải quyết Serverless stateless).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.personas (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  short_label TEXT NOT NULL,
  age INTEGER NOT NULL,
  occupation TEXT NOT NULL,
  avatar_emoji TEXT NOT NULL DEFAULT '👤',
  wallet_balance BIGINT NOT NULL CHECK (wallet_balance >= 0),
  held_balance BIGINT NOT NULL DEFAULT 0 CHECK (held_balance >= 0),
  avg_tx_amount INTEGER NOT NULL,
  max_historical_tx INTEGER NOT NULL,
  active_hours_range TEXT NOT NULL,
  weekly_tx_count INTEGER NOT NULL,
  typical_categories JSONB NOT NULL DEFAULT '[]'::jsonb,
  trusted_contacts JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.budgets (
  id TEXT PRIMARY KEY,
  persona_id TEXT NOT NULL REFERENCES public.personas(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  monthly_limit BIGINT NOT NULL CHECK (monthly_limit > 0),
  current_spent BIGINT NOT NULL DEFAULT 0 CHECK (current_spent >= 0)
);

CREATE TABLE IF NOT EXISTS public.mule_accounts (
  account_number TEXT PRIMARY KEY,
  account_holder_name TEXT NOT NULL,
  bank_or_wallet_name TEXT NOT NULL,
  risk_status TEXT NOT NULL CHECK (risk_status IN ('CLEAN', 'SUSPECTED_MULE', 'BLACKLISTED')),
  recent_incoming_victim_count INTEGER NOT NULL DEFAULT 0,
  total_flagged_amount_1h BIGINT NOT NULL DEFAULT 0,
  reported_scam_type TEXT,
  notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.transactions (
  id TEXT PRIMARY KEY,
  persona_id TEXT NOT NULL REFERENCES public.personas(id) ON DELETE CASCADE,
  recipient_name TEXT NOT NULL,
  recipient_account TEXT NOT NULL,
  amount BIGINT NOT NULL CHECK (amount > 0),
  category TEXT NOT NULL DEFAULT 'Chuyển tiền',
  message TEXT NOT NULL DEFAULT '',
  is_in_call BOOLEAN NOT NULL DEFAULT FALSE,
  is_off_hours BOOLEAN NOT NULL DEFAULT FALSE,
  pillar_scores JSONB NOT NULL,
  action_tier TEXT NOT NULL,
  status TEXT NOT NULL CHECK (
    status IN (
      'COMPLETED',
      'CANCELLED_BY_USER',
      'PENDING_HOLD',
      'BLOCKED_REFUNDED',
      'APPROVED_BY_OPS',
      'BLOCKED_BLACKLIST'
    )
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.risk_cases (
  id TEXT PRIMARY KEY,
  transaction_id TEXT REFERENCES public.transactions(id) ON DELETE SET NULL,
  persona_id TEXT NOT NULL REFERENCES public.personas(id) ON DELETE CASCADE,
  persona_name TEXT NOT NULL,
  case_type TEXT NOT NULL CHECK (case_type IN ('TRANSACTION_HOLD', 'PHISHING_REPORT')),
  risk_score INTEGER NOT NULL CHECK (risk_score >= 0 AND risk_score <= 100),
  risk_level TEXT NOT NULL CHECK (risk_level IN ('HIGH', 'CRITICAL')),
  scam_pattern_code TEXT NOT NULL,
  scam_pattern_name TEXT NOT NULL,
  confidence_percent INTEGER NOT NULL DEFAULT 90,
  pillar_scores JSONB NOT NULL,
  user_intervention JSONB NOT NULL,
  user_answers JSONB,
  ops_summary_lines JSONB NOT NULL,
  mule_intel_snapshot JSONB,
  phishing_snapshot JSONB,
  amount BIGINT NOT NULL DEFAULT 0,
  recipient_account TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  ops_decision TEXT NOT NULL DEFAULT 'WAITING' CHECK (
    ops_decision IN ('WAITING', 'APPROVED', 'BLOCKED_AND_REFUNDED', 'BLACKLISTED')
  ),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  case_id TEXT NOT NULL REFERENCES public.risk_cases(id) ON DELETE CASCADE,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  previous_state TEXT NOT NULL,
  new_state TEXT NOT NULL,
  reason TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Bật Supabase Realtime cho đồng bộ tức thì 2 chiều giữa App MoMo & MIRA Guard Workspace
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'risk_cases'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.risk_cases;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'transactions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'personas'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.personas;
  END IF;
END $$;
