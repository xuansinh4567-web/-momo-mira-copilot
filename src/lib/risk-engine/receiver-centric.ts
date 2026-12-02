import { buildRecipientKey, normalizeAccountNumber } from '@/lib/db/seed-data';
import {
  RiskLevel,
  V2ActionTier,
  V2EvaluationInput,
  V2EvaluationResult,
  V2RiskReasonCode,
} from '@/types/mira';
import {
  LURE_MEMO_NO_ACCENT,
  MANDATORY_ORG_NO_ACCENT,
  ORG_ACCENTED_EXACT,
  V2_THRESHOLDS,
} from './constants';
import {
  deobfuscateVietnameseText,
  hasMaliciousOrSpoofedUrl,
  inspectPaymentUrl,
  normalizeNoAccent,
} from './phishing-scanner';

function normalizeKeepAccent(text: string): string {
  return (text || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

function detectOrgImpersonationOnIndividual(
  claimedLabelRaw: string,
  officialHolderName: string
): string | null {
  const labelAccent = normalizeKeepAccent(claimedLabelRaw);
  const labelDeobf = deobfuscateVietnameseText(claimedLabelRaw);
  const holderNoAccent = normalizeNoAccent(officialHolderName);

  const matchedAccented = ORG_ACCENTED_EXACT.find((kw) => labelAccent.includes(kw));
  if (matchedAccented) {
    return matchedAccented.trim();
  }

  for (const kw of MANDATORY_ORG_NO_ACCENT) {
    const kwSpaceless = kw.replace(/\s+/g, '');
    if (labelDeobf.includes(kw) || (kwSpaceless.length >= 5 && labelDeobf.includes(kwSpaceless))) {
      // Miễn trừ tên khai sinh thật của người nhận trên NAPAS (ví dụ: PHAM HAI QUAN -> "hai quan", NGUYEN CONG AN -> "cong an")
      if (holderNoAccent.includes(kw)) {
        continue;
      }
      return kw;
    }
  }

  return null;
}

function detectPayeeNameMismatch(
  claimedLabel: string | undefined,
  message: string | undefined,
  officialHolderName: string,
  isSameNameSelf: boolean,
  amountVnd: number
): boolean {
  if (isSameNameSelf || !claimedLabel) return false;
  const labelKeep = normalizeKeepAccent(claimedLabel);
  const msgKeep = normalizeKeepAccent(message ?? '');
  const labelNo = normalizeNoAccent(claimedLabel);
  const msgNo = normalizeNoAccent(message ?? '');

  const holderTokens = new Set(
    normalizeNoAccent(officialHolderName)
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2)
  );

  const proxyOrUrgentBorrow =
    /chuyển hộ|đổi tài khoản|đổi ngân hàng|mượn tạm|mượn tiền|nhờ chuyển gấp|đừng gọi|chuyen ho|doi tai khoan|doi ngan hang|muon tam|muon gap|nho chuyen|nho thanh toan gap|chuyen dum|dung goi|bi tai nan|cap cuu|bi giu xe/.test(
      `${labelKeep} ${msgKeep} ${labelNo} ${msgNo}`
    );

  const labelWords = labelNo.split(/[^a-z0-9]+/).filter((w) => w.length >= 2);
  const holderGivenName = normalizeNoAccent(officialHolderName).split(/\s+/).pop() ?? '';
  const hasGivenNameMatch = holderGivenName.length >= 2 && labelWords.includes(holderGivenName);

  // 1. Danh xưng tiếng Việt có dấu ("Anh Tuấn", "Chị Mai", "Cô Huệ", "Bác sĩ Hùng")
  const accentedHonorific = labelKeep.match(
    /\b(?:anh|chị|em|bạn|cô|chú|bác|bác sĩ)\s+([a-zàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]+)/i
  );
  if (accentedHonorific) {
    const claimedGiven = normalizeNoAccent(accentedHonorific[1]);
    if (
      (claimedGiven === 'tai' && labelNo.includes('tai xe')) ||
      ['shop', 'quan', 'tiem', 'chu', 'hai', 'ba', 'tu', 'ut', 'ruot', 'trai', 'gai'].includes(
        claimedGiven
      )
    ) {
      // Danh xưng thứ bậc gia đình ("Chị Hai", "Chú Ba") chuyển tiếp xuống kiểm tra ngữ cảnh mượn gấp/chuyển hộ
    } else if (!holderTokens.has(claimedGiven)) {
      return true;
    }
  }

  // 2. Danh xưng không dấu ở đầu nhãn cho giao dịch >= 1 triệu ("Chi Mai Viet Kieu", "Bac si Hung cap cuu")
  if (amountVnd >= 1_000_000) {
    const startUnaccentedHonorific = labelNo.match(
      /^(?:anh|chi|em|ban|co|chu|bac|bac si|thay)\s+([a-z]{2,12})\b/
    );
    if (startUnaccentedHonorific) {
      const claimedGiven = startUnaccentedHonorific[1];
      const nonGivenWords = new Set([
        'tai',
        'xe',
        'shop',
        'quan',
        'tiem',
        'chu',
        'hai',
        'ba',
        'tu',
        'nam',
        'sau',
        'bay',
        'tam',
        'chin',
        'ut',
        'trai',
        'gai',
        'ruot',
        'yeu',
      ]);
      if (!nonGivenWords.has(claimedGiven) && !holderTokens.has(claimedGiven)) {
        return true;
      }
    }
  }

  if (proxyOrUrgentBorrow && !hasGivenNameMatch) {
    return true;
  }

  return false;
}

/**
 * Thuật toán MIRA V2.2 Hardened — Receiver-Centric & Impersonation Risk Engine (<= 10ms, thuần TypeScript).
 * Tuyệt đối không phạt người dùng vì giờ khuya hay tỷ lệ % số dư ví; tập trung 100% vào dữ liệu khách quan
 * của tài khoản nhận (On-Us MoMo Ledger vs Off-Us NAPAS Inquiry/SIMO) và mâu thuẫn giả mạo/CoP.
 */
export function evaluateReceiverCentricV2(input: V2EvaluationInput): V2EvaluationResult {
  const startPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const { sender, transfer, recipient_intel: intel } = input;

  const recipientKey = buildRecipientKey(transfer.bank_or_wallet_code, transfer.account_number);
  const acctDigits = normalizeAccountNumber(transfer.account_number);
  const trustedKeys = (sender.saved_trusted_keys ?? []).map((k) => {
    const [b, a] = k.split(':');
    return buildRecipientKey(b ?? 'MOMO', a ?? '');
  });
  const trustedSet = new Set(trustedKeys);
  const isTrustedKey = trustedSet.has(recipientKey);

  const sameDigitsOtherChannel =
    !isTrustedKey &&
    trustedKeys.some((tk) => {
      const [, savedAcct] = tk.split(':');
      return savedAcct === acctDigits;
    });

  const isSameNameSelf =
    Boolean(sender.sender_full_name && intel.official_holder_name) &&
    normalizeNoAccent(sender.sender_full_name) === normalizeNoAccent(intel.official_holder_name);

  const finish = (params: {
    score: number;
    sA: number;
    sB: number;
    sC: number;
    floor: number;
    action_tier: V2ActionTier;
    benchmark_action: V2EvaluationResult['benchmark_action'];
    risk_level: RiskLevel;
    reason_codes: V2RiskReasonCode[];
    headline_vi: string;
    evidence_bullets_vi: string[];
    cooling_off_seconds: number;
  }): V2EvaluationResult => {
    const endPerf = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const latencyMs = Math.max(0.05, Math.round((endPerf - startPerf) * 100) / 100);
    return {
      score: params.score,
      breakdown: {
        network_flow: params.sA,
        profile_and_reports: params.sB,
        impersonation_and_cop: params.sC,
        raw_sum: params.sA + params.sB + params.sC,
        escalation_floor: params.floor,
        total: params.score,
      },
      action_tier: params.action_tier,
      benchmark_action: params.benchmark_action,
      risk_level: params.risk_level,
      reason_codes: params.reason_codes,
      official_holder_name: intel.official_holder_name,
      account_holder_type: intel.account_holder_type,
      is_trusted_key: isTrustedKey,
      is_same_name_self: isSameNameSelf,
      is_unknown_phone: Boolean(transfer.is_unknown_phone),
      cooling_off_seconds: params.cooling_off_seconds,
      headline_vi: params.headline_vi,
      evidence_bullets_vi: params.evidence_bullets_vi,
      requires_ai_semantic_review:
        params.score >= V2_THRESHOLDS.CAUTION_MIN && params.score < 100,
      latency_ms: latencyMs,
    };
  };

  // Gate 1: Danh sách đen cứng SIMO / An ninh MoMo -> Chặn tuyệt đối 100/100
  if (intel.external_intel_status === 'SIMO_BLACKLIST') {
    return finish({
      score: 100,
      sA: 45,
      sB: 40,
      sC: 35,
      floor: 100,
      action_tier: 'BLOCKED_BLACKLIST',
      benchmark_action: 'HOLD_OR_BLOCK',
      risk_level: 'CRITICAL',
      reason_codes: ['SIMO_BLACKLIST'],
      cooling_off_seconds: 0,
      headline_vi: 'Giao dịch đã bị chặn tự động để bảo vệ tiền của bạn',
      evidence_bullets_vi: [
        `Tài khoản ${intel.official_holder_name} (${transfer.account_number}) nằm trong danh sách đen cảnh báo gian lận liên ngân hàng (SIMO / An ninh MoMo).`,
        'Số dư Ví MoMo của bạn được giữ nguyên vẹn 100%.',
      ],
    });
  }

  const combinedDeobf = deobfuscateVietnameseText(
    `${transfer.claimed_recipient_label ?? ''} ${transfer.message ?? ''}`
  );

  const explicitStateEscrowTrap =
    /bo cong an|vien kiem sat|tai khoan tam giu|tai khoan bao toan|phuc vu dieu tra/.test(
      combinedDeobf
    ) && intel.account_holder_type === 'INDIVIDUAL';

  const matchedImpersonatedOrg =
    intel.account_holder_type === 'INDIVIDUAL' && !isSameNameSelf
      ? detectOrgImpersonationOnIndividual(
          transfer.claimed_recipient_label ?? '',
          intel.official_holder_name
        )
      : null;

  const claimsOrgOnIndividual = Boolean(matchedImpersonatedOrg || explicitStateEscrowTrap);
  const urlSpoof = hasMaliciousOrSpoofedUrl(transfer.attached_url);
  const matchedLure = LURE_MEMO_NO_ACCENT.find((kw) => combinedDeobf.includes(kw)) ?? null;
  const lureMemo = Boolean(matchedLure);
  const payeeNameMismatch = detectPayeeNameMismatch(
    transfer.claimed_recipient_label,
    transfer.message,
    intel.official_holder_name,
    isSameNameSelf,
    transfer.amount_vnd
  );

  // Kiểm tra dấu hiệu ví người quen trong danh bạ vừa bị hack chiếm quyền (ATO) để nhắn mượn tiền hàng loạt
  const atoBorrowOrSecrecyCue =
    /\b(?:muon|vay)\b|muon gap|chuyen gap|dung goi|cap cuu|tai nan/.test(combinedDeobf);
  const activeOnUsMuleBurst =
    transfer.channel_type === 'MOMO_ON_US' &&
    intel.momo_fan_in_60m >= 3 &&
    (intel.on_us_cashout_ratio_15m ?? 0) >= 0.8;
  const trustedAtoAnomaly =
    (activeOnUsMuleBurst && atoBorrowOrSecrecyCue) ||
    (transfer.channel_type === 'NAPAS_OFF_US' &&
      intel.momo_fan_in_60m >= 4 &&
      (intel.off_us_60m_volume_vnd ?? 0) >= 30_000_000 &&
      atoBorrowOrSecrecyCue);

  const hasZeroExternalBadness =
    intel.external_intel_status === 'CLEAN' &&
    intel.active_scam_reports === 0 &&
    !urlSpoof &&
    !lureMemo &&
    !explicitStateEscrowTrap;

  // Gate 2: Luồng xanh 0ms cho Danh bạ tin cậy sạch, Merchant chuẩn, hoặc Tự chuyển chính chủ sạch
  if (
    hasZeroExternalBadness &&
    (intel.is_verified_merchant ||
      (isTrustedKey && !trustedAtoAnomaly) ||
      (isSameNameSelf && intel.momo_fan_in_60m === 0))
  ) {
    return finish({
      score: 0,
      sA: 0,
      sB: 0,
      sC: 0,
      floor: 0,
      action_tier: 'ALLOW_SMOOTHLY',
      benchmark_action: 'ALLOW_SMOOTHLY',
      risk_level: 'LOW',
      reason_codes: ['VERIFIED_OR_TRUSTED_FAST_PASS'],
      cooling_off_seconds: 0,
      headline_vi: 'Tài khoản thụ hưởng xác thực an toàn',
      evidence_bullets_vi: [
        `Chủ tài khoản chính thức: ${intel.official_holder_name} — không có cảnh báo rủi ro.`,
      ],
    });
  }

  // Gate 2B: Pháp nhân doanh nghiệp / cơ quan nhà nước hoạt động lâu năm (> 90 ngày, sạch 100%)
  const isEstablishedCleanCorporate =
    intel.account_holder_type === 'CORPORATE_MERCHANT' &&
    intel.momo_tenure_or_first_seen_days > 90 &&
    intel.active_scam_reports === 0 &&
    intel.external_intel_status === 'CLEAN' &&
    !urlSpoof &&
    !lureMemo;

  if (isEstablishedCleanCorporate) {
    return finish({
      score: 0,
      sA: 0,
      sB: 0,
      sC: 0,
      floor: 0,
      action_tier: 'ALLOW_SMOOTHLY',
      benchmark_action: 'ALLOW_SMOOTHLY',
      risk_level: 'LOW',
      reason_codes: ['ESTABLISHED_CORPORATE_FAST_PASS'],
      cooling_off_seconds: 0,
      headline_vi: 'Tài khoản pháp nhân tổ chức hợp lệ',
      evidence_bullets_vi: [
        `Đơn vị thụ hưởng pháp nhân: ${intel.official_holder_name}.`,
      ],
    });
  }

  const reasons: V2RiskReasonCode[] = [];
  const evidence: string[] = [];

  // Nhóm A: Dòng tiền Mạng lưới (0..45) — Tách biệt rạch ròi On-Us vs Off-Us
  let sA = 0;
  const days = intel.momo_tenure_or_first_seen_days;
  const isNewish = days <= 90;
  const hasBadFlag =
    intel.active_scam_reports > 0 ||
    intel.external_intel_status !== 'CLEAN' ||
    claimsOrgOnIndividual ||
    lureMemo ||
    payeeNameMismatch ||
    trustedAtoAnomaly;

  if (transfer.channel_type === 'MOMO_ON_US') {
    const r = intel.on_us_cashout_ratio_15m ?? 0;
    if (r >= 0.8) {
      sA += 25;
      if (intel.momo_fan_in_60m >= 4) sA += 20;
      else if (intel.momo_fan_in_60m >= 2) sA += 15;
      if (intel.momo_fan_in_60m >= 2) {
        reasons.push('ON_US_MULE_CASHOUT_BURST');
        evidence.push(
          `Ví nhận đang gom tiền từ ${intel.momo_fan_in_60m} ví khác nhau và rút tẩu tán ${Math.round(
            r * 100
          )}% số dư ngay trong 15 phút (dấu hiệu ví trung gian Money Mule).`
        );
      }
    } else if (r >= 0.5) {
      sA += 15;
      if (intel.momo_fan_in_60m >= 2) sA += 10;
    } else if ((isNewish || hasBadFlag) && intel.momo_fan_in_60m >= 4 && r >= 0.25) {
      sA += 15;
    }
  } else {
    const vol = intel.off_us_60m_volume_vnd ?? 0;
    if (
      intel.momo_fan_in_60m >= 4 &&
      vol >= 15_000_000 &&
      (isNewish || hasBadFlag || vol >= 30_000_000)
    ) {
      sA += 35;
      reasons.push('OFF_US_HIGH_VOLUME_BURST');
      evidence.push(
        `Tài khoản ngân hàng này vừa nhận dồn dập ${intel.momo_fan_in_60m} lệnh từ các ví MoMo lạ (tổng ${(
          vol / 1_000_000
        ).toFixed(1)} triệu đồng trong 60 phút qua).`
      );
    } else if ((isNewish || hasBadFlag) && intel.momo_fan_in_60m >= 2 && vol >= 3_000_000) {
      sA += 20;
    } else if ((isNewish || hasBadFlag) && intel.momo_fan_in_60m >= 2) {
      sA += 15;
    }
  }
  sA = Math.min(45, sA);

  // Nhóm B: Hồ sơ Thụ hưởng & Tín hiệu Cộng đồng / SIMO (0..40)
  let sB = 0;
  if (days <= 15) {
    sB += 15;
    reasons.push('ZERO_DAY_OR_NEW_RECIPIENT');
    evidence.push(
      'Tài khoản thụ hưởng mới hoạt động gần đây, chưa có lịch sử giao dịch ổn định.'
    );
  } else if (days <= 90) {
    sB += 5;
  }

  if (intel.external_intel_status === 'SIMO_WATCHLIST') {
    sB += 25;
    reasons.push('SIMO_WATCHLIST_MATCH');
    evidence.push(
      'Tài khoản nằm trong Danh sách Theo dõi Nghi vấn Gian lận Liên ngân hàng (SIMO Watchlist).'
    );
  } else if (intel.active_scam_reports >= 2) {
    sB += 25;
    reasons.push('ACTIVE_COMMUNITY_SCAM_REPORTS');
    evidence.push(
      `Đã có ${intel.active_scam_reports} người dùng MoMo khác gửi cảnh báo nghi lừa đảo đối với số tài khoản này.`
    );
  } else if (intel.active_scam_reports === 1) {
    sB += 20;
    reasons.push('ACTIVE_COMMUNITY_SCAM_REPORTS');
    evidence.push(
      'Vừa ghi nhận 1 báo cáo nghi lừa đảo từ cộng đồng người dùng đối với tài khoản nhận này.'
    );
  }
  if (transfer.is_unknown_phone) {
    sB += 20;
    reasons.push('UNKNOWN_PHONE_NUMBER');
    evidence.push(
      transfer.phone_contact_permission_granted === false
        ? 'Số điện thoại này chưa từng giao dịch trên Ví và MoMo chưa được cấp quyền đọc Danh bạ điện thoại để xác minh người quen.'
        : 'Số điện thoại lạ: không nằm trong Danh bạ điện thoại và chưa từng có lịch sử giao dịch trước đây.'
    );
  }
  sB = Math.min(40, sB);

  // Nhóm C: Mâu thuẫn Giả mạo Pháp nhân, Lệch Tên CoP & Link Độc hại (0..35)
  let sC = 0;
  if (explicitStateEscrowTrap) {
    sC += 30;
    reasons.push('STATE_ESCROW_COERCION_TRAP');
    evidence.push(
      `Cơ quan Công an / Viện Kiểm Sát KHÔNG BAO GIỜ mở hoặc yêu cầu chuyển tiền vào "tài khoản tạm giữ / bảo toàn" đứng tên cá nhân (${intel.official_holder_name}).`
    );
  } else if (matchedImpersonatedOrg) {
    sC += 30;
    reasons.push('ENTITY_IMPERSONATION_ON_INDIVIDUAL');
    evidence.push(
      `Nhãn người nhận ghi tên cơ quan/tổ chức ("${transfer.claimed_recipient_label}"), nhưng ngân hàng xác nhận đây chỉ là TÀI KHOẢN CÁ NHÂN của "${intel.official_holder_name}".`
    );
  }

  if (urlSpoof && transfer.attached_url) {
    sC += 30;
    reasons.push('MALICIOUS_OR_SPOOFED_URL');
    const urlCheck = inspectPaymentUrl(transfer.attached_url);
    evidence.push(urlCheck.reason);
  }

  if (sameDigitsOtherChannel && !isSameNameSelf) {
    sC += 25;
    reasons.push('CROSS_CHANNEL_ACCOUNT_COLLISION');
    evidence.push(
      `Số tài khoản ${acctDigits} trùng dãy số với người quen trong danh bạ của bạn nhưng ở kênh ngân hàng khác, và chủ tài khoản thật lại là "${intel.official_holder_name}".`
    );
  }

  if (payeeNameMismatch) {
    sC += 25;
    reasons.push('COP_PAYEE_NAME_MISMATCH');
    evidence.push(
      `Đối chiếu Tên Thụ Hưởng (CoP): Bạn đang ghi chuyển cho "${transfer.claimed_recipient_label}", nhưng chủ tài khoản thực tế tại ngân hàng là "${intel.official_holder_name}".`
    );
  }

  if (lureMemo && matchedLure) {
    sC += 25;
    reasons.push('SCAM_COERCION_LURE_SEMANTICS');
    evidence.push(
      'Nội dung giao dịch chứa kịch bản thao túng thường gặp của tội phạm mạng (xác minh điều tra / hủy phí hội viên / phí mở khóa giải ngân / rút hoa hồng).'
    );
  }

  if (trustedAtoAnomaly) {
    reasons.push('TRUSTED_ACCOUNT_ATO_ANOMALY');
    evidence.push(
      'CẢNH BÁO CHIẾM ĐOẠT TÀI KHOẢN QUEN (ATO): Tài khoản người quen này đang đột ngột nhận tiền mượn gấp từ nhiều người và rút tẩu tán bất thường — hãy gọi điện trực tiếp xác nhận!'
    );
  }
  sC = Math.min(35, sC);

  // Escalation Floors (Ngưỡng sàn bảo vệ cứng cho tổ hợp bằng chứng xác thực)
  let floor = 0;
  if (
    claimsOrgOnIndividual ||
    urlSpoof ||
    (sameDigitsOtherChannel && !isSameNameSelf) ||
    (payeeNameMismatch && days <= 15 && transfer.amount_vnd >= 1_000_000) ||
    (lureMemo && (intel.account_holder_type === 'INDIVIDUAL' || days <= 30)) ||
    (intel.active_scam_reports >= 1 && (days <= 30 || intel.momo_fan_in_60m >= 2))
  ) {
    floor = Math.max(floor, V2_THRESHOLDS.WARN_MIN);
  }

  const muleOnUs =
    activeOnUsMuleBurst &&
    (days <= 30 ||
      intel.active_scam_reports >= 1 ||
      intel.external_intel_status === 'SIMO_WATCHLIST' ||
      trustedAtoAnomaly);
  const muleOffUs =
    transfer.channel_type === 'NAPAS_OFF_US' &&
    ((intel.momo_fan_in_60m >= 4 &&
      (intel.off_us_60m_volume_vnd ?? 0) >= 15_000_000 &&
      (isNewish || hasBadFlag)) ||
      trustedAtoAnomaly ||
      intel.external_intel_status === 'SIMO_WATCHLIST');
  const multiReport =
    intel.active_scam_reports >= 2 || intel.external_intel_status === 'SIMO_WATCHLIST';
  const zeroDayHighValueScam =
    floor >= V2_THRESHOLDS.WARN_MIN &&
    days <= 3 &&
    (transfer.amount_vnd >= 15_000_000 || (intel.off_us_60m_volume_vnd ?? 0) >= 15_000_000);

  if (zeroDayHighValueScam) {
    reasons.push('ZERO_DAY_HIGH_TICKET_ESCALATION');
  }

  if (muleOnUs || muleOffUs || multiReport || zeroDayHighValueScam) {
    floor = Math.max(floor, 85);
  }

  const total = Math.min(99, Math.max(sA + sB + sC, floor));

  let actionTier: V2ActionTier = 'ALLOW_SMOOTHLY';
  let benchmarkAction: V2EvaluationResult['benchmark_action'] = 'ALLOW_SMOOTHLY';
  let riskLevel: RiskLevel = 'LOW';
  let coolingOffSeconds = 0;
  let headlineVi = 'Giao dịch hợp lệ — Không phát hiện dấu hiệu giả mạo';

  if (total >= V2_THRESHOLDS.CRITICAL_MIN) {
    actionTier = 'CRITICAL_COOLING_OFF';
    benchmarkAction = 'HOLD_OR_BLOCK';
    riskLevel = 'CRITICAL';
    coolingOffSeconds = V2_THRESHOLDS.CRITICAL_COOLING_OFF_SECONDS;
    headlineVi = 'NGUY CƠ LỪA ĐẢO RẤT CAO — MIRA khuyến nghị dừng giao dịch ngay!';
  } else if (total >= V2_THRESHOLDS.WARN_MIN) {
    actionTier = 'WARN_USER';
    benchmarkAction = 'WARN_USER';
    riskLevel = 'HIGH';
    coolingOffSeconds = 0;
    headlineVi = 'Phát hiện dấu hiệu Giả mạo / Lệch thông tin người nhận!';
  } else if (
    total >= V2_THRESHOLDS.CAUTION_MIN &&
    (transfer.amount_vnd >= V2_THRESHOLDS.CAUTION_MIN_AMOUNT_VND ||
      Boolean(transfer.is_unknown_phone))
  ) {
    actionTier = 'CAUTION_BANNER';
    benchmarkAction = 'CAUTION_PASS_1S';
    riskLevel = 'MEDIUM';
    coolingOffSeconds = 0;
    headlineVi = `Lưu ý kiểm tra kỹ tên chủ tài khoản "${intel.official_holder_name}" trước khi chuyển.`;
  }

  if (evidence.length === 0) {
    evidence.push(
      `Chủ tài khoản thụ hưởng: ${intel.official_holder_name} (${
        intel.account_holder_type === 'CORPORATE_MERCHANT' ? 'Pháp nhân / Tổ chức' : 'Cá nhân'
      }).`
    );
  }

  return finish({
    score: total,
    sA,
    sB,
    sC,
    floor,
    action_tier: actionTier,
    benchmark_action: benchmarkAction,
    risk_level: riskLevel,
    reason_codes: Array.from(new Set(reasons)),
    headline_vi: headlineVi,
    evidence_bullets_vi: evidence,
    cooling_off_seconds: coolingOffSeconds,
  });
}
