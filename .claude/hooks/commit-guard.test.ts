import { describe, it, expect } from 'vitest'
import { isGitCommit } from './commit-guard'

describe('isGitCommit', () => {
  it('git commit 명령을 감지한다', () => {
    expect(isGitCommit('git commit -m "feat: 추가"')).toBe(true)
  })

  it('&&로 이어진 git commit도 감지한다', () => {
    expect(isGitCommit('git add . && git commit -m "x"')).toBe(true)
  })

  it('git -C 옵션이 붙은 commit도 감지한다', () => {
    expect(isGitCommit('git -C . commit -m "x"')).toBe(true)
  })

  it('commit이 아닌 git 명령은 무시한다', () => {
    expect(isGitCommit('git status')).toBe(false)
    expect(isGitCommit('git log --oneline')).toBe(false)
  })

  it('git과 무관한 명령은 무시한다', () => {
    expect(isGitCommit('bun run test')).toBe(false)
  })
})
