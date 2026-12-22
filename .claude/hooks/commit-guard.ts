// git commit 명령 여부를 판별하는 순수 함수 (훅 스크립트와 분리해 테스트 가능하게 둠)
export function isGitCommit(command: string): boolean {
  return /\bgit\b(\s+-\S+(\s+\S+)?)*\s+commit\b/.test(command)
}
