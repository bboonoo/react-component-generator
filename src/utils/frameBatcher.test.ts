import { describe, it, expect, vi } from 'vitest'
import { createFrameBatcher } from './frameBatcher'

function setup() {
  const flushed: string[] = []
  const callbacks = new Map<number, () => void>()
  let nextId = 1
  const schedule = (cb: () => void) => {
    const id = nextId++
    callbacks.set(id, cb)
    return id
  }
  const cancel = vi.fn((id: number) => {
    callbacks.delete(id)
  })
  const batcher = createFrameBatcher((text) => flushed.push(text), schedule, cancel)
  const runFrame = () => {
    const pending = [...callbacks.values()]
    callbacks.clear()
    pending.forEach((cb) => cb())
  }
  return { batcher, flushed, runFrame, callbacks, cancel }
}

describe('createFrameBatcher', () => {
  it('한 프레임 안에 들어온 텍스트를 하나로 합쳐 한 번만 내보낸다', () => {
    const { batcher, flushed, runFrame } = setup()
    batcher.push('a')
    batcher.push('b')
    batcher.push('c')
    expect(flushed).toEqual([])
    runFrame()
    expect(flushed).toEqual(['abc'])
  })

  it('프레임이 지난 뒤 다시 push하면 새 프레임을 예약한다', () => {
    const { batcher, flushed, runFrame } = setup()
    batcher.push('a')
    runFrame()
    batcher.push('b')
    runFrame()
    expect(flushed).toEqual(['a', 'b'])
  })

  it('flush는 예약된 프레임을 취소하고 즉시 내보낸다', () => {
    const { batcher, flushed, runFrame, cancel } = setup()
    batcher.push('a')
    batcher.flush()
    expect(flushed).toEqual(['a'])
    expect(cancel).toHaveBeenCalledTimes(1)
    runFrame()
    expect(flushed).toEqual(['a'])
  })

  it('dispose는 쌓인 텍스트를 내보내지 않고 버린다', () => {
    const { batcher, flushed, runFrame } = setup()
    batcher.push('a')
    batcher.dispose()
    runFrame()
    expect(flushed).toEqual([])
  })
})
