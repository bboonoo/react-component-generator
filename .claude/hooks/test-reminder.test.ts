import { describe, it, expect } from 'vitest'
import { testReminder } from './test-reminder'

const none = () => false
const has = () => true

describe('testReminder', () => {
  it('src 아래 파일에 같은 이름의 테스트가 없으면 경고 한 줄을 반환한다', () => {
    const msg = testReminder('/proj/src/components/Foo.tsx', '/proj', none)
    expect(msg).toContain('src/components/Foo.tsx')
    expect(msg).not.toContain('\n')
  })

  it('같은 이름의 테스트가 있으면 null을 반환한다', () => {
    expect(testReminder('/proj/src/components/Foo.tsx', '/proj', has)).toBeNull()
  })

  it('확인하는 테스트 경로는 같은 디렉터리의 <이름>.test.* 이다', () => {
    const checked: string[] = []
    testReminder('/proj/src/utils/a.ts', '/proj', (p) => {
      checked.push(p)
      return false
    })
    expect(checked).toContain('/proj/src/utils/a.test.ts')
  })

  it('src 밖의 파일은 무시한다', () => {
    expect(testReminder('/proj/server/index.ts', '/proj', none)).toBeNull()
  })

  it('테스트 파일 자체는 무시한다', () => {
    expect(testReminder('/proj/src/components/Foo.test.tsx', '/proj', none)).toBeNull()
  })

  it('코드 파일이 아닌 CSS는 무시한다', () => {
    expect(testReminder('/proj/src/App.css', '/proj', none)).toBeNull()
  })

  it('윈도우 경로도 처리한다', () => {
    const msg = testReminder('C:\\proj\\src\\App.tsx', 'C:\\proj', none)
    expect(msg).toContain('src/App.tsx')
  })
})
