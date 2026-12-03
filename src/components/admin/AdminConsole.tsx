'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  EyeOff,
  FileText,
  KeyRound,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { AdminIntelView, AdminWalletView } from '@/lib/admin/auth';
import {
  type AdminIntelPatchPayload,
  type AdminIntelViewsBundle,
  type AdminListActionPayload,
  applyAdminIntelPatchToWallet,
  applyAdminListActionToWallet,
  mergeWalletSyncIntoAdminViews,
} from '@/lib/admin/intel-sync';
import {
  broadcastWalletState,
  loadWalletState,
  saveWalletState,
  subscribeWalletSync,
} from '@/lib/wallet-storage';
import { cn } from '@/lib/utils';
import type { AccountHolderType, ExternalIntelStatus } from '@/types/mira';
import type { WalletState } from '@/types/wallet';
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
    badge: 'bg-pink-50 text-[#A50064] ring-pink-500/25',
    desc: 'Toàn quyền: xem & chỉnh sửa tuổi TK, số dư ví, Blacklist/Whitelist và Audit Log',
  },
  risk_analyst: {
    title: 'Risk Analyst',
    badge: 'bg-amber-50 text-amber-800 ring-amber-600/20',
    desc: 'Xem chỉ số ẩn, cập nhật hồ sơ Intel, duyệt báo cáo & Blacklist; không sửa số dư ví',
  },
  support_agent: {
    title: 'Support Agent',
    badge: 'bg-sky-50 text-sky-700 ring-sky-600/20',
    desc: 'Chế độ chỉ xem: ẩn số dư & chỉ số nhạy cảm, không được phép chỉnh sửa',
  },
  wallet_user: { title: 'Wallet User', badge: '', desc: '' },
  mira_bot: { title: 'MIRA Bot', badge: '', desc: '' },
  risk_engine: { title: 'Risk Engine', badge: '', desc: '' },
  evaluation_runner: { title: 'Eval Runner', badge: '', desc: '' },
  audit_reader: { title: 'Audit Reader', badge: '', desc: '' },
  service_admin: { title: 'Service Admin', badge: '', desc: '' },
};

const STATUS_META: Record<ExternalIntelStatus, { label: string; badge: string }> = {
  CLEAN: {
    label: 'An toàn (Clean)',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  },
  SIMO_WATCHLIST: {
    label: 'Theo dõi (Watchlist)',
    badge: 'bg-amber-50 text-amber-800 ring-amber-600/20',
  },
  SIMO_BLACKLIST: {
    label: 'Danh sách đen (Blacklist)',
    badge: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  },
};

function formatVnd(amount: number | null): string {
  if (amount === null) return '•••,••• đ';
  return `${amount.toLocaleString('vi-VN')} đ`;
}

function formatAccountAge(days: number | null): string {
  if (days === null) return '—';
  if (days < 365) return `${days} ngày`;
  const years = Math.floor(days / 365);
  return `${years} năm (${days} ngày)`;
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

  const serverViewsRef = useRef<AdminIntelViewsBundle>({
    intel: [],
    blacklist: [],
    whitelist: [],
    scamReports: [],
  });

  const applyMergedIntelViews = useCallback(
    (serverViews: AdminIntelViewsBundle, walletState: WalletState) => {
      serverViewsRef.current = serverViews;
      const merged = mergeWalletSyncIntoAdminViews(serverViews, walletState);
      setIntelList(merged.intel);
      setBlacklist(merged.blacklist);
      setWhitelist(merged.whitelist);
      setScamReports(merged.scamReports);
    },
    []
  );

  const fetchAllData = useCallback(async (caps: Record<string, boolean>) => {
    setLoadingData(true);
    try {
      const localWallet = loadWalletState();
      const [intelRes, walletRes] = await Promise.all([
        fetch('/api/admin/intel', { cache: 'no-store' }),
        fetch('/api/admin/wallet', { cache: 'no-store' }),
      ]);

      if (intelRes.ok) {
        const data = await intelRes.json();
        applyMergedIntelViews(
          {
            intel: data.intel ?? [],
            blacklist: data.blacklist ?? [],
            whitelist: data.whitelist ?? [],
            scamReports: data.scamReports ?? [],
          },
          localWallet
        );
      }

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
  }, [applyMergedIntelViews]);

  const checkSession = useCallback(async () => {
    try {
      const params = new URLSearchParams(window.location.search);
      const isF1Quick = params.get('f1') === '1';

      const res = await fetch('/api/admin/session', { cache: 'no-store' });
      const data = await res.json();

      if (data.authenticated) {
        if (isF1Quick) {
          window.history.replaceState(null, '', '/admin');
        }
        const nextSession: SessionState = {
          authenticated: true,
          role: data.role,
          capabilities: data.capabilities ?? {},
        };
        setSession(nextSession);
        await fetchAllData(nextSession.capabilities);
        return;
      }

      if (isF1Quick) {
        const quickRes = await fetch('/api/admin/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ quickAccess: true, role: 'security_admin' }),
        });
        const quickData = await quickRes.json();
        window.history.replaceState(null, '', '/admin');
        if (quickRes.ok && quickData.ok) {
          const nextSession: SessionState = {
            authenticated: true,
            role: quickData.role,
            capabilities: quickData.capabilities ?? {},
          };
          setSession(nextSession);
          await fetchAllData(nextSession.capabilities);
          return;
        }
      }

      setSession(null);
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
      applyMergedIntelViews(serverViewsRef.current, nextWallet);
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
  }, [session, applyMergedIntelViews]);

  useEffect(() => {
    if (!editingIntel) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditingIntel(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingIntel]);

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

  const watchlistCount = useMemo(
    () => intelList.filter((i) => i.external_intel_status === 'SIMO_WATCHLIST').length,
    [intelList]
  );

  const handleSaveIntel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingIntel || !session) return;

    const patchPayload: AdminIntelPatchPayload = {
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
    };

    const res = await fetch('/api/admin/intel', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patchPayload),
    });

    const data = await res.json();
    if (!res.ok || !data.ok) {
      showToast('err', data.error ?? 'Không thể cập nhật hồ sơ.');
      return;
    }

    const synced = applyAdminIntelPatchToWallet(loadWalletState(), patchPayload);
    saveWalletState(synced);
    broadcastWalletState(synced);

    setEditingIntel(null);
    showToast('ok', `Đã lưu hồ sơ ${data.item.recipient_key} & đồng bộ sang App Ví.`);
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

    const synced = applyAdminListActionToWallet(
      loadWalletState(),
      payload as AdminListActionPayload
    );
    saveWalletState(synced);
    broadcastWalletState(synced);

    if (payload.action === 'add_blacklist') {
      setNewBlacklist((prev) => ({ ...prev, account: '', reason: '' }));
    } else if (payload.action === 'add_whitelist') {
      setNewWhitelist((prev) => ({ ...prev, account: '' }));
    }

    showToast('ok', `${successMsg} (đã đồng bộ sang App Ví)`);
    await fetchAllData(session.capabilities);
  };

  if (checkingSession) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">
        <RefreshCw className="mr-2.5 size-4 animate-spin text-[#D82D8B]" />
        <span className="text-sm font-medium">Đang mở cổng quản trị MoMo MIRA...</span>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-slate-900">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex size-11 items-center justify-center rounded-xl bg-pink-50 text-[#D82D8B] ring-1 ring-pink-500/20">
                <Lock className="size-5" />
              </div>
              <div>
                <h1 className="text-base font-bold text-slate-900">MoMo MIRA · Risk Ops</h1>
                <p className="text-xs text-slate-500">Cổng quản trị rủi ro & dữ liệu nội bộ</p>
              </div>
            </div>
            <Link
              href="/app"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <ArrowLeft className="size-3.5" />
              Ví MoMo
            </Link>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor="admin-login-role"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Vai trò phiên làm việc (RBAC)
              </label>
              <select
                id="admin-login-role"
                value={loginRole}
                onChange={(e) => setLoginRole(e.target.value as MiraRole)}
                className="w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-[#D82D8B] focus:ring-2 focus:ring-pink-500/20 focus:outline-none"
              >
                <option value="security_admin">Security Admin (Toàn quyền)</option>
                <option value="risk_analyst">Risk Analyst (Intel & Blacklist)</option>
                <option value="support_agent">Support Agent (Chỉ xem, che dữ liệu nhạy cảm)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-login-passcode"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Mã truy cập nội bộ (Passcode)
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-3 left-3 size-4 text-slate-400" />
                <input
                  id="admin-login-passcode"
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Nhập mã truy cập..."
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 focus:border-[#D82D8B] focus:ring-2 focus:ring-pink-500/20 focus:outline-none"
                />
              </div>
              {process.env.NODE_ENV !== 'production' && (
                <p className="mt-1.5 text-xs text-slate-500">
                  Mã mặc định môi trường dev:{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[#A50064]">
                    MIRA-ADMIN-2026
                  </code>
                </p>
              )}
            </div>

            {authError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {authError}
              </div>
            )}

            <button
              type="submit"
              className="w-full cursor-pointer rounded-xl bg-[#D82D8B] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#b82274] focus:ring-2 focus:ring-pink-500/30 focus:outline-none"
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

  const NAV_ITEMS: Array<{
    id: AdminTab;
    label: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    {
      id: 'intel',
      label: 'Giám sát Tài khoản',
      desc: 'Hồ sơ người nhận & chỉ số ẩn',
      icon: Users,
      badge: intelList.length,
    },
    {
      id: 'wallet',
      label: 'Ví MoMo Demo',
      desc: 'Số dư & đồng bộ App Ví',
      icon: Wallet,
    },
    {
      id: 'lists',
      label: 'Blacklist & Báo cáo',
      desc: 'SIMO & phản ánh cộng đồng',
      icon: ShieldAlert,
      badge: scamReports.length,
    },
    {
      id: 'audit',
      label: 'Nhật ký Audit',
      desc: 'Lịch sử thao tác & Trace',
      icon: FileText,
      badge: auditLogs.length || undefined,
    },
  ];

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab)!;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 lg:flex">
      {/* Sidebar Desktop — ghim cố định 100vh để luôn thấy đầy đủ tab & 3 lối tắt mà không cần cuộn */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="shrink-0 border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-[#D82D8B] text-white shadow-xs">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900">MoMo MIRA</div>
              <div className="text-xs text-slate-500">Admin & Risk Ops</div>
            </div>
          </div>
          <div className="mt-3">
            <span
              className={cn(
                'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1',
                ROLE_LABELS[session.role].badge
              )}
            >
              {ROLE_LABELS[session.role].title}
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          <nav className="space-y-1" aria-label="Điều hướng quản trị">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left transition',
                    isActive
                      ? 'bg-pink-50 text-[#A50064] ring-1 ring-pink-500/20'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={cn(
                        'size-4 shrink-0',
                        isActive ? 'text-[#D82D8B]' : 'text-slate-400'
                      )}
                    />
                    <span>
                      <span className="block text-sm font-semibold">{item.label}</span>
                      <span className="block text-[11px] text-slate-500">{item.desc}</span>
                    </span>
                  </span>
                  {typeof item.badge === 'number' && (
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
                        isActive ? 'bg-[#D82D8B] text-white' : 'bg-slate-100 text-slate-600'
                      )}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* 3 lối tắt đặt ngay dưới menu chính, không đẩy xuống tận đáy trang */}
          <div className="mt-4 border-t border-slate-200 pt-3">
            <p className="mb-1.5 px-3 text-[10.5px] font-bold tracking-wider text-slate-400 uppercase">
              Lối tắt nhanh
            </p>
            <div className="space-y-1">
              <Link
                href="/app"
                className="flex cursor-pointer items-center gap-2 rounded-xl bg-pink-50/70 px-3 py-2 text-xs font-semibold text-[#A50064] ring-1 ring-pink-500/15 transition hover:bg-pink-100/70"
              >
                <ArrowLeft className="size-4 text-[#D82D8B]" />
                Mở Ví MoMo Giả Lập
              </Link>
              <Link
                href="/"
                className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <Sparkles className="size-4 text-[#D82D8B]" />
                Về trang Pitch MIRA
              </Link>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
              >
                <LogOut className="size-4" />
                Đăng xuất phiên
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-3">
              <Link
                href="/app"
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 lg:hidden"
              >
                <ArrowLeft className="size-3.5" />
                Ví MoMo
              </Link>
              <div>
                <h1 className="text-base font-bold text-slate-900 sm:text-lg">{activeNav.label}</h1>
                <p className="text-xs text-slate-500">{ROLE_LABELS[session.role].desc}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <select
                aria-label="Chuyển vai trò RBAC"
                value={session.role}
                onChange={(e) => void handleSwitchRole(e.target.value as MiraRole)}
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs focus:border-[#D82D8B] focus:ring-2 focus:ring-pink-500/20 focus:outline-none"
              >
                <option value="security_admin">Security Admin</option>
                <option value="risk_analyst">Risk Analyst</option>
                <option value="support_agent">Support Agent</option>
              </select>

              <button
                type="button"
                onClick={() => void fetchAllData(session.capabilities)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
              >
                <RefreshCw className={cn('size-3.5', loadingData && 'animate-spin text-[#D82D8B]')} />
                Làm mới
              </button>

              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 lg:hidden"
                aria-label="Đăng xuất"
              >
                <LogOut className="size-3.5" />
              </button>
            </div>
          </div>

          {/* Mobile Tab Strip */}
          <div className="flex gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 lg:hidden">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                    isActive
                      ? 'bg-[#D82D8B] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  )}
                >
                  <Icon className="size-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6">
          {/* Toast Notification */}
          {toast && (
            <div
              role="status"
              className={cn(
                'flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium shadow-xs',
                toast.type === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              )}
            >
              <span className="flex items-center gap-2">
                {toast.type === 'ok' ? (
                  <CheckCircle2 className="size-4 text-emerald-600" />
                ) : (
                  <AlertTriangle className="size-4 text-rose-600" />
                )}
                {toast.text}
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="cursor-pointer rounded p-0.5 hover:bg-black/5"
                aria-label="Đóng thông báo"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}

          {/* 4 KPI Summary Cards */}
          <section aria-label="Chỉ số tổng quan" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Tài khoản giám sát</span>
                <span className="rounded-lg bg-pink-50 p-1.5 text-[#D82D8B]">
                  <Users className="size-4" />
                </span>
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {intelList.length}
              </div>
              <p className="mt-1 text-xs text-slate-500">Hồ sơ người nhận trong hệ thống</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Blacklist & Watchlist</span>
                <span className="rounded-lg bg-rose-50 p-1.5 text-rose-600">
                  <ShieldAlert className="size-4" />
                </span>
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {blacklist.length}{' '}
                <span className="text-sm font-medium text-amber-700">
                  / {watchlistCount} theo dõi
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">Tài khoản bị chặn bởi SIMO/Admin</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Báo cáo cộng đồng</span>
                <span className="rounded-lg bg-amber-50 p-1.5 text-amber-700">
                  <AlertTriangle className="size-4" />
                </span>
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {scamReports.length}
              </div>
              <p className="mt-1 text-xs text-slate-500">Phản ánh lừa đảo đang chờ xử lý</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Số dư Ví Demo</span>
                <span className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700">
                  <Wallet className="size-4" />
                </span>
              </div>
              <div className="mt-2 text-xl font-bold text-[#A50064] tabular-nums">
                {walletView ? formatVnd(walletView.wallet_balance) : '—'}
              </div>
              <p className="mt-1 text-xs text-slate-500">Đồng bộ hai chiều với /app</p>
            </div>
          </section>

          {/* TAB 1: GIÁM SÁT TÀI KHOẢN & CHỈ SỐ ẨN */}
          {activeTab === 'intel' && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex flex-1 flex-wrap items-center gap-2.5">
                  <div className="relative min-w-[240px] flex-1">
                    <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-slate-400" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Tìm theo tên chủ tài khoản, số TK hoặc ngân hàng..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#D82D8B] focus:bg-white focus:ring-2 focus:ring-pink-500/20 focus:outline-none"
                    />
                  </div>
                  <select
                    aria-label="Lọc theo trạng thái rủi ro"
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as 'ALL' | ExternalIntelStatus)
                    }
                    className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                  >
                    <option value="ALL">Tất cả trạng thái</option>
                    <option value="CLEAN">An toàn (Clean)</option>
                    <option value="SIMO_WATCHLIST">Theo dõi (Watchlist)</option>
                    <option value="SIMO_BLACKLIST">Danh sách đen (Blacklist)</option>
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
                        on_us_cashout_ratio_15m: '',
                        off_us_60m_volume_vnd: '',
                        scam_archetype_hint: '',
                      })
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#D82D8B] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#b82274]"
                  >
                    <Plus className="size-4" />
                    Thêm tài khoản mới
                  </button>
                )}
              </div>

              {/* Intel Table */}
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-2xs">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
                      <th className="px-4 py-3">Tài khoản nhận</th>
                      <th className="px-4 py-3">Chủ tài khoản</th>
                      <th className="px-4 py-3">Trạng thái SIMO</th>
                      <th className="px-4 py-3">Độ tuổi TK</th>
                      <th className="px-4 py-3">Chỉ số hành vi (Ẩn)</th>
                      <th className="px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredIntel.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                          Không tìm thấy tài khoản nào khớp bộ lọc.
                        </td>
                      </tr>
                    ) : (
                      filteredIntel.map((item) => {
                        const st = STATUS_META[item.external_intel_status];
                        return (
                          <tr
                            key={item.recipient_key}
                            className="transition hover:bg-slate-50/80"
                          >
                            <td className="px-4 py-3.5 align-top">
                              <div className="font-mono text-xs font-bold text-slate-900">
                                {item.bank_or_wallet_code} · {item.account_number}
                              </div>
                              <div className="mt-0.5 text-xs text-slate-500">
                                {item.account_holder_type}
                                {item.is_verified_merchant && ' · Đã xác thực DN'}
                              </div>
                            </td>
                            <td className="px-4 py-3.5 align-top">
                              <div className="font-semibold text-slate-900">
                                {item.official_holder_name}
                              </div>
                              {item.active_scam_reports > 0 && (
                                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                  <AlertTriangle className="size-3" />
                                  {item.active_scam_reports} báo cáo cộng đồng
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 align-top">
                              <span
                                className={cn(
                                  'inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1',
                                  st.badge
                                )}
                              >
                                {st.label}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 align-top text-xs font-medium text-slate-700 tabular-nums">
                              {item.sensitive_masked ? (
                                <span className="inline-flex items-center gap-1 text-slate-400">
                                  <EyeOff className="size-3.5" /> Đã ẩn
                                </span>
                              ) : (
                                formatAccountAge(item.momo_tenure_or_first_seen_days)
                              )}
                            </td>
                            <td className="px-4 py-3.5 align-top text-xs text-slate-600 tabular-nums">
                              {item.sensitive_masked ? (
                                <span className="text-slate-400">Ẩn theo quyền Support Agent</span>
                              ) : (
                                <div className="space-y-0.5">
                                  <div>
                                    Số ví gửi/60p:{' '}
                                    <strong className="text-slate-900">
                                      {item.momo_fan_in_60m}
                                    </strong>
                                  </div>
                                  <div>
                                    Rút nhanh 15p:{' '}
                                    <strong className="text-slate-900">
                                      {item.on_us_cashout_ratio_15m ?? '—'}
                                    </strong>
                                  </div>
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right align-top">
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
                                        item.momo_tenure_or_first_seen_days ?? 30,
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
                                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#D82D8B] hover:text-[#A50064]"
                                >
                                  <Pencil className="size-3.5" />
                                  Chỉnh sửa
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400">Chỉ xem</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: VÍ & SỐ DƯ TÀI KHOẢN */}
          {activeTab === 'wallet' && walletView && (
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
                <h2 className="text-base font-bold text-slate-900">Thông tin Ví MoMo người dùng</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Dữ liệu trực tiếp từ trình mô phỏng Ví (/app)
                </p>

                <dl className="mt-5 divide-y divide-slate-100 text-sm">
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-slate-500">Mã định danh</dt>
                    <dd className="font-mono text-xs font-semibold text-slate-900">
                      {walletView.profile.id}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-slate-500">Họ và tên</dt>
                    <dd className="font-semibold text-slate-900">{walletView.profile.full_name}</dd>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-slate-500">Số điện thoại</dt>
                    <dd className="font-mono text-slate-900">{walletView.profile.phone}</dd>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-slate-500">Trạng thái eKYC</dt>
                    <dd>
                      <span
                        className={cn(
                          'inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1',
                          walletView.profile.verified_ekyc
                            ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                            : 'bg-amber-50 text-amber-800 ring-amber-600/20'
                        )}
                      >
                        {walletView.profile.verified_ekyc ? 'Đã xác thực' : 'Chưa xác thực'} ·{' '}
                        {walletView.profile.tier_label}
                      </span>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-slate-500">Số dư Ví MoMo</dt>
                    <dd className="font-mono text-base font-bold text-[#A50064] tabular-nums">
                      {formatVnd(walletView.wallet_balance)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-slate-500">Túi Thần Tài</dt>
                    <dd className="font-mono font-semibold text-amber-700 tabular-nums">
                      {formatVnd(walletView.lucky_bag_balance)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-slate-500">MoMo Xu</dt>
                    <dd className="font-mono font-semibold text-slate-900 tabular-nums">
                      {walletView.momo_xu === null ? '•••' : `${walletView.momo_xu} xu`}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
                <h2 className="text-base font-bold text-slate-900">Điều chỉnh số dư & eKYC</h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Mọi thay đổi được đồng bộ tức thì sang tab Ví MoMo (Dual-Store Sync).
                </p>

                {!canWriteWallet ? (
                  <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                    Vai trò <strong>{ROLE_LABELS[session.role].title}</strong> không có quyền{' '}
                    <code>wallet:write</code>. Hãy chuyển sang <strong>Security Admin</strong> ở góc
                    trên để điều chỉnh số dư.
                  </div>
                ) : (
                  <form onSubmit={handleSaveWallet} className="mt-5 space-y-4 text-sm">
                    <div>
                      <label
                        htmlFor="wallet-balance-input"
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Số dư Ví MoMo (VND)
                      </label>
                      <input
                        id="wallet-balance-input"
                        type="number"
                        min={0}
                        value={walletForm.wallet_balance}
                        onChange={(e) =>
                          setWalletForm({ ...walletForm, wallet_balance: Number(e.target.value) })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-slate-900 focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="wallet-lucky-input"
                          className="mb-1 block text-xs font-semibold text-slate-700"
                        >
                          Túi Thần Tài (VND)
                        </label>
                        <input
                          id="wallet-lucky-input"
                          type="number"
                          min={0}
                          value={walletForm.lucky_bag_balance}
                          onChange={(e) =>
                            setWalletForm({
                              ...walletForm,
                              lucky_bag_balance: Number(e.target.value),
                            })
                          }
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-slate-900 focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="wallet-xu-input"
                          className="mb-1 block text-xs font-semibold text-slate-700"
                        >
                          MoMo Xu
                        </label>
                        <input
                          id="wallet-xu-input"
                          type="number"
                          min={0}
                          value={walletForm.momo_xu}
                          onChange={(e) =>
                            setWalletForm({ ...walletForm, momo_xu: Number(e.target.value) })
                          }
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-slate-900 focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="wallet-tier-input"
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        Hạng tài khoản
                      </label>
                      <input
                        id="wallet-tier-input"
                        value={walletForm.tier_label}
                        onChange={(e) =>
                          setWalletForm({ ...walletForm, tier_label: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                      />
                    </div>

                    <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={walletForm.verified_ekyc}
                        onChange={(e) =>
                          setWalletForm({ ...walletForm, verified_ekyc: e.target.checked })
                        }
                        className="size-4 accent-[#D82D8B]"
                      />
                      Đã xác thực định danh điện tử (eKYC)
                    </label>

                    <button
                      type="submit"
                      className="w-full cursor-pointer rounded-xl bg-[#D82D8B] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#b82274]"
                    >
                      Lưu & Đồng bộ sang App Ví
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: BLACKLIST / WHITELIST / BÁO CÁO CỘNG ĐỒNG */}
          {activeTab === 'lists' && (
            <div className="space-y-5">
              <div className="grid gap-5 lg:grid-cols-2">
                {/* Blacklist */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                  <h2 className="text-sm font-bold text-rose-700">
                    Danh sách đen Blacklist ({blacklist.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Tài khoản trong danh sách này bị chặn ngay lập tức khi chuyển tiền.
                  </p>

                  {canWriteBlacklist && (
                    <div className="mt-4 grid grid-cols-12 gap-2">
                      <input
                        placeholder="Ngân hàng"
                        value={newBlacklist.bank}
                        onChange={(e) => setNewBlacklist({ ...newBlacklist, bank: e.target.value })}
                        className="col-span-3 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                      />
                      <input
                        placeholder="Số tài khoản"
                        value={newBlacklist.account}
                        onChange={(e) =>
                          setNewBlacklist({ ...newBlacklist, account: e.target.value })
                        }
                        className="col-span-4 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                      />
                      <input
                        placeholder="Lý do chặn"
                        value={newBlacklist.reason}
                        onChange={(e) =>
                          setNewBlacklist({ ...newBlacklist, reason: e.target.value })
                        }
                        className="col-span-3 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs focus:border-[#D82D8B] focus:bg-white focus:outline-none"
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
                        className="col-span-2 cursor-pointer rounded-xl bg-rose-600 px-2 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
                      >
                        Chặn
                      </button>
                    </div>
                  )}

                  <div className="mt-4 space-y-2">
                    {blacklist.map((item) => (
                      <div
                        key={item.recipient_key}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-mono font-bold text-slate-900">
                            {item.recipient_key}
                          </div>
                          <div className="mt-0.5 text-slate-500">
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
                            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            title="Gỡ khỏi Blacklist"
                            aria-label={`Gỡ ${item.recipient_key} khỏi Blacklist`}
                          >
                            <Trash2 className="size-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Whitelist */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                  <h2 className="text-sm font-bold text-emerald-700">
                    Danh sách tin cậy Whitelist ({whitelist.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Các tài khoản đã xác minh tin cậy, tránh báo nhầm cho người dùng.
                  </p>

                  {canWriteIntel && (
                    <div className="mt-4 grid grid-cols-12 gap-2">
                      <input
                        placeholder="Kênh (MOMO)"
                        value={newWhitelist.bank}
                        onChange={(e) => setNewWhitelist({ ...newWhitelist, bank: e.target.value })}
                        className="col-span-4 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                      />
                      <input
                        placeholder="Số tài khoản"
                        value={newWhitelist.account}
                        onChange={(e) =>
                          setNewWhitelist({ ...newWhitelist, account: e.target.value })
                        }
                        className="col-span-5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs focus:border-[#D82D8B] focus:bg-white focus:outline-none"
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
                        className="col-span-3 cursor-pointer rounded-xl bg-emerald-600 px-2 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
                      >
                        Tin cậy
                      </button>
                    </div>
                  )}

                  <div className="mt-4 space-y-2">
                    {whitelist.map((item) => {
                      const [wlBank = 'MOMO', wlAccount = item.recipient_key] =
                        item.recipient_key.split(':');
                      return (
                        <div
                          key={item.recipient_key}
                          className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <div className="font-mono font-bold text-slate-900">
                              {item.recipient_key}
                            </div>
                            <div className="mt-0.5 text-slate-500">
                              Nhãn: {item.label || 'Tin cậy'} · {item.verified ? 'Đã xác thực' : 'Chưa xác thực'}
                            </div>
                          </div>
                          {canWriteIntel && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleListAction(
                                  {
                                    action: 'remove_whitelist',
                                    bank_or_wallet_code: wlBank,
                                    account_number: wlAccount,
                                  },
                                  `Đã gỡ ${item.recipient_key} khỏi Whitelist`
                                )
                              }
                              className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                              title="Gỡ khỏi Whitelist"
                              aria-label={`Gỡ ${item.recipient_key} khỏi Whitelist`}
                            >
                              <Trash2 className="size-4" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Community Scam Reports */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                <h2 className="text-sm font-bold text-slate-900">
                  Báo cáo lừa đảo từ cộng đồng ({scamReports.length})
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Duyệt nhanh phản ánh từ người dùng Ví MoMo: nâng cấp lên Blacklist, giữ Watchlist
                  hoặc bỏ qua.
                </p>

                <div className="mt-4 space-y-2.5">
                  {scamReports.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">
                      Hiện chưa có báo cáo cộng đồng nào đang chờ xử lý.
                    </p>
                  ) : (
                    scamReports.map((item) => (
                      <div
                        key={item.recipient_key}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs"
                      >
                        <div>
                          <div className="font-mono font-bold text-slate-900">
                            {item.recipient_key} · {item.official_holder_name}
                          </div>
                          <div className="mt-0.5 text-slate-600">
                            Số báo cáo:{' '}
                            <strong className="text-amber-700">{item.active_scam_reports}</strong>
                            {item.scam_archetype_hint
                              ? ` · Dấu hiệu: ${item.scam_archetype_hint}`
                              : ''}
                          </div>
                        </div>

                        {canWriteBlacklist && (
                          <div className="flex flex-wrap items-center gap-2">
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
                              className="cursor-pointer rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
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
                              className="cursor-pointer rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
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
                              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              Bỏ qua (Clean)
                            </button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: AUDIT LOG & TRACE */}
          {activeTab === 'audit' && (
            <div className="space-y-4">
              {auditDenied ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
                  {auditDenied}
                </div>
              ) : (
                <div className="grid gap-5 lg:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                    <h2 className="text-sm font-bold text-slate-900">
                      Nhật ký kiểm toán (Audit Log · {auditLogs.length})
                    </h2>
                    <div className="mt-3 max-h-[540px] space-y-2 overflow-y-auto pr-1">
                      {auditLogs.length === 0 ? (
                        <p className="py-6 text-center text-xs text-slate-500">
                          Chưa có sự kiện audit nào.
                        </p>
                      ) : (
                        auditLogs.map((ev) => (
                          <div
                            key={ev.id}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-bold text-[#A50064]">
                                {ev.eventType}
                              </span>
                              <span className="text-slate-500 tabular-nums">
                                {new Date(ev.createdAt).toLocaleTimeString('vi-VN')}
                              </span>
                            </div>
                            <div className="mt-1 text-slate-600">
                              Vai trò: <strong className="text-slate-900">{ev.actorRole}</strong>
                              {ev.recipientKey ? ` · TK: ${ev.recipientKey}` : ''}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
                    <h2 className="text-sm font-bold text-slate-900">
                      Trace giao dịch & MIRA AI ({traces.length})
                    </h2>
                    <div className="mt-3 max-h-[540px] space-y-2 overflow-y-auto pr-1">
                      {traces.length === 0 ? (
                        <p className="py-6 text-center text-xs text-slate-500">
                          Chưa có trace nào được ghi nhận.
                        </p>
                      ) : (
                        traces.map((tr) => (
                          <div
                            key={tr.traceId}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono font-semibold text-slate-900">
                                {tr.routerDecision}
                              </span>
                              <span className="text-slate-500 tabular-nums">
                                {tr.latencyMs ?? 0} ms
                              </span>
                            </div>
                            <div className="mt-1 text-slate-600">
                              Quyết định:{' '}
                              <strong className="text-slate-900">{tr.finalDecision ?? '—'}</strong> ·
                              Trace: <span className="font-mono text-slate-500">{tr.traceId}</span>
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
      </div>

      {/* Slide-over Edit Intel Drawer */}
      {editingIntel && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px]"
          onClick={() => setEditingIntel(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-intel-title"
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 id="edit-intel-title" className="text-base font-bold text-slate-900">
                  Cập nhật hồ sơ tài khoản nhận
                </h2>
                <p className="text-xs text-slate-500">
                  Thay đổi ảnh hưởng trực tiếp tới điểm rủi ro 3 trụ cột trong Ví MoMo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingIntel(null)}
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Đóng"
              >
                <X className="size-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveIntel}
              className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-sm"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Ngân hàng / Ví
                  </label>
                  <input
                    required
                    value={editingIntel.bank_or_wallet_code}
                    onChange={(e) =>
                      setEditingIntel({ ...editingIntel, bank_or_wallet_code: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Số tài khoản / SĐT
                  </label>
                  <input
                    required
                    value={editingIntel.account_number}
                    onChange={(e) =>
                      setEditingIntel({ ...editingIntel, account_number: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tên chủ tài khoản chính thức (CoP)
                </label>
                <input
                  required
                  value={editingIntel.official_holder_name}
                  onChange={(e) =>
                    setEditingIntel({ ...editingIntel, official_holder_name: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Loại tài khoản
                  </label>
                  <select
                    value={editingIntel.account_holder_type}
                    onChange={(e) =>
                      setEditingIntel({
                        ...editingIntel,
                        account_holder_type: e.target.value as AccountHolderType,
                      })
                    }
                    className="w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                  >
                    <option value="INDIVIDUAL">Cá nhân (INDIVIDUAL)</option>
                    <option value="CORPORATE_MERCHANT">Doanh nghiệp / Tổ chức (CORPORATE_MERCHANT)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Trạng thái SIMO
                  </label>
                  <select
                    value={editingIntel.external_intel_status}
                    onChange={(e) =>
                      setEditingIntel({
                        ...editingIntel,
                        external_intel_status: e.target.value as ExternalIntelStatus,
                      })
                    }
                    className="w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                  >
                    <option value="CLEAN">An toàn (CLEAN)</option>
                    <option value="SIMO_WATCHLIST">Theo dõi (SIMO_WATCHLIST)</option>
                    <option value="SIMO_BLACKLIST">Danh sách đen (SIMO_BLACKLIST)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Độ tuổi tài khoản (ngày)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingIntel.momo_tenure_or_first_seen_days}
                    onChange={(e) =>
                      setEditingIntel({
                        ...editingIntel,
                        momo_tenure_or_first_seen_days: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Số ví gửi vào trong 60 phút
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editingIntel.momo_fan_in_60m}
                    onChange={(e) =>
                      setEditingIntel({ ...editingIntel, momo_fan_in_60m: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tỷ lệ rút ngay 15p (0.0 – 1.0)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={1}
                    placeholder="Ví dụ: 0.92"
                    value={editingIntel.on_us_cashout_ratio_15m}
                    onChange={(e) =>
                      setEditingIntel({ ...editingIntel, on_us_cashout_ratio_15m: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Lưu lượng rút ngân hàng 60p (VND)
                  </label>
                  <input
                    type="number"
                    min={0}
                    placeholder="Ví dụ: 50000000"
                    value={editingIntel.off_us_60m_volume_vnd}
                    onChange={(e) =>
                      setEditingIntel({ ...editingIntel, off_us_60m_volume_vnd: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Dấu hiệu kịch bản lừa đảo (tuỳ chọn)
                </label>
                <input
                  placeholder="Ví dụ: Giả danh Công an, Ví Mule..."
                  value={editingIntel.scam_archetype_hint}
                  onChange={(e) =>
                    setEditingIntel({ ...editingIntel, scam_archetype_hint: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:border-[#D82D8B] focus:bg-white focus:outline-none"
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={editingIntel.is_verified_merchant}
                  onChange={(e) =>
                    setEditingIntel({ ...editingIntel, is_verified_merchant: e.target.checked })
                  }
                  className="size-4 accent-[#D82D8B]"
                />
                Merchant / Đối tác đã xác thực chính thức
              </label>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingIntel(null)}
                  className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="cursor-pointer rounded-xl bg-[#D82D8B] px-5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#b82274]"
                >
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
