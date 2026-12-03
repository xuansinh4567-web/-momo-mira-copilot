import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { GET as auditGet } from '@/app/api/admin/audit/route';
import { GET as intelGet, PATCH as intelPatch, POST as intelPost } from '@/app/api/admin/intel/route';
import { GET as walletGet, PATCH as walletPatch } from '@/app/api/admin/wallet/route';
import { getAdminPasscode } from '@/lib/admin/auth';
import { intelStore, observability } from '@/lib/mira';

function makeAdminReq(
  url: string,
  options: { method?: string; role?: string; passcode?: string; body?: unknown } = {}
): NextRequest {
  const headers: Record<string, string> = {};
  if (options.passcode !== undefined) headers['x-admin-passcode'] = options.passcode;
  if (options.role) headers['x-mira-role'] = options.role;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  return new NextRequest(url, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

describe('Admin & Risk Ops API (/api/admin/*)', () => {
  const passcode = getAdminPasscode();

  beforeEach(() => {
    intelStore.seed();
    observability.reset();
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res1 = await intelGet(makeAdminReq('http://localhost/api/admin/intel'));
    const res2 = await walletGet(makeAdminReq('http://localhost/api/admin/wallet'));
    const res3 = await auditGet(makeAdminReq('http://localhost/api/admin/audit'));
    expect(res1.status).toBe(401);
    expect(res2.status).toBe(401);
    expect(res3.status).toBe(401);
  });

  it('allows support_agent to read internal admin fields (read-only) and blocks all writes', async () => {
    const intelRes = await intelGet(
      makeAdminReq('http://localhost/api/admin/intel', { passcode, role: 'support_agent' })
    );
    const intelJson = await intelRes.json();
    expect(intelRes.status).toBe(200);
    expect(intelJson.intel[0].sensitive_masked).toBe(false);
    expect(typeof intelJson.intel[0].momo_tenure_or_first_seen_days).toBe('number');

    const walletRes = await walletGet(
      makeAdminReq('http://localhost/api/admin/wallet', { passcode, role: 'support_agent' })
    );
    const walletJson = await walletRes.json();
    expect(walletRes.status).toBe(200);
    expect(walletJson.wallet.masked).toBe(false);
    expect(typeof walletJson.wallet.wallet_balance).toBe('number');

    const patchIntelRes = await intelPatch(
      makeAdminReq('http://localhost/api/admin/intel', {
        method: 'PATCH',
        passcode,
        role: 'support_agent',
        body: {
          bank_or_wallet_code: 'MOMO',
          account_number: '0903888889',
          momo_tenure_or_first_seen_days: 10,
        },
      })
    );
    expect(patchIntelRes.status).toBe(403);

    const auditRes = await auditGet(
      makeAdminReq('http://localhost/api/admin/audit', { passcode, role: 'support_agent' })
    );
    expect(auditRes.status).toBe(403);
  });

  it('allows risk_analyst to view & update account age and blacklist, but blocks wallet:write', async () => {
    const patchRes = await intelPatch(
      makeAdminReq('http://localhost/api/admin/intel', {
        method: 'PATCH',
        passcode,
        role: 'risk_analyst',
        body: {
          bank_or_wallet_code: 'MOMO',
          account_number: '0903888889',
          momo_tenure_or_first_seen_days: 7,
        },
      })
    );
    const patchJson = await patchRes.json();
    expect(patchRes.status).toBe(200);
    expect(patchJson.item.momo_tenure_or_first_seen_days).toBe(7);

    const blRes = await intelPost(
      makeAdminReq('http://localhost/api/admin/intel', {
        method: 'POST',
        passcode,
        role: 'risk_analyst',
        body: {
          action: 'add_blacklist',
          bank_or_wallet_code: 'MBBANK',
          account_number: '1122334455',
          reason: 'TEST_SCAM',
        },
      })
    );
    expect(blRes.status).toBe(200);

    const walletPatchRes = await walletPatch(
      makeAdminReq('http://localhost/api/admin/wallet', {
        method: 'PATCH',
        passcode,
        role: 'risk_analyst',
        body: { wallet_balance: 9_999_999 },
      })
    );
    expect(walletPatchRes.status).toBe(403);

    const auditRes = await auditGet(
      makeAdminReq('http://localhost/api/admin/audit', { passcode, role: 'risk_analyst' })
    );
    const auditJson = await auditRes.json();
    expect(auditRes.status).toBe(200);
    expect(auditJson.auditLogs.length).toBeGreaterThanOrEqual(2);
  });

  it('allows security_admin to update wallet balance and eKYC', async () => {
    const res = await walletPatch(
      makeAdminReq('http://localhost/api/admin/wallet', {
        method: 'PATCH',
        passcode,
        role: 'security_admin',
        body: { wallet_balance: 15_000_000, verified_ekyc: false },
      })
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.wallet.wallet_balance).toBe(15_000_000);
    expect(json.wallet.profile.verified_ekyc).toBe(false);
  });
});
