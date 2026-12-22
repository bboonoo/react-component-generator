import { describe, it, expect } from 'vitest'
import {
  createSseParser,
  extractAnthropicChunk,
  extractGoogleChunk,
  encodeEvent,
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
