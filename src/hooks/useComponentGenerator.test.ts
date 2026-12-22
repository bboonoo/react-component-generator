import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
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

describe('useComponentGenerator 스트리밍', () => {
  const encoder = new TextEncoder();

  function mockStream() {
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        controller = c;
      },
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body)));
    return {
      send: (event: object) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`)),
      close: () => controller.close(),
    };
  }

  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  it('delta를 받는 동안 streamingCode가 누적된다', async () => {
    const stream = mockStream();
    const { result } = renderHook(() => useComponentGenerator());

    act(() => {
      void result.current.generate('버튼', undefined, 'google');
    });
    await act(async () => {
      stream.send({ type: 'delta', text: 'const A' });
      stream.send({ type: 'delta', text: ' = 1' });
    });

    await waitFor(() => expect(result.current.streamingCode).toBe('const A = 1'));
    expect(result.current.isLoading).toBe(true);
  });

  it('done 이벤트를 받으면 컴포넌트를 추가하고 스트리밍 상태를 비운다', async () => {
    const stream = mockStream();
    const { result } = renderHook(() => useComponentGenerator());

    act(() => {
      void result.current.generate('버튼', undefined, 'google');
    });
    await act(async () => {
      stream.send({ type: 'delta', text: 'x' });
      stream.send({ type: 'done', code: 'final code' });
      stream.close();
    });

    await waitFor(() => expect(result.current.components).toHaveLength(1));
    expect(result.current.components[0].code).toBe('final code');
    expect(result.current.streamingCode).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it('error 이벤트를 받으면 에러를 표시하고 컴포넌트를 추가하지 않는다', async () => {
    const stream = mockStream();
    const { result } = renderHook(() => useComponentGenerator());

    act(() => {
      void result.current.generate('버튼', undefined, 'google');
    });
    await act(async () => {
      stream.send({ type: 'error', error: '잘렸습니다' });
      stream.close();
    });

    await waitFor(() => expect(result.current.error).toBe('잘렸습니다'));
    expect(result.current.components).toHaveLength(0);
    expect(result.current.streamingCode).toBeNull();
    expect(result.current.isLoading).toBe(false);
  });

  it('HTTP 에러 응답이면 서버 에러 메시지를 표시한다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: '요청이 너무 많습니다.' }), { status: 429 }),
      ),
    );
    const { result } = renderHook(() => useComponentGenerator());

    await act(async () => {
      await result.current.generate('버튼', undefined, 'google');
    });

    expect(result.current.error).toBe('요청이 너무 많습니다.');
    expect(result.current.isLoading).toBe(false);
  });

  it('스트리밍 엔드포인트로 요청한다', async () => {
    mockStream();
    const { result } = renderHook(() => useComponentGenerator());

    act(() => {
      void result.current.generate('버튼', undefined, 'google');
    });

    expect(fetch).toHaveBeenCalledWith('/api/generate/stream', expect.any(Object));
  });
});

describe('useComponentGenerator 동시 요청과 취소', () => {
  const encoder = new TextEncoder();

  function makeStream() {
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        controller = c;
      },
    });
    return {
      res: new Response(body),
      send: (event: object) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`)),
      close: () => controller.close(),
    };
  }

  beforeEach(() => localStorage.clear())
  afterEach(() => vi.unstubAllGlobals())

  it('새 요청을 시작하면 이전 요청을 abort한다', async () => {
    const s1 = makeStream();
    const s2 = makeStream();
    const fetchMock = vi.fn().mockResolvedValueOnce(s1.res).mockResolvedValueOnce(s2.res);
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useComponentGenerator());

    act(() => {
      void result.current.generate('a', undefined, 'google');
    });
    act(() => {
      void result.current.generate('b', undefined, 'google');
    });

    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
    expect(fetchMock.mock.calls[1][1].signal.aborted).toBe(false);
  });

  it('먼저 시작한 요청이 끝나도 나중 요청이 진행 중이면 로딩 상태를 유지하고 결과를 반영하지 않는다', async () => {
    const s1 = makeStream();
    const s2 = makeStream();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(s1.res).mockResolvedValueOnce(s2.res));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => {
      void result.current.generate('a', undefined, 'google');
    });
    act(() => {
      void result.current.generate('b', undefined, 'google');
    });
    await act(async () => {
      s1.send({ type: 'done', code: 'A' });
      s1.close();
    });

    expect(result.current.isLoading).toBe(true);
    expect(result.current.streamingCode).not.toBeNull();
    expect(result.current.components).toHaveLength(0);

    await act(async () => {
      s2.send({ type: 'done', code: 'B' });
      s2.close();
    });

    await waitFor(() => expect(result.current.components).toHaveLength(1));
    expect(result.current.components[0].code).toBe('B');
    expect(result.current.isLoading).toBe(false);
  });

  it('언마운트하면 진행 중인 요청을 abort한다', async () => {
    const s1 = makeStream();
    const fetchMock = vi.fn().mockResolvedValueOnce(s1.res);
    vi.stubGlobal('fetch', fetchMock);
    const { result, unmount } = renderHook(() => useComponentGenerator());

    act(() => {
      void result.current.generate('a', undefined, 'google');
    });
    unmount();

    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);
  });

  it('done 이벤트 없이 스트림이 끝나면 에러를 표시한다', async () => {
    const s1 = makeStream();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(s1.res));
    const { result } = renderHook(() => useComponentGenerator());

    act(() => {
      void result.current.generate('a', undefined, 'google');
    });
    await act(async () => {
      s1.send({ type: 'delta', text: 'const A' });
      s1.close();
    });

    await waitFor(() => expect(result.current.error).toBe('응답이 중간에 끊겼습니다. 다시 시도해주세요.'));
    expect(result.current.components).toHaveLength(0);
    expect(result.current.isLoading).toBe(false);
  });
});
