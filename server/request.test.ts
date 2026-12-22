import { describe, it, expect } from 'vitest'
import { parseGenerateRequest } from './request'

describe('parseGenerateRequest', () => {
  it('유효한 요청을 파싱한다', () => {
    expect(parseGenerateRequest({ prompt: '버튼', provider: 'google', apiKey: 'k' })).toEqual({
      ok: true,
      value: { prompt: '버튼', provider: 'google', apiKey: 'k' },
    })
  })

  it('provider가 없으면 anthropic을 기본값으로 쓴다', () => {
    const result = parseGenerateRequest({ prompt: '버튼' })
    expect(result).toEqual({ ok: true, value: { prompt: '버튼', provider: 'anthropic', apiKey: undefined } })
  })

  it('허용되지 않은 provider는 거부한다', () => {
    expect(parseGenerateRequest({ prompt: 'x', provider: 'constructor' })).toEqual({
      ok: false,
      error: 'Invalid provider',
    })
  })

  it('빈 prompt는 Prompt is required로 거부한다', () => {
    expect(parseGenerateRequest({ prompt: '' })).toEqual({ ok: false, error: 'Prompt is required' })
  })

  it('문자열이 아닌 prompt는 거부한다', () => {
    expect(parseGenerateRequest({ prompt: { a: 1 } })).toEqual({ ok: false, error: 'Prompt is required' })
  })

  it('너무 긴 prompt는 거부한다', () => {
    const result = parseGenerateRequest({ prompt: 'a'.repeat(10001) })
    expect(result).toEqual({ ok: false, error: 'Prompt가 너무 깁니다. 10000자 이하로 줄여주세요.' })
  })

  it('문자열이 아닌 apiKey는 거부한다', () => {
    expect(parseGenerateRequest({ prompt: 'x', apiKey: 123 })).toEqual({ ok: false, error: 'Invalid apiKey' })
  })

  it('빈 문자열 apiKey는 없는 것으로 취급한다', () => {
    const result = parseGenerateRequest({ prompt: 'x', apiKey: '' })
    expect(result).toEqual({ ok: true, value: { prompt: 'x', provider: 'anthropic', apiKey: undefined } })
  })

  it('객체가 아닌 본문은 거부한다', () => {
    expect(parseGenerateRequest(null)).toEqual({ ok: false, error: 'Invalid request body' })
    expect(parseGenerateRequest([])).toEqual({ ok: false, error: 'Invalid request body' })
  })
})
