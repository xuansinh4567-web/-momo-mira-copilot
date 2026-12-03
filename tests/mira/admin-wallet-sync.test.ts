import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { POST as intelPost } from '@/app/api/admin/intel/route';
import { createDefaultWalletState } from '@/data/mock-wallet';
import { getAdminPasscode } from '@/lib/admin/auth';
import {
  applyAdminIntelPatchToWallet,
  applyAdminListActionToWallet,
  mergeWalletSyncIntoAdminViews,
} from '@/lib/admin/intel-sync';
import { intelStore, observability } from '@/lib/mira';
import { evaluateWalletTransfer, resolveWalletTrustedKeys } from '@/lib/risk-engine';

describe('2-Way Sync giữa App Ví (/app) và Cổng Quản trị (/admin)', () => {
  beforeEach(() => {
    intelStore.seed();
    observability.reset();
  });

  it('Admin thêm tài khoản vào Blacklist -> /app lập tức chặn cứng 100/100 và gỡ Blacklist -> mở lại', () => {
    const baseWallet = createDefaultWalletState();

    // 1. Chặn STK mới hoàn toàn
    const blockedWallet = applyAdminListActionToWallet(baseWallet, {
      action: 'add_blacklist',
      bank_or_wallet_code: 'MBBANK',
      account_number: '9988776655',
      reason: 'DEMO_ADMIN_BLOCK',
    });

    const evalBlocked = evaluateWalletTransfer(blockedWallet, {
      channel: 'bank',
      bank_name: 'MB Bank',
      recipient_account: '9988776655',
      recipient_name: 'NGUYEN VAN TEST',
      amount: 500_000,
      message: 'Chuyen khoan thu',
    });
    expect(evalBlocked.action_tier).toBe('BLOCKED_BLACKLIST');
    expect(evalBlocked.score).toBe(100);

    // 2. Chặn cả người quen (Đạt Thành) -> Gate 1 vẫn chặn 100/100, gỡ ra -> an toàn lại
    const blockedKnown = applyAdminListActionToWallet(baseWallet, {
      action: 'add_blacklist',
      bank_or_wallet_code: 'MOMO',
      account_number: '0903888889',
      reason: 'SUSPECTED_ATO',
    });
    const evalKnownBlocked = evaluateWalletTransfer(blockedKnown, {
      channel: 'momo',
      recipient_account: '0903888889',
      recipient_name: 'Đạt Thành',
      amount: 200_000,
      message: 'Tiền ăn trưa',
    });
    expect(evalKnownBlocked.action_tier).toBe('BLOCKED_BLACKLIST');
    expect(evalKnownBlocked.score).toBe(100);

    const unblockedKnown = applyAdminListActionToWallet(blockedKnown, {
      action: 'remove_blacklist',
      bank_or_wallet_code: 'MOMO',
      account_number: '0903888889',
    });
    const evalKnownRestored = evaluateWalletTransfer(unblockedKnown, {
      channel: 'momo',
      recipient_account: '0903888889',
      recipient_name: 'Đạt Thành',
      amount: 200_000,
      message: 'Tiền ăn trưa',
    });
    expect(evalKnownRestored.action_tier).toBe('ALLOW_SMOOTHLY');
  });

  it('Báo cáo lừa đảo từ /app hiện ngay trong /admin scamReports kể cả khi server cold-start, và Admin nâng cấp Blacklist đồng bộ ngược về /app', () => {
    const reportedWallet = {
      ...createDefaultWalletState(),
      community_scam_reports: {
        'VCB:1122334455': 1,
      },
    };

    // Giả lập server Vercel cold-start trả về mảng trống chưa thấy báo cáo mới
    const mergedAdminViews = mergeWalletSyncIntoAdminViews(
      { intel: [], blacklist: [], whitelist: [], scamReports: [] },
      reportedWallet
    );
    expect(mergedAdminViews.scamReports.some((r) => r.recipient_key === 'VCB:1122334455')).toBe(
      true
    );
    expect(
      mergedAdminViews.scamReports.find((r) => r.recipient_key === 'VCB:1122334455')
        ?.active_scam_reports
    ).toBe(1);

    // Admin nâng cấp báo cáo lên Blacklist -> /app lập tức chặn 100/100
    const escalatedWallet = applyAdminListActionToWallet(reportedWallet, {
      action: 'resolve_report',
      bank_or_wallet_code: 'VCB',
      account_number: '1122334455',
      resolution: 'ESCALATE_BLACKLIST',
    });
    const evalEscalated = evaluateWalletTransfer(escalatedWallet, {
      channel: 'bank',
      bank_name: 'Vietcombank',
      recipient_account: '1122334455',
      recipient_name: 'LE VAN SCAM',
      amount: 1_000_000,
      message: 'Chuyen khoan',
    });
    expect(evalEscalated.action_tier).toBe('BLOCKED_BLACKLIST');

    // Admin DISMISS -> xóa báo cáo cộng đồng và trả về CLEAN
    const dismissedWallet = applyAdminListActionToWallet(reportedWallet, {
      action: 'resolve_report',
      bank_or_wallet_code: 'VCB',
      account_number: '1122334455',
      resolution: 'DISMISS',
    });
    expect(dismissedWallet.community_scam_reports?.['VCB:1122334455']).toBeUndefined();
    const afterDismissViews = mergeWalletSyncIntoAdminViews(
      { intel: [], blacklist: [], whitelist: [], scamReports: [] },
      dismissedWallet
    );
    expect(afterDismissViews.scamReports.length).toBe(0);
  });

  it('Admin chỉnh hồ sơ Intel & Whitelist đồng bộ ngay sang bộ tính rủi ro Ví', () => {
    const baseWallet = createDefaultWalletState();
    const patchedWallet = applyAdminIntelPatchToWallet(baseWallet, {
      bank_or_wallet_code: 'TPBANK',
      account_number: '02348877661',
      external_intel_status: 'SIMO_BLACKLIST',
      scam_archetype_hint: 'ADMIN_FLAGGED',
    });
    const evalPatched = evaluateWalletTransfer(patchedWallet, {
      channel: 'bank',
      bank_name: 'TPBank',
      recipient_account: '02348877661',
      recipient_name: 'PHAM HAI QUAN',
      amount: 1_000_000,
      message: 'Thanh toan',
    });
    expect(evalPatched.action_tier).toBe('BLOCKED_BLACKLIST');

    const addedWl = applyAdminListActionToWallet(baseWallet, {
      action: 'add_whitelist',
      bank_or_wallet_code: 'VCB',
      account_number: '5544332211',
    });
    expect(resolveWalletTrustedKeys(addedWl)).toContain('VCB:5544332211');

    const removedWl = applyAdminListActionToWallet(addedWl, {
      action: 'remove_whitelist',
      bank_or_wallet_code: 'VCB',
      account_number: '5544332211',
    });
    expect(resolveWalletTrustedKeys(removedWl)).not.toContain('VCB:5544332211');
  });

  it('POST /api/admin/intel resolve_report không trả 404 khi tài khoản chỉ mới có từ client cold-start', async () => {
    const req = new NextRequest('http://localhost/api/admin/intel', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-admin-passcode': getAdminPasscode(),
        'x-mira-role': 'security_admin',
      },
      body: JSON.stringify({
        action: 'resolve_report',
        bank_or_wallet_code: 'VCB',
        account_number: '7766554433',
        resolution: 'ESCALATE_BLACKLIST',
      }),
    });
    const res = await intelPost(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.item.external_intel_status).toBe('SIMO_BLACKLIST');
  });
});
