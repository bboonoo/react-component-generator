import { describe, it, expect } from 'vitest'
import { isAllowedOrigin } from './cors'

describe('isAllowedOrigin', () => {
  it('Origin 헤더가 없는 요청(curl, 서버 간 호출)은 허용한다', () => {
    expect(isAllowedOrigin(null)).toBe(true)
  })

  it('localhost와 127.0.0.1은 포트와 무관하게 허용한다', () => {
    expect(isAllowedOrigin('http://localhost:5173')).toBe(true)
    expect(isAllowedOrigin('http://127.0.0.1:5174')).toBe(true)
  })

  it('외부 사이트 Origin은 거부한다', () => {
    expect(isAllowedOrigin('https://evil.example')).toBe(false)
  })

  it('localhost로 시작하는 위장 도메인은 거부한다', () => {
    expect(isAllowedOrigin('http://localhost.evil.example')).toBe(false)
  })
})
