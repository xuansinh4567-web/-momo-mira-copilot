'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Wallet,
} from 'lucide-react';
import type { AdminIntelView, AdminWalletView } from '@/lib/admin/auth';
import {
  broadcastWalletState,
  loadWalletState,
  saveWalletState,
  subscribeWalletSync,
} from '@/lib/wallet-storage';
import { cn } from '@/lib/utils';
import type { AccountHolderType, ExternalIntelStatus } from '@/types/mira';
import type {
  AuditEvent,
  BlacklistEntry,
  MiraRole,
  TraceContext,
  WhitelistEntry,
} from '@/types/mira-security';

type AdminTab = 'intel' | 'wallet' | 'lists' | 'audit';

interface SessionState {
  authenticated: boolean;
  role: MiraRole;
  capabilities: Record<string, boolean>;
}

const ROLE_LABELS: Record<MiraRole, { title: string; badge: string; desc: string }> = {
  security_admin: {
    title: 'Security Admin',
    badge: 'bg-rose-500/20 text-rose-300 ring-rose-400/40',
    desc: 'Toàn quyền: xem/sửa tuổi TK, số dư ví, Blacklist/Whitelist, Audit Log',
  },
  risk_analyst: {
    title: 'Risk Analyst',
    badge: 'bg-amber-500/20 text-amber-300 ring-amber-400/40',
    desc: 'Xem chỉ số ẩn, sửa Intel, duyệt báo cáo & Blacklist; không sửa số dư ví',
  },
  support_agent: {
    title: 'Support Agent',
    badge: 'bg-sky-500/20 text-sky-300 ring-sky-400/40',
    desc: 'Chỉ xem cơ bản: ẩn số dư & chỉ số nhạy cảm, không được chỉnh sửa',
  },
  wallet_user: { title: 'Wallet User', badge: '', desc: '' },
  mira_bot: { title: 'MIRA Bot', badge: '', desc: '' },
  risk_engine: { title: 'Risk Engine', badge: '', desc: '' },
  evaluation_runner: { title: 'Eval Runner', badge: '', desc: '' },
  audit_reader: { title: 'Audit Reader', badge: '', desc: '' },
  service_admin: { title: 'Service Admin', badge: '', desc: '' },
};

const STATUS_BADGE: Record<ExternalIntelStatus, string> = {
  CLEAN: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/30',
  SIMO_WATCHLIST: 'bg-amber-500/15 text-amber-300 ring-amber-400/30',
  SIMO_BLACKLIST: 'bg-rose-500/15 text-rose-300 ring-rose-400/30',
};

function formatVnd(amount: number | null): string {
  if (amount === null) return '•••,••• đ';
  return `${amount.toLocaleString('vi-VN')} đ`;
}

function formatAccountAge(days: number | null): string {
  if (days === null) return '—';
  if (days < 365) return `${days} ngày`;
  const years = Math.floor(days / 365);
  return `${years} tuổi`;
}

export function AdminConsole() {
  const [session, setSession] = useState<SessionState | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [passcode, setPasscode] = useState('');
  const [loginRole, setLoginRole] = useState<MiraRole>('security_admin');
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('intel');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Data states
  const [intelList, setIntelList] = useState<AdminIntelView[]>([]);
  const [blacklist, setBlacklist] = useState<BlacklistEntry[]>([]);
  const [whitelist, setWhitelist] = useState<WhitelistEntry[]>([]);
  const [scamReports, setScamReports] = useState<AdminIntelView[]>([]);
  const [walletView, setWalletView] = useState<AdminWalletView | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditEvent[]>([]);
  const [traces, setTraces] = useState<TraceContext[]>([]);
  const [auditDenied, setAuditDenied] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Filters & Edit states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ExternalIntelStatus>('ALL');
  const [editingIntel, setEditingIntel] = useState<{
    bank_or_wallet_code: string;
    account_number: string;
    official_holder_name: string;
    account_holder_type: AccountHolderType;
    is_verified_merchant: boolean;
    external_intel_status: ExternalIntelStatus;
    momo_tenure_or_first_seen_days: number;
    momo_fan_in_60m: number;
    on_us_cashout_ratio_15m: string;
    off_us_60m_volume_vnd: string;
    scam_archetype_hint: string;
  } | null>(null);

  // Wallet form
  const [walletForm, setWalletForm] = useState({
    wallet_balance: 0,
    lucky_bag_balance: 0,
    momo_xu: 0,
    verified_ekyc: true,
    tier_label: '',
  });

  // Blacklist / Whitelist quick add
  const [newBlacklist, setNewBlacklist] = useState({ bank: 'MBBANK', account: '', reason: '' });
  const [newWhitelist, setNewWhitelist] = useState({ bank: 'MOMO', account: '' });

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => setToast(null), 4000);
  };

  const fetchAllData = useCallback(async (caps: Record<string, boolean>) => {
    setLoadingData(true);
    try {
      const [intelRes, walletRes] = await Promise.all([
        fetch('/api/admin/intel', { cache: 'no-store' }),
        fetch('/api/admin/wallet', { cache: 'no-store' }),
      ]);

      if (intelRes.ok) {
        const data = await intelRes.json();
        setIntelList(data.intel ?? []);
        setBlacklist(data.blacklist ?? []);
        setWhitelist(data.whitelist ?? []);
        setScamReports(data.scamReports ?? []);
      }

      const localWallet = loadWalletState();
      const syncRes = await fetch('/api/admin/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wallet_balance: localWallet.wallet_balance,
          lucky_bag_balance: localWallet.lucky_bag_balance,
          momo_xu: localWallet.momo_xu,
          profile: localWallet.profile,
          transactions: localWallet.transactions,
        }),
      });

      const wResToUse = syncRes.ok ? syncRes : walletRes;
      if (wResToUse.ok) {
        const wData = await wResToUse.json();
        const w = wData.wallet as AdminWalletView;
        setWalletView(w);
        if (!w.masked) {
          setWalletForm({
            wallet_balance: w.wallet_balance ?? 0,
            lucky_bag_balance: w.lucky_bag_balance ?? 0,
            momo_xu: w.momo_xu ?? 0,
            verified_ekyc: w.profile.verified_ekyc,
            tier_label: w.profile.tier_label,
          });
        }
      }

      if (caps['audit:read']) {
        const auditRes = await fetch('/api/admin/audit', { cache: 'no-store' });
        if (auditRes.ok) {
          const aData = await auditRes.json();
          setAuditLogs(aData.auditLogs ?? []);
          setTraces(aData.traces ?? []);
          setAuditDenied(null);
        } else {
          const err = await auditRes.json();
          setAuditDenied(err.error ?? 'Không có quyền xem Audit Log.');
        }
      } else {
        setAuditLogs([]);
        setTraces([]);
        setAuditDenied('Vai trò hiện tại không có quyền audit:read.');
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  const checkSession = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/session', { cache: 'no-store' });
      const data = await res.json();
      if (data.authenticated) {
        const nextSession: SessionState = {
          authenticated: true,
          role: data.role,
          capabilities: data.capabilities ?? {},
        };
        setSession(nextSession);
        await fetchAllData(nextSession.capabilities);
      } else {
        setSession(null);
      }
    } finally {
      setCheckingSession(false);
    }
  }, [fetchAllData]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void checkSession();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [checkSession]);

  useEffect(() => {
    if (!session) return;
    return subscribeWalletSync((nextWallet) => {
      void fetch('/api/admin/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wallet_balance: nextWallet.wallet_balance,
          lucky_bag_balance: nextWallet.lucky_bag_balance,
          momo_xu: nextWallet.momo_xu,
          profile: nextWallet.profile,
          transactions: nextWallet.transactions,
        }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.wallet) {
            const w = data.wallet as AdminWalletView;
            setWalletView(w);
            if (!w.masked) {
              setWalletForm({
                wallet_balance: w.wallet_balance ?? 0,
                lucky_bag_balance: w.lucky_bag_balance ?? 0,
                momo_xu: w.momo_xu ?? 0,
                verified_ekyc: w.profile.verified_ekyc,
                tier_label: w.profile.tier_label,
              });
            }
          }
        })
        .catch(() => {});
    });
  }, [session]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch('/api/admin/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode, role: loginRole }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      setAuthError(data.error ?? 'Đăng nhập thất bại.');
      return;
    }
    const nextSession: SessionState = {
      authenticated: true,
      role: data.role,
      capabilities: data.capabilities ?? {},
    };
    setSession(nextSession);
    setPasscode('');
    await fetchAllData(nextSession.capabilities);
  };

  const handleSwitchRole = async (nextRole: MiraRole) => {
    const res = await fetch('/api/admin/session', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: nextRole }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showToast('err', data.error ?? 'Không thể chuyển vai trò.');
      return;
    }
    const nextSession: SessionState = {
      authenticated: true,
      role: data.role,
      capabilities: data.capabilities ?? {},
    };
    setSession(nextSession);
    showToast('ok', `Đã chuyển sang vai trò ${ROLE_LABELS[nextRole].title}`);
    await fetchAllData(nextSession.capabilities);
  };

  const handleLogout = async () => {
    await fetch('/api/admin/session', { method: 'DELETE' });
    setSession(null);
  };

  const filteredIntel = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return intelList.filter((item) => {
      if (statusFilter !== 'ALL' && item.external_intel_status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.account_number.toLowerCase().includes(q) ||
        item.official_holder_name.toLowerCase().includes(q) ||
        item.bank_or_wallet_code.toLowerCase().includes(q)
      );
    });
  }, [intelList, searchQuery, statusFilter]);

  const handleSaveIntel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIntel || !session) return;

    const res = await fetch('/api/admin/intel', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bank_or_wallet_code: editingIntel.bank_or_wallet_code,
        account_number: editingIntel.account_number,
        official_holder_name: editingIntel.official_holder_name,
        account_holder_type: editingIntel.account_holder_type,
        is_verified_merchant: editingIntel.is_verified_merchant,
        external_intel_status: editingIntel.external_intel_status,
        momo_tenure_or_first_seen_days: Number(editingIntel.momo_tenure_or_first_seen_days),
        momo_fan_in_60m: Number(editingIntel.momo_fan_in_60m),
        on_us_cashout_ratio_15m:
          editingIntel.on_us_cashout_ratio_15m === ''
            ? null
            : Number(editingIntel.on_us_cashout_ratio_15m),
        off_us_60m_volume_vnd:
          editingIntel.off_us_60m_volume_vnd === ''
            ? null
            : Number(editingIntel.off_us_60m_volume_vnd),
        scam_archetype_hint: editingIntel.scam_archetype_hint.trim() || null,
      }),
    });

    const data = await res.json();
    if (!res.ok || !data.ok) {
      showToast('err', data.error ?? 'Không thể cập nhật hồ sơ.');
      return;
    }

    setEditingIntel(null);
    showToast('ok', `Đã lưu hồ sơ ${data.item.recipient_key}`);
    await fetchAllData(session.capabilities);
  };

  const handleSaveWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    const res = await fetch('/api/admin/wallet', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(walletForm),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showToast('err', data.error ?? 'Không thể cập nhật ví.');
      return;
    }

    // Đồng bộ Dual-Store sang localStorage & BroadcastChannel cho App Ví /
    const localWallet = loadWalletState();
    const synced = {
      ...localWallet,
      wallet_balance: Number(walletForm.wallet_balance),
      lucky_bag_balance: Number(walletForm.lucky_bag_balance),
      momo_xu: Number(walletForm.momo_xu),
      profile: {
        ...localWallet.profile,
        verified_ekyc: walletForm.verified_ekyc,
        tier_label: walletForm.tier_label || localWallet.profile.tier_label,
      },
    };
    saveWalletState(synced);
    broadcastWalletState(synced);

    showToast('ok', 'Đã cập nhật số dư & đồng bộ sang App Ví.');
    await fetchAllData(session.capabilities);
  };

  const handleListAction = async (payload: Record<string, unknown>, successMsg: string) => {
    if (!session) return;
    const res = await fetch('/api/admin/intel', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      showToast('err', data.error ?? 'Thao tác thất bại.');
      return;
    }
    showToast('ok', successMsg);
    await fetchAllData(session.capabilities);
  };

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <RefreshCw className="mr-2 size-4 animate-spin text-pink-400" />
        Đang kiểm tra phiên quản trị...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-100">
        <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/95 p-6 shadow-2xl">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex size-10 items-center justify-center rounded-xl bg-pink-600/20 text-pink-400 ring-1 ring-pink-500/40">
                <Lock className="size-5" />
              </div>
              <div>
                <h1 className="text-base font-bold text-white">MoMo MIRA · Admin & Risk Ops</h1>
                <p className="text-xs text-slate-400">Cổng quản trị dữ liệu nội bộ (ẩn với user ví)</p>
              </div>
            </div>
            <Link
              href="/app"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              <ArrowLeft className="size-3.5" />
              Ví MoMo
            </Link>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Vai trò phiên làm việc (RBAC)
              </label>
              <select
                value={loginRole}
                onChange={(e) => setLoginRole(e.target.value as MiraRole)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-pink-500 focus:outline-none"
              >
                <option value="security_admin">Security Admin (Toàn quyền)</option>
                <option value="risk_analyst">Risk Analyst (Intel & Blacklist)</option>
                <option value="support_agent">Support Agent (Chỉ xem, che dữ liệu nhạy cảm)</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Mã truy cập nội bộ (Admin Passcode)
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-3 left-3 size-4 text-slate-500" />
                <input
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Nhập mã truy cập..."
                  required
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pr-3 pl-9 text-sm text-white focus:border-pink-500 focus:outline-none"
                />
              </div>
              {process.env.NODE_ENV !== 'production' && (
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Môi trường dev mặc định: <code className="text-amber-300">MIRA-ADMIN-2026</code>
                </p>
              )}
            </div>

            {authError && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {authError}
              </div>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-pink-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-pink-500"
            >
              Đăng nhập cổng quản trị
            </button>
          </form>
        </div>
      </div>
    );
  }

  const canWriteIntel = Boolean(session.capabilities['intel:write']);
  const canWriteWallet = Boolean(session.capabilities['wallet:write']);
  const canWriteBlacklist = Boolean(session.capabilities['blacklist:write']);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Link
              href="/app"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <ArrowLeft className="size-3.5" />
              Về Ví MoMo
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-pink-400" />
                <h1 className="text-sm font-bold text-white">MoMo MIRA · Admin & Risk Ops</h1>
                <span
                  className={cn(
                    'rounded-md px-2 py-0.5 text-[11px] font-bold ring-1',
                    ROLE_LABELS[session.role].badge
                  )}
                >
                  {ROLE_LABELS[session.role].title}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">{ROLE_LABELS[session.role].desc}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Chuyển vai trò RBAC"
              value={session.role}
              onChange={(e) => void handleSwitchRole(e.target.value as MiraRole)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-amber-300 focus:border-pink-500 focus:outline-none"
            >
              <option value="security_admin">Security Admin</option>
              <option value="risk_analyst">Risk Analyst</option>
              <option value="support_agent">Support Agent</option>
            </select>

            <button
              type="button"
              onClick={() => void fetchAllData(session.capabilities)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <RefreshCw className={cn('size-3.5', loadingData && 'animate-spin')} />
              Làm mới
            </button>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
            >
              <LogOut className="size-3.5" />
              Thoát
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl gap-1 px-4 pb-2">
          {(
            [
              { id: 'intel', label: `Hồ sơ & Tuổi tài khoản (${intelList.length})`, icon: UserCheck },
              { id: 'wallet', label: 'Ví & Số dư tài khoản', icon: Wallet },
              {
                id: 'lists',
                label: `Blacklist (${blacklist.length}) & Báo cáo (${scamReports.length})`,
                icon: ShieldAlert,
              },
              { id: 'audit', label: `Nhật ký & Trace (${auditLogs.length})`, icon: Activity },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                  active
                    ? 'bg-pink-600 text-white shadow-sm'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                )}
              >
                <Icon className="size-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div className="mx-auto mt-3 max-w-7xl px-4">
          <div
            className={cn(
              'flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium',
              toast.type === 'ok'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
            )}
          >
            {toast.type === 'ok' ? (
              <CheckCircle2 className="size-4 shrink-0" />
            ) : (
              <AlertTriangle className="size-4 shrink-0" />
            )}
            {toast.text}
          </div>
        </div>
      )}

      <main className="mx-auto max-w-7xl p-4">
        {/* TAB 1: INTEL & TUỔI TÀI KHOẢN */}
        {activeTab === 'intel' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <div className="relative min-w-[240px] flex-1">
                  <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-slate-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm theo STK, tên chủ tài khoản, ngân hàng..."
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2 pr-3 pl-9 text-xs text-white focus:border-pink-500 focus:outline-none"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'ALL' | ExternalIntelStatus)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-pink-500 focus:outline-none"
                >
                  <option value="ALL">Tất cả trạng thái SIMO</option>
                  <option value="CLEAN">CLEAN</option>
                  <option value="SIMO_WATCHLIST">SIMO_WATCHLIST</option>
                  <option value="SIMO_BLACKLIST">SIMO_BLACKLIST</option>
                </select>
              </div>

              {canWriteIntel && (
                <button
                  type="button"
                  onClick={() =>
                    setEditingIntel({
                      bank_or_wallet_code: 'MOMO',
                      account_number: '',
                      official_holder_name: '',
                      account_holder_type: 'INDIVIDUAL',
                      is_verified_merchant: false,
                      external_intel_status: 'CLEAN',
                      momo_tenure_or_first_seen_days: 30,
                      momo_fan_in_60m: 0,
                      on_us_cashout_ratio_15m: '0',
                      off_us_60m_volume_vnd: '',
                      scam_archetype_hint: '',
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-pink-600 px-3 py-2 text-xs font-bold text-white hover:bg-pink-500"
                >
                  <Plus className="size-3.5" />
                  Thêm hồ sơ tài khoản
                </button>
              )}
            </div>

            {/* Table */}
            <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/70">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-slate-950/70 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3.5 py-2.5">Kênh / STK</th>
                    <th className="px-3.5 py-2.5">Chủ tài khoản</th>
                    <th className="px-3.5 py-2.5">Tuổi tài khoản</th>
                    <th className="px-3.5 py-2.5">Fan-in 60m</th>
                    <th className="px-3.5 py-2.5">Cashout / Vol 60m</th>
                    <th className="px-3.5 py-2.5">Báo cáo</th>
                    <th className="px-3.5 py-2.5">Trạng thái SIMO</th>
                    <th className="px-3.5 py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredIntel.map((item) => (
                    <tr key={item.recipient_key} className="hover:bg-slate-800/40">
                      <td className="px-3.5 py-2.5 font-mono">
                        <div className="font-bold text-white">{item.bank_or_wallet_code}</div>
                        <div className="text-slate-400">{item.account_number}</div>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="font-semibold text-slate-100">
                          {item.official_holder_name}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {item.account_holder_type}
                          {item.is_verified_merchant ? ' · Verified Merchant' : ''}
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5 font-mono">
                        {item.sensitive_masked ? (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <EyeOff className="size-3" /> Ẩn (RBAC)
                          </span>
                        ) : (
                          <span
                            title={`${item.momo_tenure_or_first_seen_days} ngày`}
                            className={cn(
                              'font-bold',
                              (item.momo_tenure_or_first_seen_days ?? 0) < 14
                                ? 'text-rose-300'
                                : 'text-emerald-300'
                            )}
                          >
                            {formatAccountAge(item.momo_tenure_or_first_seen_days)}
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono">
                        {item.sensitive_masked ? '••' : item.momo_fan_in_60m}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono text-slate-300">
                        {item.sensitive_masked
                          ? '••••'
                          : item.on_us_cashout_ratio_15m !== null
                            ? `${Math.round(item.on_us_cashout_ratio_15m * 100)}% cashout`
                            : formatVnd(item.off_us_60m_volume_vnd)}
                      </td>
                      <td className="px-3.5 py-2.5 font-mono">{item.active_scam_reports}</td>
                      <td className="px-3.5 py-2.5">
                        <span
                          className={cn(
                            'rounded-md px-2 py-0.5 text-[11px] font-bold ring-1',
                            STATUS_BADGE[item.external_intel_status]
                          )}
                        >
                          {item.external_intel_status}
                        </span>
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        {canWriteIntel ? (
                          <button
                            type="button"
                            onClick={() =>
                              setEditingIntel({
                                bank_or_wallet_code: item.bank_or_wallet_code,
                                account_number: item.account_number,
                                official_holder_name: item.official_holder_name,
                                account_holder_type: item.account_holder_type,
                                is_verified_merchant: item.is_verified_merchant,
                                external_intel_status: item.external_intel_status,
                                momo_tenure_or_first_seen_days:
                                  item.momo_tenure_or_first_seen_days ?? 0,
                                momo_fan_in_60m: item.momo_fan_in_60m ?? 0,
                                on_us_cashout_ratio_15m:
                                  item.on_us_cashout_ratio_15m === null
                                    ? ''
                                    : String(item.on_us_cashout_ratio_15m),
                                off_us_60m_volume_vnd:
                                  item.off_us_60m_volume_vnd === null
                                    ? ''
                                    : String(item.off_us_60m_volume_vnd),
                                scam_archetype_hint: item.scam_archetype_hint ?? '',
                              })
                            }
                            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-pink-500 hover:text-white"
                          >
                            Chỉnh sửa
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500">Chỉ xem</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 2: VÍ & SỐ DƯ TÀI KHOẢN */}
        {activeTab === 'wallet' && walletView && (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="mb-3 text-sm font-bold text-white">Hồ sơ Ví người dùng mẫu</h2>
              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">Mã định danh</span>
                  <span className="font-mono text-white">{walletView.profile.id}</span>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">Họ và tên</span>
                  <span className="font-semibold text-white">{walletView.profile.full_name}</span>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">Số điện thoại</span>
                  <span className="font-mono text-white">{walletView.profile.phone}</span>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">Trạng thái eKYC</span>
                  <span
                    className={
                      walletView.profile.verified_ekyc ? 'text-emerald-300' : 'text-amber-300'
                    }
                  >
                    {walletView.profile.verified_ekyc ? 'Đã xác thực' : 'Chưa xác thực'} (
                    {walletView.profile.tier_label})
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">Số dư Ví MoMo</span>
                  <span className="font-mono font-bold text-pink-300">
                    {formatVnd(walletView.wallet_balance)}
                  </span>
                </div>
                <div className="flex justify-between border-b border-slate-800 pb-2">
                  <span className="text-slate-400">Túi Thần Tài</span>
                  <span className="font-mono font-bold text-amber-300">
                    {formatVnd(walletView.lucky_bag_balance)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">MoMo Xu</span>
                  <span className="font-mono text-white">
                    {walletView.momo_xu === null ? '•••' : `${walletView.momo_xu} xu`}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <h2 className="mb-1 text-sm font-bold text-white">Điều chỉnh số dư & eKYC</h2>
              <p className="mb-4 text-[11px] text-slate-400">
                Thay đổi tại đây sẽ đồng bộ tức thì sang tab Ví MoMo (Dual-Store Sync).
              </p>

              {!canWriteWallet ? (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300">
                  Vai trò <strong>{ROLE_LABELS[session.role].title}</strong> không có quyền{' '}
                  <code>wallet:write</code>. Hãy chuyển sang <strong>Security Admin</strong> để
                  chỉnh sửa số dư ví.
                </div>
              ) : (
                <form onSubmit={handleSaveWallet} className="space-y-3 text-xs">
                  <div>
                    <label className="mb-1 block text-slate-300">Số dư Ví MoMo (VNĐ)</label>
                    <input
                      type="number"
                      min={0}
                      value={walletForm.wallet_balance}
                      onChange={(e) =>
                        setWalletForm({ ...walletForm, wallet_balance: Number(e.target.value) })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-300">Số dư Túi Thần Tài (VNĐ)</label>
                    <input
                      type="number"
                      min={0}
                      value={walletForm.lucky_bag_balance}
                      onChange={(e) =>
                        setWalletForm({
                          ...walletForm,
                          lucky_bag_balance: Number(e.target.value),
                        })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-slate-300">MoMo Xu</label>
                      <input
                        type="number"
                        min={0}
                        value={walletForm.momo_xu}
                        onChange={(e) =>
                          setWalletForm({ ...walletForm, momo_xu: Number(e.target.value) })
                        }
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-white"
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="flex cursor-pointer items-center gap-2 text-slate-200">
                        <input
                          type="checkbox"
                          checked={walletForm.verified_ekyc}
                          onChange={(e) =>
                            setWalletForm({ ...walletForm, verified_ekyc: e.target.checked })
                          }
                          className="size-4 accent-pink-600"
                        />
                        Đã xác thực eKYC
                      </label>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-slate-300">Nhãn hạng xác thực</label>
                    <input
                      type="text"
                      value={walletForm.tier_label}
                      onChange={(e) =>
                        setWalletForm({ ...walletForm, tier_label: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-pink-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-pink-500"
                  >
                    Lưu & Đồng bộ sang Ví MoMo
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: BLACKLIST / WHITELIST & BÁO CÁO LỪA ĐẢO */}
        {activeTab === 'lists' && (
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Blacklist */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <h2 className="mb-3 text-sm font-bold text-rose-300">
                Danh sách đen SIMO / Admin ({blacklist.length})
              </h2>
              {canWriteBlacklist && (
                <div className="mb-3 grid grid-cols-12 gap-2">
                  <input
                    placeholder="Kênh (MBBANK)"
                    value={newBlacklist.bank}
                    onChange={(e) => setNewBlacklist({ ...newBlacklist, bank: e.target.value })}
                    className="col-span-3 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    placeholder="Số tài khoản"
                    value={newBlacklist.account}
                    onChange={(e) => setNewBlacklist({ ...newBlacklist, account: e.target.value })}
                    className="col-span-4 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    placeholder="Lý do"
                    value={newBlacklist.reason}
                    onChange={(e) => setNewBlacklist({ ...newBlacklist, reason: e.target.value })}
                    className="col-span-3 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void handleListAction(
                        {
                          action: 'add_blacklist',
                          bank_or_wallet_code: newBlacklist.bank,
                          account_number: newBlacklist.account,
                          reason: newBlacklist.reason,
                        },
                        'Đã thêm vào Blacklist'
                      )
                    }
                    className="col-span-2 rounded-lg bg-rose-600 px-2 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
                  >
                    Chặn
                  </button>
                </div>
              )}
              <div className="space-y-2">
                {blacklist.map((item) => (
                  <div
                    key={item.recipient_key}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-mono font-bold text-white">{item.recipient_key}</div>
                      <div className="text-[11px] text-slate-400">
                        {item.source} · {item.reason}
                      </div>
                    </div>
                    {canWriteBlacklist && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleListAction(
                            {
                              action: 'remove_blacklist',
                              bank_or_wallet_code: item.bank_or_wallet_code,
                              account_number: item.account_number,
                            },
                            `Đã gỡ ${item.recipient_key} khỏi Blacklist`
                          )
                        }
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
                        title="Gỡ khỏi Blacklist"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Whitelist */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <h2 className="mb-3 text-sm font-bold text-emerald-300">
                Danh sách tin cậy Whitelist ({whitelist.length})
              </h2>
              {canWriteIntel && (
                <div className="mb-3 grid grid-cols-12 gap-2">
                  <input
                    placeholder="Kênh (MOMO)"
                    value={newWhitelist.bank}
                    onChange={(e) => setNewWhitelist({ ...newWhitelist, bank: e.target.value })}
                    className="col-span-4 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    placeholder="Số tài khoản"
                    value={newWhitelist.account}
                    onChange={(e) => setNewWhitelist({ ...newWhitelist, account: e.target.value })}
                    className="col-span-5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void handleListAction(
                        {
                          action: 'add_whitelist',
                          bank_or_wallet_code: newWhitelist.bank,
                          account_number: newWhitelist.account,
                        },
                        'Đã thêm vào Whitelist'
                      )
                    }
                    className="col-span-3 rounded-lg bg-emerald-600 px-2 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    Tin cậy
                  </button>
                </div>
              )}
              <div className="space-y-2">
                {whitelist.map((item) => (
                  <div
                    key={item.recipient_key}
                    className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <div className="font-mono font-bold text-white">{item.recipient_key}</div>
                      <div className="text-[11px] text-slate-400">{item.label}</div>
                    </div>
                    {canWriteIntel && (
                      <button
                        type="button"
                        onClick={() => {
                          const [bank, acct] = item.recipient_key.split(':');
                          void handleListAction(
                            {
                              action: 'remove_whitelist',
                              bank_or_wallet_code: bank,
                              account_number: acct,
                            },
                            `Đã gỡ ${item.recipient_key} khỏi Whitelist`
                          );
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Scam Reports Queue */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 lg:col-span-2">
              <h2 className="mb-3 text-sm font-bold text-amber-300">
                Hàng đợi Báo cáo Lừa đảo & Watchlist ({scamReports.length})
              </h2>
              <div className="space-y-2">
                {scamReports.map((item) => (
                  <div
                    key={item.recipient_key}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-white">{item.recipient_key}</span>
                        <span className="text-slate-300">{item.official_holder_name}</span>
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 text-[10px] font-bold ring-1',
                            STATUS_BADGE[item.external_intel_status]
                          )}
                        >
                          {item.external_intel_status}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        Số báo cáo: <strong className="text-amber-300">{item.active_scam_reports}</strong>
                        {item.scam_archetype_hint ? ` · Dấu hiệu: ${item.scam_archetype_hint}` : ''}
                      </div>
                    </div>

                    {canWriteBlacklist && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void handleListAction(
                              {
                                action: 'resolve_report',
                                bank_or_wallet_code: item.bank_or_wallet_code,
                                account_number: item.account_number,
                                resolution: 'ESCALATE_BLACKLIST',
                              },
                              `Đã nâng cấp ${item.recipient_key} lên Blacklist`
                            )
                          }
                          className="rounded-lg bg-rose-600/80 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500"
                        >
                          Đưa vào Blacklist
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleListAction(
                              {
                                action: 'resolve_report',
                                bank_or_wallet_code: item.bank_or_wallet_code,
                                account_number: item.account_number,
                                resolution: 'MARK_WATCHLIST',
                              },
                              `Đã giữ ${item.recipient_key} ở Watchlist`
                            )
                          }
                          className="rounded-lg bg-amber-600/80 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-500"
                        >
                          Watchlist
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleListAction(
                              {
                                action: 'resolve_report',
                                bank_or_wallet_code: item.bank_or_wallet_code,
                                account_number: item.account_number,
                                resolution: 'DISMISS',
                              },
                              `Đã bỏ qua báo cáo cho ${item.recipient_key}`
                            )
                          }
                          className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:bg-slate-800"
                        >
                          Bỏ qua (Clean)
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: AUDIT LOG & TRACE */}
        {activeTab === 'audit' && (
          <div className="space-y-4">
            {auditDenied ? (
              <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-300">
                {auditDenied}
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                  <h2 className="mb-3 text-sm font-bold text-white">
                    Nhật ký kiểm toán (Audit Log · {auditLogs.length})
                  </h2>
                  <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
                    {auditLogs.length === 0 ? (
                      <p className="text-xs text-slate-500">Chưa có sự kiện audit nào.</p>
                    ) : (
                      auditLogs.map((ev) => (
                        <div
                          key={ev.id}
                          className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-pink-300">{ev.eventType}</span>
                            <span className="text-[11px] text-slate-500">
                              {new Date(ev.createdAt).toLocaleTimeString('vi-VN')}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-slate-300">
                            Role: <code className="text-amber-300">{ev.actorRole}</code>
                            {ev.recipientKey ? ` · TK: ${ev.recipientKey}` : ''}
                          </div>
                          <pre className="mt-1 overflow-x-auto text-[10px] text-slate-400">
                            {JSON.stringify(ev.metadata)}
                          </pre>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                  <h2 className="mb-3 text-sm font-bold text-white">
                    Trace quyết định rủi ro MIRA ({traces.length})
                  </h2>
                  <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
                    {traces.length === 0 ? (
                      <p className="text-xs text-slate-500">Chưa có trace giao dịch nào.</p>
                    ) : (
                      traces.map((tr) => (
                        <div
                          key={tr.traceId}
                          className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-white">{tr.traceId}</span>
                            <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] text-amber-300">
                              {tr.finalDecision}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-slate-400">
                            Router: {tr.routerDecision} · Model: {tr.model} · Latency: {tr.latencyMs}ms
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modal Edit / Add Intel */}
      {editingIntel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveIntel}
            className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 p-5 shadow-2xl"
          >
            <h2 className="mb-4 text-sm font-bold text-white">
              Cập nhật Hồ sơ & Tuổi tài khoản
            </h2>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block text-slate-300">Ngân hàng / Ví</label>
                <input
                  required
                  value={editingIntel.bank_or_wallet_code}
                  onChange={(e) =>
                    setEditingIntel({ ...editingIntel, bank_or_wallet_code: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Số tài khoản / SĐT</label>
                <input
                  required
                  value={editingIntel.account_number}
                  onChange={(e) =>
                    setEditingIntel({ ...editingIntel, account_number: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-white"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-slate-300">Tên chủ tài khoản</label>
                <input
                  required
                  value={editingIntel.official_holder_name}
                  onChange={(e) =>
                    setEditingIntel({ ...editingIntel, official_holder_name: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-pink-300">
                  Tuổi tài khoản (ngày)
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={editingIntel.momo_tenure_or_first_seen_days}
                  onChange={(e) =>
                    setEditingIntel({
                      ...editingIntel,
                      momo_tenure_or_first_seen_days: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-pink-500/40 bg-slate-950 px-2.5 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Trạng thái SIMO</label>
                <select
                  value={editingIntel.external_intel_status}
                  onChange={(e) =>
                    setEditingIntel({
                      ...editingIntel,
                      external_intel_status: e.target.value as ExternalIntelStatus,
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
                >
                  <option value="CLEAN">CLEAN</option>
                  <option value="SIMO_WATCHLIST">SIMO_WATCHLIST</option>
                  <option value="SIMO_BLACKLIST">SIMO_BLACKLIST</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Fan-in 60 phút</label>
                <input
                  type="number"
                  min={0}
                  value={editingIntel.momo_fan_in_60m}
                  onChange={(e) =>
                    setEditingIntel({
                      ...editingIntel,
                      momo_fan_in_60m: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-300">Tỷ lệ rút tiền (0 - 1)</label>
                <input
                  type="text"
                  value={editingIntel.on_us_cashout_ratio_15m}
                  onChange={(e) =>
                    setEditingIntel({
                      ...editingIntel,
                      on_us_cashout_ratio_15m: e.target.value,
                    })
                  }
                  placeholder="VD: 0.92 hoặc để trống"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-white"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-slate-300">Gợi ý dấu hiệu lừa đảo</label>
                <input
                  value={editingIntel.scam_archetype_hint}
                  onChange={(e) =>
                    setEditingIntel({ ...editingIntel, scam_archetype_hint: e.target.value })
                  }
                  placeholder="VD: GIA_DANH_CONG_AN"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
                />
              </div>
              <div className="col-span-2 flex items-center gap-2">
                <input
                  id="verified-merchant"
                  type="checkbox"
                  checked={editingIntel.is_verified_merchant}
                  onChange={(e) =>
                    setEditingIntel({
                      ...editingIntel,
                      is_verified_merchant: e.target.checked,
                    })
                  }
                  className="size-4 accent-pink-600"
                />
                <label htmlFor="verified-merchant" className="text-slate-300">
                  Merchant đã xác minh (Verified Merchant)
                </label>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingIntel(null)}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-pink-600 px-4 py-2 text-xs font-bold text-white hover:bg-pink-500"
              >
                Lưu thay đổi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
