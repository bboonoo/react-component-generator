// /api/generate, /api/generate/stream 요청 본문을 검증하는 순수 함수.
// Provider 타입은 클라이언트(src/types/index.ts)에도 따로 정의되어 있으니 함께 수정한다.
export const PROVIDERS = ['anthropic', 'google'] as const;
export type Provider = (typeof PROVIDERS)[number];

const MAX_PROMPT_LENGTH = 10000;
const MAX_API_KEY_LENGTH = 500;

export type ParsedRequest =
  | { ok: true; value: { prompt: string; apiKey: string | undefined; provider: Provider } }
  | { ok: false; error: string };

export function parseGenerateRequest(raw: unknown): ParsedRequest {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { ok: false, error: 'Invalid request body' };
  }
  const body = raw as Record<string, unknown>;

  const provider = body.provider ?? 'anthropic';
  if (typeof provider !== 'string' || !(PROVIDERS as readonly string[]).includes(provider)) {
    return { ok: false, error: 'Invalid provider' };
  }

  if (typeof body.prompt !== 'string' || !body.prompt) {
    return { ok: false, error: 'Prompt is required' };
  }
  if (body.prompt.length > MAX_PROMPT_LENGTH) {
    return { ok: false, error: 'Prompt가 너무 깁니다. 10000자 이하로 줄여주세요.' };
  }

  const apiKey = body.apiKey ?? undefined;
  if (apiKey !== undefined && (typeof apiKey !== 'string' || apiKey.length > MAX_API_KEY_LENGTH)) {
    return { ok: false, error: 'Invalid apiKey' };
  }

  return {
    ok: true,
    value: { prompt: body.prompt, apiKey: apiKey || undefined, provider: provider as Provider },
  };
}
