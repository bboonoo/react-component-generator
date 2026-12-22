import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { StreamingCard } from './StreamingCard'

describe('StreamingCard', () => {
  it('스트리밍 중인 코드를 보여준다', () => {
    render(<StreamingCard code="const A = () => null" />)
    expect(screen.getByText('const A = () => null')).toBeInTheDocument()
  })

  it('코드 탭이 활성 상태다', () => {
    render(<StreamingCard code="" />)
    expect(screen.getByRole('button', { name: '코드' })).toHaveClass('tab--active')
  })

  it('미리보기 탭은 생성이 끝날 때까지 비활성이다', () => {
    render(<StreamingCard code="" />)
    expect(screen.getByRole('button', { name: '미리보기' })).toBeDisabled()
  })

  it('생성 중임을 상태 영역으로 알린다', () => {
    render(<StreamingCard code="" />)
    expect(screen.getByRole('status')).toHaveTextContent('코드를 생성하고 있습니다')
  })
})
