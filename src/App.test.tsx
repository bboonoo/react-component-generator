import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from './App'

const hookState = vi.hoisted(() => ({
  value: {
    components: [] as unknown[],
    isLoading: false,
    error: null as string | null,
    streamingCode: null as string | null,
    generate: vi.fn(),
    removeComponent: vi.fn(),
    clearAll: vi.fn(),
  },
}))

vi.mock('./hooks/useComponentGenerator', () => ({
  useComponentGenerator: () => hookState.value,
}))

describe('App 스트리밍 표시', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ envKeys: {} })))
    hookState.value = { ...hookState.value, components: [], isLoading: false, streamingCode: null }
  })

  it('스트리밍 중이면 생성된 컴포넌트 섹션에 실시간 코드를 보여준다', () => {
    hookState.value = { ...hookState.value, isLoading: true, streamingCode: 'const Live = 1' }
    render(<App />)

    expect(screen.getByRole('heading', { name: '생성된 컴포넌트' })).toBeInTheDocument()
    expect(screen.getByText('const Live = 1')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '코드' })).toHaveClass('tab--active')
  })

  it('스트리밍 중이 아니면 안내 문구를 보여주고 스트리밍 카드는 없다', () => {
    render(<App />)

    expect(screen.getByText('새 컴포넌트를 생성해보세요.')).toBeInTheDocument()
    expect(screen.queryByText('코드를 생성하고 있습니다...')).not.toBeInTheDocument()
  })
})
