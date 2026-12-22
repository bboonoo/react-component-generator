// 서버가 내려보내는 NDJSON 스트림(줄 단위 JSON)을 청크 단위로 파싱한다.
export function createNdjsonParser<T = unknown>() {
  let buffer = '';
  return {
    feed(chunk: string): T[] {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      const items: T[] = [];
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          items.push(JSON.parse(line) as T);
        } catch {
          // 깨진 줄은 건너뛴다
        }
      }
      return items;
    },
  };
}
