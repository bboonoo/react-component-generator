import { describe, it, expect } from 'vitest'
import {
  createSseParser,
  extractAnthropicChunk,
  extractGoogleChunk,
  encodeEvent,
  createNdjsonStream,
} from './stream'

describe('createSseParser', () => {
  it('data: 줄의 페이로드를 꺼낸다', () => {
    const parser = createSseParser()
    expect(parser.feed('data: {"a":1}\n\n')).toEqual(['{"a":1}'])
  })

  it('청크 경계에서 잘린 줄을 이어붙인다', () => {
    const parser = createSseParser()
    expect(parser.feed('data: {"a"')).toEqual([])
    expect(parser.feed(':1}\n\n')).toEqual(['{"a":1}'])
  })

  it('event: 줄과 CRLF 줄바꿈은 무시/처리한다', () => {
    const parser = createSseParser()
    expect(parser.feed('event: content_block_delta\r\ndata: {"b":2}\r\n\r\n')).toEqual(['{"b":2}'])
  })

  it('한 청크에 담긴 여러 이벤트를 모두 꺼낸다', () => {
    const parser = createSseParser()
    expect(parser.feed('data: 1\n\ndata: 2\n\n')).toEqual(['1', '2'])
  })
})

describe('extractAnthropicChunk', () => {
  it('text_delta에서 텍스트를 꺼낸다', () => {
    const payload = JSON.stringify({
      type: 'content_block_delta',
      delta: { type: 'text_delta', text: 'const A' },
    })
    expect(extractAnthropicChunk(payload)).toEqual({ text: 'const A' })
  })

  it('텍스트가 없는 이벤트는 null을 반환한다', () => {
    expect(extractAnthropicChunk(JSON.stringify({ type: 'message_start' }))).toBeNull()
  })

  it('JSON이 아닌 페이로드는 null을 반환한다', () => {
    expect(extractAnthropicChunk('not json')).toBeNull()
  })
})

describe('extractAnthropicChunk 이상 신호', () => {
  it('스트림 중간 error 이벤트를 에러로 전달한다', () => {
    const payload = JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } });
    expect(extractAnthropicChunk(payload)).toEqual({ text: '', error: 'Overloaded' });
  });

  it('stop_reason이 max_tokens면 truncated를 true로 표시한다', () => {
    const payload = JSON.stringify({ type: 'message_delta', delta: { stop_reason: 'max_tokens' } });
    expect(extractAnthropicChunk(payload)).toEqual({ text: '', truncated: true });
  });

  it('정상 종료(end_turn)는 무시한다', () => {
    const payload = JSON.stringify({ type: 'message_delta', delta: { stop_reason: 'end_turn' } });
    expect(extractAnthropicChunk(payload)).toBeNull();
  });
});

describe('extractGoogleChunk', () => {
  it('parts의 텍스트를 이어붙여 꺼낸다', () => {
    const payload = JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'foo' }, { text: 'bar' }] } }],
    })
    expect(extractGoogleChunk(payload)).toEqual({ text: 'foobar', truncated: false })
  })

  it('finishReason이 MAX_TOKENS면 truncated를 true로 표시한다', () => {
    const payload = JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'x' }] }, finishReason: 'MAX_TOKENS' }],
    })
    expect(extractGoogleChunk(payload)).toEqual({ text: 'x', truncated: true })
  })

  it('candidates가 없으면 null을 반환한다', () => {
    expect(extractGoogleChunk(JSON.stringify({}))).toBeNull()
  })
})

describe('encodeEvent', () => {
  it('이벤트를 줄바꿈으로 끝나는 JSON 한 줄로 직렬화한다', () => {
    expect(encodeEvent({ type: 'delta', text: '가' })).toBe('{"type":"delta","text":"가"}\n')
  })
})

describe('extractGoogleChunk 이상 신호', () => {
  it('error 페이로드를 에러로 전달한다', () => {
    const payload = JSON.stringify({ error: { message: 'quota exceeded' } });
    expect(extractGoogleChunk(payload)).toEqual({ text: '', error: 'quota exceeded' });
  });

  it('안전 필터 차단(promptFeedback.blockReason)을 에러로 전달한다', () => {
    const payload = JSON.stringify({ promptFeedback: { blockReason: 'SAFETY' } });
    expect(extractGoogleChunk(payload)?.error).toContain('SAFETY');
  });
});

describe('createNdjsonStream', () => {
  const encoder = new TextEncoder();
  const finalize = (code: string) => `final:${code}`;
  const delta = (text: string) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\n\n`;
  const extract = extractGoogleChunk;

  function sourceOf(chunks: Array<string | Uint8Array>, opts: { onCancel?: () => void; failAfter?: boolean } = {}) {
    let i = 0;
    return new ReadableStream<Uint8Array>({
      pull(controller) {
        if (i < chunks.length) {
          const c = chunks[i++];
          controller.enqueue(typeof c === 'string' ? encoder.encode(c) : c);
        } else if (opts.failAfter) {
          controller.error(new Error('https://x?key=SECRET'));
        } else {
          controller.close();
        }
      },
      cancel: opts.onCancel,
    });
  }

  async function collect(stream: ReadableStream<Uint8Array>) {
    const text = await new Response(stream).text();
    return text.split('\n').filter(Boolean).map((line) => JSON.parse(line));
  }

  it('텍스트 청크마다 delta를 내고 끝에 finalize한 done을 낸다', async () => {
    const events = await collect(createNdjsonStream(sourceOf([delta('a'), delta('b')]), extract, finalize));
    expect(events).toEqual([
      { type: 'delta', text: 'a' },
      { type: 'delta', text: 'b' },
      { type: 'done', code: 'final:ab' },
    ]);
  });

  it('청크 경계에서 쪼개진 멀티바이트 문자를 온전히 복원한다', async () => {
    const bytes = encoder.encode(delta('가'));
    const cut = bytes.indexOf(0xea) + 1; // '가'의 첫 바이트 뒤에서 자른다
    const events = await collect(
      createNdjsonStream(sourceOf([bytes.slice(0, cut), bytes.slice(cut)]), extract, finalize),
    );
    expect(events).toEqual([
      { type: 'delta', text: '가' },
      { type: 'done', code: 'final:가' },
    ]);
  });

  it('업스트림 에러가 잘림보다 우선하고 done을 내지 않는다', async () => {
    const both = `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'x' }] }, finishReason: 'MAX_TOKENS' }] })}\n\ndata: ${JSON.stringify({ error: { message: 'boom' } })}\n\n`;
    const events = await collect(createNdjsonStream(sourceOf([both]), extract, finalize));
    const last = events[events.length - 1];
    expect(last.type).toBe('error');
    expect(last.error).toContain('boom');
    expect(events.some((e) => e.type === 'done')).toBe(false);
  });

  it('잘림(truncated)이면 error를 내고 done을 내지 않는다', async () => {
    const chunk = `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'x' }] }, finishReason: 'MAX_TOKENS' }] })}\n\n`;
    const events = await collect(createNdjsonStream(sourceOf([chunk]), extract, finalize));
    expect(events.at(-1)).toEqual({ type: 'error', error: '생성된 코드가 너무 길어 잘렸습니다. 더 간단한 컴포넌트를 요청해주세요.' });
    expect(events.some((e) => e.type === 'done')).toBe(false);
  });

  it('개행 없이 끝난 마지막 이벤트도 처리한다', async () => {
    const lastLine = `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text: 'x' }] }, finishReason: 'MAX_TOKENS' }] })}`;
    const events = await collect(createNdjsonStream(sourceOf([lastLine]), extract, finalize));
    expect(events.at(-1)?.type).toBe('error');
  });

  it('업스트림이 throw하면 내부 메시지를 숨기고 고정 문구 error를 낸다', async () => {
    const events = await collect(createNdjsonStream(sourceOf([delta('a')], { failAfter: true }), extract, finalize));
    const last = events.at(-1);
    expect(last.type).toBe('error');
    expect(JSON.stringify(last)).not.toContain('SECRET');
  });

  it('출력 스트림을 cancel하면 업스트림도 cancel한다', async () => {
    let cancelled = false;
    const stream = createNdjsonStream(
      sourceOf([delta('a'), delta('b')], { onCancel: () => { cancelled = true; } }),
      extract,
      finalize,
    );
    const reader = stream.getReader();
    await reader.read();
    await reader.cancel();
    expect(cancelled).toBe(true);
  });
});
