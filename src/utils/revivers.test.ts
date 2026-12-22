import { describe, it, expect } from 'vitest';
import {
  reviveComponents,
  reviveProvider,
  reviveString,
  reviveStringArray,
} from './revivers';

describe('reviveString', () => {
  it('문자열은 그대로 반환한다', () => {
    expect(reviveString('abc')).toBe('abc');
  });

  it('문자열이 아니면 예외를 던진다', () => {
    expect(() => reviveString(123)).toThrow();
  });
});

describe('reviveStringArray', () => {
  it('문자열 배열은 그대로 반환한다', () => {
    expect(reviveStringArray(['a', 'b'])).toEqual(['a', 'b']);
  });

  it('배열이 아니면 예외를 던진다', () => {
    expect(() => reviveStringArray('a')).toThrow();
  });

  it('문자열이 아닌 요소는 걸러낸다', () => {
    expect(reviveStringArray(['a', 1, null, 'b'])).toEqual(['a', 'b']);
  });
});

describe('reviveProvider', () => {
  it('허용된 Provider 값을 반환한다', () => {
    expect(reviveProvider('anthropic')).toBe('anthropic');
    expect(reviveProvider('google')).toBe('google');
  });

  it('알 수 없는 값이면 예외를 던진다', () => {
    expect(() => reviveProvider('openai')).toThrow();
  });
});

describe('reviveComponents', () => {
  const stored = {
    id: '1',
    prompt: '버튼',
    code: 'render(<A />)',
    createdAt: '2026-01-01T09:00:00.000Z',
  };

  it('createdAt 문자열을 Date로 복원한다', () => {
    const [component] = reviveComponents([stored]);
    expect(component.createdAt).toBeInstanceOf(Date);
    expect(component.createdAt.toISOString()).toBe(stored.createdAt);
  });

  it('형식이 잘못된 항목은 걸러낸다', () => {
    const result = reviveComponents([stored, { id: '2' }, null, 'x']);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('1');
  });

  it('날짜가 유효하지 않은 항목은 걸러낸다', () => {
    expect(reviveComponents([{ ...stored, createdAt: 'not-a-date' }])).toEqual([]);
  });

  it('배열이 아니면 예외를 던진다', () => {
    expect(() => reviveComponents({})).toThrow();
  });
});
