import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import { ComponentCard } from './ComponentCard'

const previewRenders = vi.hoisted(() => ({ count: 0 }))

vi.mock('./LivePreview', () => ({
  LivePreview: () => {
    previewRenders.count++
    return <div>preview</div>
  },
}))

describe('ComponentCard', () => {
  it('같은 props로 부모가 다시 렌더돼도 카드를 다시 그리지 않는다', () => {
    previewRenders.count = 0
    const component = { id: '1', prompt: '버튼', code: 'render(<A />)', createdAt: new Date('2026-01-01T09:00:00') }
    const props = { component, onRemove: vi.fn(), onRegenerate: vi.fn(), isLoading: false }

    const { rerender } = render(<ComponentCard {...props} />)
    rerender(<ComponentCard {...props} />)

    expect(previewRenders.count).toBe(1)
  })
})
