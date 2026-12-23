import { chatCompletion, type ChatMessage } from '@/lib/clairmark/ai/router';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Endpoint interne au format OpenAI (/v1/chat/completions).
 * Utilise le routeur multi-fournisseurs Clairmark (pool gratuit, bascule auto).
 * Si `CLAIRMARK_AI_ENDPOINT_TOKEN` est défini, exige `Authorization: Bearer <token>`.
 * Aucun CORS : réservé aux appels serveur de Clairmark.
 */

function openAiError(status: number, message: string, type: string, code: string): Response {
  return new Response(JSON.stringify({ error: { message, type, code } }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function validMessages(value: unknown): ChatMessage[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 20) return null;
  const roles = new Set(['system', 'user', 'assistant']);
  const messages: ChatMessage[] = [];
  let totalChars = 0;
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') return null;
    const item = entry as { role?: unknown; content?: unknown };
    if (typeof item.role !== 'string' || !roles.has(item.role)) return null;
    if (typeof item.content !== 'string' || item.content.trim().length === 0) return null;
    totalChars += item.content.length;
    if (totalChars > 40_000) return null;
    messages.push({ role: item.role as ChatMessage['role'], content: item.content });
  }
  return messages;
}

export async function POST(request: Request): Promise<Response> {
  const expectedToken = process.env.CLAIRMARK_AI_ENDPOINT_TOKEN?.trim();
  if (expectedToken) {
    const header = request.headers.get('authorization') ?? '';
    if (header !== `Bearer ${expectedToken}`) {
      return openAiError(401, 'Jeton d’accès manquant ou invalide.', 'authentication_error', 'invalid_token');
    }
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return openAiError(400, 'Corps JSON invalide.', 'invalid_request_error', 'invalid_json');
  }
  const payload = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const messages = validMessages(payload.messages);
  if (!messages) {
    return openAiError(400, 'Champ "messages" invalide (1 à 20 messages texte, rôle system/user/assistant).', 'invalid_request_error', 'invalid_messages');
  }
  if (payload.stream === true) {
    return openAiError(400, 'Le mode stream n’est pas pris en charge par cet endpoint interne.', 'invalid_request_error', 'stream_not_supported');
  }
  const maxTokensRaw = Number(payload.max_tokens ?? payload.max_completion_tokens ?? 1024);
  const maxTokens = Number.isFinite(maxTokensRaw) ? Math.min(Math.max(Math.round(maxTokensRaw), 64), 1600) : 1024;
  const temperatureRaw = Number(payload.temperature ?? 0.2);
  const temperature = Number.isFinite(temperatureRaw) ? Math.min(Math.max(temperatureRaw, 0), 1) : 0.2;

  const result = await chatCompletion({ messages, maxTokens, temperature });
  if (!result.ok) {
    if (result.reason === 'off') {
      return openAiError(503, result.error, 'service_unavailable', 'ai_off');
    }
    return openAiError(502, result.error, 'upstream_error', result.reason);
  }

  const id = `chatcmpl-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return new Response(
    JSON.stringify({
      id,
      object: 'chat.completion',
      created: Math.floor(Date.now() / 1000),
      model: `${result.provider.id}/${result.provider.model}`,
      choices: [
        {
          index: 0,
          message: { role: 'assistant', content: result.content },
          finish_reason: 'stop',
        },
      ],
      usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 },
      clairmark: {
        provider: result.provider.id,
        provider_label: result.provider.label,
        duration_ms: result.durationMs,
      },
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'x-clairmark-ai-provider': result.provider.id,
      },
    },
  );
}

export async function GET(): Promise<Response> {
  return openAiError(405, 'Méthode non autorisée : utiliser POST.', 'invalid_request_error', 'method_not_allowed');
}
