// src/ 아래 코드 파일에 같은 이름의 테스트 파일이 없을 때 경고 문구를 만드는 순수 함수
const CODE_EXT = /\.(tsx?|jsx?)$/
const TEST_EXTS = ['ts', 'tsx', 'js', 'jsx']

const normalize = (p: string) => p.replace(/\\/g, '/')

export function testReminder(
  filePath: string,
  root: string,
  exists: (path: string) => boolean,
): string | null {
  const file = normalize(filePath)
  const base = normalize(root).replace(/\/$/, '')
  if (!file.startsWith(`${base}/src/`)) return null
  if (!CODE_EXT.test(file) || /\.test\.[^/]+$/.test(file)) return null

  const stem = file.replace(CODE_EXT, '')
  if (TEST_EXTS.some((ext) => exists(`${stem}.test.${ext}`))) return null

  return `⚠ ${file.slice(base.length + 1)}에 같은 이름의 *.test.* 파일이 없습니다. 테스트를 추가하세요.`
}
