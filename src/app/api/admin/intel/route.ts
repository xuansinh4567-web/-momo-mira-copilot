import { NextRequest, NextResponse } from 'next/server';
import { presentIntelForRole, requireAdminSession } from '@/lib/admin/auth';
import { intelStore } from '@/lib/mira/intel-store';
import { observability } from '@/lib/mira/observability';
import { AccountHolderType, ExternalIntelStatus } from '@/types/mira';

export async function GET(req: NextRequest) {
  const gate = await requireAdminSession(req, 'tool:lookup_recipient_intel');
  if (!gate.ok) {
    return NextResponse.json({ ok: false, error: gate.error }, { status: gate.status });
  }

  const allIntel = intelStore
    .listAllIntel()
    .map((item) => presentIntelForRole(item, gate.session.role));

  const blacklist = intelStore.listBlacklist();
  const whitelist = intelStore.listWhitelist('default_user');
  const scamReports = allIntel.filter(
    (item) =>
      item.active_scam_reports > 0 || item.external_intel_status === 'SIMO_WATCHLIST'
  );

  return NextResponse.json({
    ok: true,
    role: gate.session.role,
    intel: allIntel,
    blacklist,
    whitelist,
    scamReports,
  });
}

export async function PATCH(req: NextRequest) {
  const gate = await requireAdminSession(req, 'intel:write');
  if (!gate.ok) {
    return NextResponse.json({ ok: false, error: gate.error }, { status: gate.status });
  }

  try {
    const body = (await req.json()) as {
      bank_or_wallet_code?: string;
      account_number?: string;
      official_holder_name?: string;
      account_holder_type?: AccountHolderType;
      is_verified_merchant?: boolean;
      external_intel_status?: ExternalIntelStatus;
      momo_tenure_or_first_seen_days?: number;
      momo_fan_in_60m?: number;
      on_us_cashout_ratio_15m?: number | null;
      off_us_60m_volume_vnd?: number | null;
      active_scam_reports?: number;
      scam_archetype_hint?: string | null;
    };

    if (!body.bank_or_wallet_code || !body.account_number) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu bank_or_wallet_code hoặc account_number.' },
        { status: 400 }
      );
    }

    const before = intelStore.lookupRecipient(body.bank_or_wallet_code, body.account_number);
    const updated = intelStore.upsertRecipientIntel({
      bank_or_wallet_code: body.bank_or_wallet_code,
      account_number: body.account_number,
      official_holder_name: body.official_holder_name,
      account_holder_type: body.account_holder_type,
      is_verified_merchant: body.is_verified_merchant,
      external_intel_status: body.external_intel_status,
      momo_tenure_or_first_seen_days:
        typeof body.momo_tenure_or_first_seen_days === 'number'
          ? Math.max(0, Math.round(body.momo_tenure_or_first_seen_days))
          : undefined,
      momo_fan_in_60m:
        typeof body.momo_fan_in_60m === 'number'
          ? Math.max(0, Math.round(body.momo_fan_in_60m))
          : undefined,
      on_us_cashout_ratio_15m:
        body.on_us_cashout_ratio_15m === null
          ? null
          : typeof body.on_us_cashout_ratio_15m === 'number'
            ? Math.min(1, Math.max(0, body.on_us_cashout_ratio_15m))
            : undefined,
      off_us_60m_volume_vnd:
        body.off_us_60m_volume_vnd === null
          ? null
          : typeof body.off_us_60m_volume_vnd === 'number'
            ? Math.max(0, Math.round(body.off_us_60m_volume_vnd))
            : undefined,
      active_scam_reports:
        typeof body.active_scam_reports === 'number'
          ? Math.max(0, Math.round(body.active_scam_reports))
          : undefined,
      scam_archetype_hint: body.scam_archetype_hint,
    });

    observability.recordAudit({
      traceId: observability.createId('adm'),
      eventType: 'ADMIN_INTEL_UPDATED',
      actorRole: gate.session.role,
      userScopedActorId: `admin:${gate.session.role}`,
      recipientKey: updated.recipient_key,
      metadata: {
        tenureBefore: before.momo_tenure_or_first_seen_days,
        tenureAfter: updated.momo_tenure_or_first_seen_days,
        statusBefore: before.external_intel_status,
        statusAfter: updated.external_intel_status,
      },
    });

    return NextResponse.json({
      ok: true,
      item: presentIntelForRole(updated, gate.session.role),
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Không thể cập nhật hồ sơ tài khoản.' },
      { status: 400 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?:
        | 'add_blacklist'
        | 'remove_blacklist'
        | 'add_whitelist'
        | 'remove_whitelist'
        | 'resolve_report';
      bank_or_wallet_code?: string;
      account_number?: string;
      reason?: string;
      resolution?: 'ESCALATE_BLACKLIST' | 'MARK_WATCHLIST' | 'DISMISS';
    };

    const action = body.action;
    const bankCode = body.bank_or_wallet_code ?? '';
    const acct = body.account_number ?? '';

    if (!action || !bankCode || !acct) {
      return NextResponse.json(
        { ok: false, error: 'Thiếu action, bank_or_wallet_code hoặc account_number.' },
        { status: 400 }
      );
    }

    const requiredPerm =
      action === 'add_whitelist' || action === 'remove_whitelist'
        ? 'intel:write'
        : 'blacklist:write';

    const gate = await requireAdminSession(req, requiredPerm);
    if (!gate.ok) {
      return NextResponse.json({ ok: false, error: gate.error }, { status: gate.status });
    }

    if (action === 'add_blacklist') {
      const entry = intelStore.addBlacklistEntry({
        bank_or_wallet_code: bankCode,
        account_number: acct,
        reason: body.reason?.trim() || 'ADMIN_MANUAL_BLACKLIST',
        source: 'ADMIN',
      });
      observability.recordAudit({
        traceId: observability.createId('adm'),
        eventType: 'BLACKLIST_UPDATED',
        actorRole: gate.session.role,
        userScopedActorId: `admin:${gate.session.role}`,
        recipientKey: entry.recipient_key,
        metadata: { action: 'ADD', reason: entry.reason },
      });
      return NextResponse.json({ ok: true, entry });
    }

    if (action === 'remove_blacklist') {
      const removed = intelStore.removeBlacklistEntry(bankCode, acct);
      observability.recordAudit({
        traceId: observability.createId('adm'),
        eventType: 'BLACKLIST_UPDATED',
        actorRole: gate.session.role,
        userScopedActorId: `admin:${gate.session.role}`,
        recipientKey: `${bankCode}:${acct}`,
        metadata: { action: 'REMOVE', removed },
      });
      return NextResponse.json({ ok: true, removed });
    }

    if (action === 'add_whitelist') {
      const entry = intelStore.addWhitelistEntry('default_user', bankCode, acct);
      observability.recordAudit({
        traceId: observability.createId('adm'),
        eventType: 'ADMIN_WHITELIST_UPDATED',
        actorRole: gate.session.role,
        userScopedActorId: `admin:${gate.session.role}`,
        recipientKey: entry.recipient_key,
        metadata: { action: 'ADD' },
      });
      return NextResponse.json({ ok: true, entry });
    }

    if (action === 'remove_whitelist') {
      const removed = intelStore.removeWhitelistEntry('default_user', bankCode, acct);
      observability.recordAudit({
        traceId: observability.createId('adm'),
        eventType: 'ADMIN_WHITELIST_UPDATED',
        actorRole: gate.session.role,
        userScopedActorId: `admin:${gate.session.role}`,
        recipientKey: `${bankCode}:${acct}`,
        metadata: { action: 'REMOVE', removed },
      });
      return NextResponse.json({ ok: true, removed });
    }

    if (action === 'resolve_report') {
      const resolution = body.resolution ?? 'MARK_WATCHLIST';
      const updated = intelStore.resolveScamReport(bankCode, acct, resolution);
      if (!updated) {
        return NextResponse.json(
          { ok: false, error: 'Không tìm thấy hồ sơ tài khoản để xử lý.' },
          { status: 404 }
        );
      }
      observability.recordAudit({
        traceId: observability.createId('adm'),
        eventType: 'ADMIN_SCAM_REPORT_RESOLVED',
        actorRole: gate.session.role,
        userScopedActorId: `admin:${gate.session.role}`,
        recipientKey: updated.recipient_key,
        metadata: { resolution, statusAfter: updated.external_intel_status },
      });
      return NextResponse.json({
        ok: true,
        item: presentIntelForRole(updated, gate.session.role),
      });
    }

    return NextResponse.json({ ok: false, error: 'Action không được hỗ trợ.' }, { status: 400 });
  } catch {
    return NextResponse.json({ ok: false, error: 'Lỗi xử lý yêu cầu.' }, { status: 400 });
  }
}
