// PostToolUse 훅: src/ 아래 파일을 수정/생성했는데 같은 이름의 테스트가 없으면 stderr로 경고 1줄을 남긴다.
// 이미 실행된 작업을 되돌리지 않는다 (경고 전용).
import { existsSync } from 'node:fs'
import { testReminder } from './test-reminder'

const input = JSON.parse(await Bun.stdin.text())
const filePath: string | undefined = input?.tool_input?.file_path
if (!filePath) process.exit(0)

const msg = testReminder(filePath, input.cwd ?? process.cwd(), existsSync)
if (msg) {
  console.error(msg)
  process.exit(2)
}
