import { describe, it, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePersistentState } from './usePersistentState';

describe('usePersistentState', () => {
  it('저장된 값이 없으면 초기값을 사용한다', () => {
    const { result } = renderHook(() => usePersistentState('k', 'init'));
    expect(result.current[0]).toBe('init');
  });

  it('저장된 값이 있으면 초기값 대신 사용한다', () => {
    localStorage.setItem('k', JSON.stringify('saved'));
    const { result } = renderHook(() => usePersistentState('k', 'init'));
    expect(result.current[0]).toBe('saved');
  });

  it('값이 바뀌면 localStorage에 저장한다', () => {
    const { result } = renderHook(() => usePersistentState('k', 'init'));
    act(() => result.current[1]('changed'));
    expect(result.current[0]).toBe('changed');
    expect(localStorage.getItem('k')).toBe('"changed"');
  });

  it('함수형 업데이트를 지원한다', () => {
    const { result } = renderHook(() => usePersistentState<number>('k', 1));
    act(() => result.current[1]((prev) => prev + 1));
    expect(localStorage.getItem('k')).toBe('2');
  });

  it('revive가 예외를 던지면 초기값으로 시작한다', () => {
    localStorage.setItem('k', JSON.stringify(1));
    const { result } = renderHook(() =>
      usePersistentState<string>('k', 'init', () => {
        throw new Error('invalid');
      }),
    );
    expect(result.current[0]).toBe('init');
  });

  it('새로 마운트하면 이전에 저장한 값을 복원한다 (새로고침)', () => {
    const first = renderHook(() => usePersistentState('k', 'init'));
    act(() => first.result.current[1]('persisted'));
    first.unmount();

    const second = renderHook(() => usePersistentState('k', 'init'));
    expect(second.result.current[0]).toBe('persisted');
  });
});
