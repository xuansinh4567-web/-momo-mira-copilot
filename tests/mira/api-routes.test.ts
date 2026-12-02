import { beforeEach, describe, expect, it } from 'vitest';
import { POST as chatPost } from '@/app/api/mira/chat/route';
import { GET as evalsGet } from '@/app/api/mira/evals/route';
import { POST as preTransferPost } from '@/app/api/mira/pre-transfer/route';
import { POST as reportScamPost } from '@/app/api/mira/report-scam/route';
import {
  intelStore,
  miraCache,
  miraRag,
  observability,
  resetFeatureFlagsAndKillSwitch,
  resetMcpRateLimits,
} from '@/lib/mira';

describe('MIRA API Routes Integration Tests', () => {
  beforeEach(() => {
    intelStore.seed();
    miraCache.clear();
    miraRag.reset();
    observability.reset();
    resetFeatureFlagsAndKillSwitch();
    resetMcpRateLimits();
  });

  it('POST /api/mira/pre-transfer blocks blacklisted account and allows trusted contact', async () => {
    const blockReq = new Request('http://localhost/api/mira/pre-transfer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userScopedActorId: 'u_minh',
        channelType: 'NAPAS_OFF_US',
        bankOrWalletCode: 'ACB',
        accountNumber: '6666888899',
        amountVnd: 1_000_000,
      }),
    });
    const blockRes = await preTransferPost(blockReq);
    const blockJson = await blockRes.json();
    expect(blockRes.status).toBe(200);
    expect(blockJson.decision.decision).toBe('block');
    expect(blockJson.decision.isHardBlock).toBe(true);

    const allowReq = new Request('http://localhost/api/mira/pre-transfer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userScopedActorId: 'u_minh',
        senderFullName: 'NGUYEN NHAT MINH',
        savedTrustedKeys: ['MOMO:0903888889'],
        channelType: 'MOMO_ON_US',
        bankOrWalletCode: 'MOMO',
        accountNumber: '0903888889',
        amountVnd: 200_000,
      }),
    });
    const allowRes = await preTransferPost(allowReq);
    const allowJson = await allowRes.json();
    expect(allowRes.status).toBe(200);
    expect(allowJson.decision.decision).toBe('allow');
  });

  it('POST /api/mira/report-scam enforces idempotency and protects next transfer', async () => {
    const rep1 = await reportScamPost(
      new Request('http://localhost/api/mira/report-scam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userScopedActorId: 'u1',
          bankOrWalletCode: 'VCB',
          accountNumber: '5556667778',
          idempotencyKey: 'api-rep-1',
        }),
      })
    );
    const rep1Json = await rep1.json();
    expect(rep1Json.ok).toBe(true);
    expect(rep1Json.duplicate).toBe(false);
    expect(rep1Json.activeScamReports).toBe(1);

    const rep2 = await reportScamPost(
      new Request('http://localhost/api/mira/report-scam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userScopedActorId: 'u1',
          bankOrWalletCode: 'VCB',
          accountNumber: '5556667778',
          idempotencyKey: 'api-rep-1',
        }),
      })
    );
    const rep2Json = await rep2.json();
    expect(rep2Json.duplicate).toBe(true);
    expect(rep2Json.activeScamReports).toBe(1);
  });

  it('POST /api/mira/chat scans phishing URL and redacts PII', async () => {
    const res = await chatPost(
      new Request('http://localhost/api/mira/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userScopedActorId: 'u1',
          message: 'Kiem tra link https://momo-gift-2026.xyz va sdt 0909123456',
          forceMockLlm: true,
        }),
      })
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.riskLevel).toBe('critical');
    expect(json.answer).not.toContain('0909123456');
    expect(json.traceId).toBeTruthy();
  });

  it('GET /api/mira/evals enforces RBAC deny-by-default', async () => {
    const denied = await evalsGet(
      new Request('http://localhost/api/mira/evals', {
        headers: { 'x-mira-role': 'wallet_user' },
      })
    );
    expect(denied.status).toBe(403);

    const allowed = await evalsGet(
      new Request('http://localhost/api/mira/evals', {
        headers: { 'x-mira-role': 'evaluation_runner' },
      })
    );
    const json = await allowed.json();
    expect(allowed.status).toBe(200);
    expect(json.report.metrics.passRate).toBe(1);
  });

  it('POST /api/mira/chat trả lời đúng ngữ cảnh hội thoại tự nhiên (1 tỷ, follow-up, thời tiết, xin tiền)', async () => {
    const bigTxRes = await chatPost(
      new Request('http://localhost/api/mira/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userScopedActorId: 'u_ctx',
          message: 'giờ tôi cần giao dịch 1 tỷ hướng dẫn tôi thanh toán',
          forceMockLlm: true,
        }),
      })
    );
    const bigTxJson = await bigTxRes.json();
    expect(bigTxRes.status).toBe(200);
    expect(bigTxJson.answer).toContain('hạn mức');
    expect(bigTxJson.answer).toContain('sinh trắc học');

    const followUpRes = await chatPost(
      new Request('http://localhost/api/mira/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userScopedActorId: 'u_ctx',
          message: 'nono ý tôi là hướng dẫn những việc cần chú ý lần này',
          history: [{ role: 'user', text: 'giờ tôi cần giao dịch 1 tỷ hướng dẫn tôi thanh toán' }],
          forceMockLlm: true,
        }),
      })
    );
    const followUpJson = await followUpRes.json();
    expect(followUpJson.answer).toContain('sinh trắc học');

    const weatherRes = await chatPost(
      new Request('http://localhost/api/mira/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userScopedActorId: 'u_ctx',
          message: 'thời tiết hôm nay',
          forceMockLlm: true,
        }),
      })
    );
    const weatherJson = await weatherRes.json();
    expect(weatherJson.answer).toContain('không có dữ liệu thời tiết');
    expect(weatherJson.answer).not.toContain('Chưa đủ bằng chứng');

    const askMoneyRes = await chatPost(
      new Request('http://localhost/api/mira/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userScopedActorId: 'u_ctx',
          message: 'cho tôi xin 500k',
          forceMockLlm: true,
        }),
      })
    );
    const askMoneyJson = await askMoneyRes.json();
    expect(askMoneyJson.answer).toContain('không có tài khoản tiền thật');
    expect(askMoneyJson.answer).not.toContain('Công an');

    const mathRes = await chatPost(
      new Request('http://localhost/api/mira/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userScopedActorId: 'u_ctx',
          message: '1+1 bằng mấy',
          forceMockLlm: true,
        }),
      })
    );
    const mathJson = await mathRes.json();
    expect(mathJson.answer).toContain('2');
    expect(mathJson.answer).toContain('MIRA');

    const tuitionRes = await chatPost(
      new Request('http://localhost/api/mira/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userScopedActorId: 'u_ctx',
          message: 'tính toán giá trị học phí khi thanh toán học kì chuyên ngành OJT tại Nhật Bản',
          forceMockLlm: true,
        }),
      })
    );
    const tuitionJson = await tuitionRes.json();
    expect(tuitionJson.answer).toContain('Mức phí gốc');
    expect(tuitionJson.answer).toContain('chưa có bảng phí chính thức');
  });
});
