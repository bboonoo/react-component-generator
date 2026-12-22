// localStorage에서 읽은 값은 외부 입력이므로 형태를 검증한다.
// 최상위 형태가 틀리면 예외를 던지고(loadFromStorage가 fallback으로 처리),
// 배열의 개별 항목이 틀리면 해당 항목만 걸러낸다.
import type { GeneratedComponent, Provider } from '../types';

const PROVIDERS: readonly Provider[] = ['anthropic', 'google'];

export function reviveString(raw: unknown): string {
  if (typeof raw !== 'string') throw new Error('문자열이 아닙니다.');
  return raw;
}

export function reviveStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) throw new Error('배열이 아닙니다.');
  return raw.filter((item): item is string => typeof item === 'string');
}

export function reviveProvider(raw: unknown): Provider {
  if (!PROVIDERS.includes(raw as Provider)) throw new Error('알 수 없는 Provider입니다.');
  return raw as Provider;
}

function reviveComponent(raw: unknown): GeneratedComponent | null {
  if (typeof raw !== 'object' || raw === null) return null;

  const { id, prompt, code, createdAt } = raw as Record<string, unknown>;
  if (typeof id !== 'string' || typeof prompt !== 'string' || typeof code !== 'string') {
    return null;
  }
  if (typeof createdAt !== 'string') return null;

  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return null;

  return { id, prompt, code, createdAt: date };
}

export function reviveComponents(raw: unknown): GeneratedComponent[] {
  if (!Array.isArray(raw)) throw new Error('배열이 아닙니다.');
  return raw.flatMap((item) => reviveComponent(item) ?? []);
}
