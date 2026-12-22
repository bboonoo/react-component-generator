import { describe, it, expect, vi, afterEach } from 'vitest';
import { loadFromStorage, saveToStorage } from './storage';

describe('loadFromStorage', () => {
  it('저장된 값이 없으면 fallback을 반환한다', () => {
    expect(loadFromStorage('missing', 'fallback')).toBe('fallback');
  });

  it('저장된 JSON을 파싱해 반환한다', () => {
    localStorage.setItem('k', JSON.stringify({ a: 1 }));
    expect(loadFromStorage('k', {})).toEqual({ a: 1 });
  });

  it('JSON이 깨져 있으면 fallback을 반환한다', () => {
    localStorage.setItem('k', '{broken');
    expect(loadFromStorage('k', 'fallback')).toBe('fallback');
  });

  it('revive 함수로 값을 변환한다', () => {
    localStorage.setItem('k', JSON.stringify('2026-01-01T00:00:00.000Z'));
    const result = loadFromStorage('k', new Date(0), (raw) => new Date(raw as string));
    expect(result).toEqual(new Date('2026-01-01T00:00:00.000Z'));
  });

  it('revive가 예외를 던지면 fallback을 반환한다', () => {
    localStorage.setItem('k', JSON.stringify(1));
    const result = loadFromStorage('k', 'fallback', () => {
      throw new Error('invalid');
    });
    expect(result).toBe('fallback');
  });
});

describe('saveToStorage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('값을 JSON으로 저장한다', () => {
    saveToStorage('k', { a: 1 });
    expect(localStorage.getItem('k')).toBe('{"a":1}');
  });

  it('저장소가 예외를 던져도 앱이 깨지지 않는다', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(() => saveToStorage('k', 'v')).not.toThrow();
  });
});
