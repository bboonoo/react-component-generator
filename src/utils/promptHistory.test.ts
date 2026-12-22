import { describe, it, expect } from 'vitest';
import { MAX_HISTORY, addToHistory } from './promptHistory';

describe('addToHistory', () => {
  it('새 프롬프트를 맨 앞에 추가한다', () => {
    expect(addToHistory(['a'], 'b')).toEqual(['b', 'a']);
  });

  it('중복된 프롬프트는 기존 항목을 지우고 맨 앞으로 옮긴다', () => {
    expect(addToHistory(['a', 'b', 'c'], 'b')).toEqual(['b', 'a', 'c']);
  });

  it('앞뒤 공백을 제거해 저장한다', () => {
    expect(addToHistory([], '  hello  ')).toEqual(['hello']);
  });

  it('빈 프롬프트는 추가하지 않는다', () => {
    expect(addToHistory(['a'], '   ')).toEqual(['a']);
  });

  it('최대 개수를 넘으면 가장 오래된 항목부터 버린다', () => {
    expect(addToHistory(['b', 'a'], 'c', 2)).toEqual(['c', 'b']);
  });

  it('기본 최대 개수는 20이다', () => {
    expect(MAX_HISTORY).toBe(20);
  });

  it('원본 배열을 변경하지 않는다', () => {
    const history = ['a'];
    addToHistory(history, 'b');
    expect(history).toEqual(['a']);
  });
});
