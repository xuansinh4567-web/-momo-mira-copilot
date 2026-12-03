import { MiraPermission, MiraRole, ToolAuthorization } from '@/types/mira-security';

const ROLE_PERMISSIONS: Record<MiraRole, ReadonlySet<MiraPermission>> = {
  wallet_user: new Set<MiraPermission>([
    'tool:scan_url_reputation',
    'tool:get_policy_evidence',
    'tool:lookup_recipient_intel',
    'tool:check_blacklist',
    'tool:check_whitelist',
    'tool:report_scam',
  ]),
  mira_bot: new Set<MiraPermission>([
    'tool:scan_url_reputation',
    'tool:get_policy_evidence',
    'tool:lookup_recipient_intel',
    'tool:check_blacklist',
    'tool:check_whitelist',
    'tool:get_risk_signals',
  ]),
  risk_engine: new Set<MiraPermission>([
    'tool:scan_url_reputation',
    'tool:get_policy_evidence',
    'tool:lookup_recipient_intel',
    'tool:check_blacklist',
    'tool:check_whitelist',
    'tool:get_risk_signals',
  ]),
  support_agent: new Set<MiraPermission>([
    'tool:scan_url_reputation',
    'tool:get_policy_evidence',
    'tool:lookup_recipient_intel',
    'tool:check_blacklist',
    'tool:check_whitelist',
    'tool:get_risk_signals',
    'tool:report_scam',
    'intel:read_sensitive',
    'wallet:read',
  ]),
  risk_analyst: new Set<MiraPermission>([
    'tool:scan_url_reputation',
    'tool:get_policy_evidence',
    'tool:lookup_recipient_intel',
    'tool:check_blacklist',
    'tool:check_whitelist',
    'tool:get_risk_signals',
    'tool:report_scam',
    'blacklist:write',
    'prompt_log:read',
    'trace:read_sensitive',
    'eval:run',
    'intel:read_sensitive',
    'intel:write',
    'wallet:read',
    'audit:read',
  ]),
  security_admin: new Set<MiraPermission>([
    'tool:scan_url_reputation',
    'tool:get_policy_evidence',
    'tool:lookup_recipient_intel',
    'tool:check_blacklist',
    'tool:check_whitelist',
    'tool:get_risk_signals',
    'tool:report_scam',
    'blacklist:write',
    'rule:write',
    'prompt_log:read',
    'trace:read_sensitive',
    'eval:run',
    'feature_flag:write',
    'kill_switch:trigger',
    'intel:read_sensitive',
    'intel:write',
    'wallet:read',
    'wallet:write',
    'audit:read',
  ]),
  evaluation_runner: new Set<MiraPermission>([
    'tool:scan_url_reputation',
    'tool:get_policy_evidence',
    'tool:lookup_recipient_intel',
    'tool:check_blacklist',
    'tool:check_whitelist',
    'tool:get_risk_signals',
    'eval:run',
  ]),
  audit_reader: new Set<MiraPermission>([
    'prompt_log:read',
    'trace:read_sensitive',
    'audit:read',
  ]),
  service_admin: new Set<MiraPermission>([
    'feature_flag:write',
    'kill_switch:trigger',
  ]),
};

/**
 * Server-side RBAC (Deny-by-Default, Least Privilege).
 */
export function authorize(role: MiraRole | undefined | null, permission: MiraPermission): ToolAuthorization {
  const checkedAt = new Date().toISOString();
  if (!role || !(role in ROLE_PERMISSIONS)) {
    return {
      allowed: false,
      role: (role as MiraRole) ?? 'wallet_user',
      permission,
      reason: `Deny-by-default: role "${String(role)}" không hợp lệ.`,
      checkedAt,
    };
  }

  const allowed = ROLE_PERMISSIONS[role].has(permission);
  return {
    allowed,
    role,
    permission,
    reason: allowed
      ? `Role "${role}" được cấp quyền "${permission}".`
      : `RBAC denied: role "${role}" không có quyền "${permission}".`,
    checkedAt,
  };
}
