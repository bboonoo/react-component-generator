import { describe, it, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useComponentGenerator } from './useComponentGenerator';

const STORAGE_KEY = 'rcg:components';

const stored = [
  { id: '1', prompt: '버튼', code: 'render(<A />)', createdAt: '2026-01-01T09:00:00.000Z' },
  { id: '2', prompt: '카드', code: 'render(<B />)', createdAt: '2026-01-02T09:00:00.000Z' },
];

describe('useComponentGenerator 영속화', () => {
  it('저장된 컴포넌트 목록을 복원하고 createdAt을 Date로 되돌린다', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    const { result } = renderHook(() => useComponentGenerator());

    expect(result.current.components).toHaveLength(2);
    expect(result.current.components[0].createdAt).toBeInstanceOf(Date);
  });

  it('컴포넌트를 삭제하면 저장소에도 반영한다', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => result.current.removeComponent('1'));

    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.map((c: { id: string }) => c.id)).toEqual(['2']);
  });

  it('전체 삭제하면 저장소도 비운다', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => result.current.clearAll());

    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual([]);
  });
});
