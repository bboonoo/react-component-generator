import { useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { loadFromStorage, saveToStorage } from '../utils/storage';

/** useState와 같은 형태이면서 값을 localStorage에 저장하고, 마운트 시 복원한다. */
export function usePersistentState<T>(
  key: string,
  initialValue: T,
  revive?: (raw: unknown) => T,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => loadFromStorage(key, initialValue, revive));

  useEffect(() => {
    saveToStorage(key, value);
  }, [key, value]);

  return [value, setValue];
}
