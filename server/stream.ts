// 스트리밍 응답 파싱/직렬화 순수 함수들. 부수효과가 없어 단위 테스트가 가능하다.

export interface StreamChunk {
  text: string;
  /** 출력 토큰 한도로 잘린 경우 true (Google: finishReason MAX_TOKENS, Anthropic: stop_reason max_tokens) */
  truncated?: boolean;
  /** 스트림 중간에 업스트림이 보낸 에러 메시지 */
  error?: string;
}

/** 클라이언트로 내려보내는 NDJSON 이벤트 */
export type StreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; code: string }
  | { type: 'error'; error: string };

/** SSE 텍스트 청크를 받아 `data:` 페이로드 목록을 돌려준다. 줄 경계에 걸친 입력은 버퍼링한다. */
export function createSseParser() {
  let buffer = '';
  return {
    feed(chunk: string): string[] {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      const payloads: string[] = [];
      for (const raw of lines) {
        const line = raw.replace(/\r$/, '');
        if (line.startsWith('data:')) payloads.push(line.slice(5).trim());
      }
      return payloads;
    },
  };
}

function parseJson(payload: string): unknown {
  try {
    return JSON.parse(payload);
  } catch {
    return null;
  }
}

export function extractAnthropicChunk(payload: string): StreamChunk | null {
  const data = parseJson(payload) as {
    type?: string;
    delta?: { type?: string; text?: string; stop_reason?: string };
    error?: { message?: string };
  } | null;
  if (data?.type === 'content_block_delta' && data.delta?.type === 'text_delta' && data.delta.text) {
    return { text: data.delta.text };
  }
  if (data?.type === 'error') {
    return { text: '', error: data.error?.message ?? 'Anthropic 스트림 오류' };
  }
  if (data?.type === 'message_delta' && data.delta?.stop_reason === 'max_tokens') {
    return { text: '', truncated: true };
  }
  return null;
}

export function extractGoogleChunk(payload: string): StreamChunk | null {
  const data = parseJson(payload) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      finishReason?: string;
    }>;
  } | null;
  const candidate = data?.candidates?.[0];
  if (!candidate) return null;
  const text = candidate.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
  return { text, truncated: candidate.finishReason === 'MAX_TOKENS' };
}

export function encodeEvent(event: StreamEvent): string {
  return `${JSON.stringify(event)}\n`;
}
