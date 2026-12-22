import { useState, useCallback, useEffect, useRef } from 'react';
import type { GeneratedComponent, Provider } from '../types';
import { reviveComponents } from '../utils/revivers';
import { usePersistentState } from './usePersistentState';
import { createNdjsonParser } from '../utils/ndjson';
import { createFrameBatcher } from '../utils/frameBatcher';

// 델타를 프레임당 한 번만 상태에 반영해 리렌더 횟수를 줄인다.
const scheduleFrame = (cb: () => void): number =>
  typeof requestAnimationFrame === 'function'
    ? requestAnimationFrame(cb)
    : (setTimeout(cb, 16) as unknown as number);
const cancelFrame = (id: number) =>
  typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame(id) : clearTimeout(id);

type StreamEvent =
  | { type: 'delta'; text: string }
  | { type: 'done'; code: string }
  | { type: 'error'; error: string };

interface UseComponentGeneratorReturn {
  components: GeneratedComponent[];
  isLoading: boolean;
  error: string | null;
  /** 스트리밍 중 누적된 코드. 스트리밍 중이 아니면 null */
  streamingCode: string | null;
  generate: (prompt: string, apiKey: string | undefined, provider: Provider) => Promise<void>;
  removeComponent: (id: string) => void;
  clearAll: () => void;
}

export function useComponentGenerator(): UseComponentGeneratorReturn {
  const [components, setComponents] = usePersistentState<GeneratedComponent[]>(
    'rcg:components',
    [],
    reviveComponents,
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [streamingCode, setStreamingCode] = useState<string | null>(null);

  // 진행 중인 요청의 AbortController. 새 요청 시작이나 언마운트 때 이전 요청을 끊는다.
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const generate = useCallback(async (prompt: string, apiKey: string | undefined, provider: Provider) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    // 더 새로운 요청이 시작되었거나 언마운트되면 이 요청의 결과는 버린다.
    const isActive = () => abortRef.current === controller && !controller.signal.aborted;

    setIsLoading(true);
    setError(null);
    setStreamingCode('');

    const batcher = createFrameBatcher(
      (text) => setStreamingCode((prev) => (prev ?? '') + text),
      scheduleFrame,
      cancelFrame,
    );

    try {
      const res = await fetch('/api/generate/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, ...(apiKey && { apiKey }), provider }),
        signal: controller.signal,
      });

      if (!isActive()) return;

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to generate component');
      }

      const parser = createNdjsonParser<StreamEvent>();
      const decoder = new TextDecoder();
      const reader = res.body.getReader();
      let finalCode: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!isActive()) {
          void reader.cancel().catch(() => {});
          return;
        }
        for (const event of parser.feed(decoder.decode(value, { stream: true }))) {
          if (event.type === 'delta') {
            batcher.push(event.text);
          } else if (event.type === 'error') {
            throw new Error(event.error);
          } else if (event.type === 'done') {
            finalCode = event.code;
          }
        }
      }

      if (!isActive()) return;

      if (finalCode === null) {
        throw new Error('응답이 중간에 끊겼습니다. 다시 시도해주세요.');
      }

      const newComponent: GeneratedComponent = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prompt,
        code: finalCode,
        createdAt: new Date(),
      };

      setComponents((prev) => [newComponent, ...prev]);
    } catch (err) {
      if (!isActive()) return;
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
    } finally {
      batcher.dispose();
      if (isActive()) {
        abortRef.current = null;
        setStreamingCode(null);
        setIsLoading(false);
      }
    }
  }, [setComponents]);

  const removeComponent = useCallback((id: string) => {
    setComponents((prev) => prev.filter((c) => c.id !== id));
  }, [setComponents]);

  const clearAll = useCallback(() => {
    setComponents([]);
  }, [setComponents]);

  return { components, isLoading, error, streamingCode, generate, removeComponent, clearAll };
}
