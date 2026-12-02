import { NextResponse } from 'next/server';
import { handleMiraBotRequest } from '@/lib/mira';
import { MiraIntent, MiraRole } from '@/types/mira-security';

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const message = typeof body.message === 'string' ? body.message : '';
    if (!message.trim()) {
      return NextResponse.json(
        { ok: false, error: 'Tin nhắn không được để trống.' },
        { status: 400 }
      );
    }

    const userScopedActorId =
      typeof body.userScopedActorId === 'string' && body.userScopedActorId.trim()
        ? body.userScopedActorId.trim()
        : 'wallet_user_default';

    const rawHistory = Array.isArray(body.history) ? body.history : [];
    const history = rawHistory
      .filter(
        (item): item is { role: 'user' | 'assistant'; text: string } =>
          Boolean(item) &&
          typeof item === 'object' &&
          ((item as { role?: unknown }).role === 'user' ||
            (item as { role?: unknown }).role === 'assistant') &&
          typeof (item as { text?: unknown }).text === 'string' &&
          (item as { text: string }).text.trim().length > 0
      )
      .slice(-6)
      .map((item) => ({ role: item.role, text: item.text.slice(0, 500) }));

    const answer = await handleMiraBotRequest({
      message,
      userScopedActorId,
      role: typeof body.role === 'string' ? (body.role as MiraRole) : 'mira_bot',
      locale: body.locale === 'en' ? 'en' : 'vi',
      sessionId: typeof body.sessionId === 'string' ? body.sessionId : undefined,
      intentHint: typeof body.intentHint === 'string' ? (body.intentHint as MiraIntent) : undefined,
      forceMockLlm: Boolean(body.forceMockLlm),
      history,
    });

    return NextResponse.json({ ok: true, ...answer });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Lỗi xử lý MIRA Chat.' },
      { status: 500 }
    );
  }
}
