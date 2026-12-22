import { describe, it, expect } from 'vitest'
import { createNdjsonParser } from './ndjson'

describe('createNdjsonParser', () => {
  it('줄바꿈으로 끝난 JSON 줄을 객체로 파싱한다', () => {
    const parser = createNdjsonParser()
    expect(parser.feed('{"a":1}\n')).toEqual([{ a: 1 }])
  })

  it('청크 경계에서 잘린 줄을 이어붙인다', () => {
    const parser = createNdjsonParser()
    expect(parser.feed('{"a"')).toEqual([])
    expect(parser.feed(':1}\n{"b":2}\n')).toEqual([{ a: 1 }, { b: 2 }])
  })

  it('빈 줄과 깨진 JSON 줄은 건너뛴다', () => {
    const parser = createNdjsonParser()
    expect(parser.feed('\nnot json\n{"c":3}\n')).toEqual([{ c: 3 }])
  })
})
