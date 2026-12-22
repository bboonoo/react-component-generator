// 델타를 모아 프레임당 한 번만 내보낸다. 스트리밍 중 setState 횟수(=리렌더)를 줄이기 위한 도구.
export function createFrameBatcher(
  onFlush: (text: string) => void,
  schedule: (callback: () => void) => number,
  cancel: (id: number) => void,
) {
  let pending = '';
  let frameId: number | null = null;

  const emit = () => {
    if (!pending) return;
    const text = pending;
    pending = '';
    onFlush(text);
  };

  return {
    push(text: string) {
      pending += text;
      if (frameId === null) {
        frameId = schedule(() => {
          frameId = null;
          emit();
        });
      }
    },
    /** 예약된 프레임을 취소하고 쌓인 텍스트를 즉시 내보낸다 */
    flush() {
      if (frameId !== null) {
        cancel(frameId);
        frameId = null;
      }
      emit();
    },
    /** 쌓인 텍스트를 버리고 예약을 취소한다 */
    dispose() {
      if (frameId !== null) {
        cancel(frameId);
        frameId = null;
      }
      pending = '';
    },
  };
}
