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
    error?: { message?: string };
    promptFeedback?: { blockReason?: string };
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      finishReason?: string;
    }>;
  } | null;
  if (data?.error) {
    return { text: '', error: data.error.message ?? 'Gemini 스트림 오류' };
  }
  if (data?.promptFeedback?.blockReason) {
    return { text: '', error: `요청이 차단되었습니다 (${data.promptFeedback.blockReason})` };
  }
  const candidate = data?.candidates?.[0];
  if (!candidate) return null;
  const text = candidate.content?.parts?.map((part) => part.text ?? '').join('') ?? '';
  return { text, truncated: candidate.finishReason === 'MAX_TOKENS' };
}

export function encodeEvent(event: StreamEvent): string {
  return `${JSON.stringify(event)}\n`;
}

const TRUNCATED_MESSAGE = '생성된 코드가 너무 길어 잘렸습니다. 더 간단한 컴포넌트를 요청해주세요.';

/**
 * 업스트림 SSE 본문을 클라이언트용 NDJSON 이벤트 스트림으로 변환한다.
 * reader를 직접 잡고 cancel()에서 reader.cancel()을 호출해, 클라이언트가 끊으면 업스트림도 중단된다.
 * 업스트림 에러 객체에는 요청 URL(키 포함)이 담길 수 있어 throw된 에러는 고정 문구로만 전달한다.
 */
export function createNdjsonStream(
  body: ReadableStream<Uint8Array>,
  extract: (payload: string) => StreamChunk | null,
  finalize: (full: string) => string,
): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const reader = body.getReader();
  const parser = createSseParser();
  let full = '';
  let truncated = false;
  let upstreamError: string | null = null;

  // 페이로드를 처리해 delta 이벤트 문자열을 돌려준다
  const consume = (payloads: string[]): string => {
    let out = '';
    for (const payload of payloads) {
      const chunk = extract(payload);
      if (!chunk) continue;
      if (chunk.error) upstreamError = chunk.error;
      if (chunk.truncated) truncated = true;
      if (chunk.text) {
        full += chunk.text;
        out += encodeEvent({ type: 'delta', text: chunk.text });
      }
    }
    return out;
  };

  const finalEvent = (): string => {
    if (upstreamError) return encodeEvent({ type: 'error', error: `생성 중 오류가 발생했습니다: ${upstreamError}` });
    if (truncated) return encodeEvent({ type: 'error', error: TRUNCATED_MESSAGE });
    return encodeEvent({ type: 'done', code: finalize(full) });
  };

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        // 출력이 생기거나 끝날 때까지 업스트림을 읽는다 (출력 없이 pull이 끝나면 스트림이 멈출 수 있다)
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            // 개행 없이 끝난 마지막 줄과 디코더 잔여 바이트를 비운다
            const tail = consume(parser.feed(decoder.decode() + '\n'));
            controller.enqueue(encoder.encode(tail + finalEvent()));
            controller.close();
            return;
          }
          const out = consume(parser.feed(decoder.decode(value, { stream: true })));
          if (out) {
            controller.enqueue(encoder.encode(out));
            return;
          }
        }
      } catch {
        controller.enqueue(
          encoder.encode(encodeEvent({ type: 'error', error: '스트림 수신 중 오류가 발생했습니다. 다시 시도해주세요.' })),
        );
        controller.close();
      }
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
}
