// localStorage 접근을 감싼 안전한 헬퍼.
// 저장소가 비활성(시크릿 모드 등)이거나 용량 초과, 값 손상이 있어도 앱이 깨지지 않도록 예외를 삼킨다.

export function loadFromStorage<T>(
  key: string,
  fallback: T,
  revive?: (raw: unknown) => T,
): T {
  try {
    const stored = localStorage.getItem(key);
    if (stored === null) return fallback;

    const parsed: unknown = JSON.parse(stored);
    return revive ? revive(parsed) : (parsed as T);
  } catch {
    return fallback;
  }
}

export function saveToStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 용량 초과 등으로 저장에 실패해도 현재 세션의 동작은 유지한다.
  }
}
