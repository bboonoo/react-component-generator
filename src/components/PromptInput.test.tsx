import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PromptInput } from './PromptInput';

describe('PromptInput', () => {
  it('프롬프트가 비어 있으면 생성 버튼이 비활성이다', () => {
    render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);
    expect(screen.getByRole('button', { name: '컴포넌트 생성' })).toBeDisabled();
  });

  it('입력하면 버튼이 활성화되고 클릭 시 입력값으로 onGenerate가 호출된다', async () => {
    const onGenerate = vi.fn();
    const user = userEvent.setup();
    render(<PromptInput onGenerate={onGenerate} isLoading={false} />);

    await user.type(screen.getByRole('textbox'), '프로필 카드');
    const submit = screen.getByRole('button', { name: '컴포넌트 생성' });
    expect(submit).toBeEnabled();

    await user.click(submit);
    expect(onGenerate).toHaveBeenCalledWith('프로필 카드');
  });

  it('로딩 중에는 생성 버튼이 비활성이고 "생성 중..." 을 보여준다', () => {
    render(<PromptInput onGenerate={vi.fn()} isLoading={true} />);
    expect(screen.getByRole('button', { name: '생성 중...' })).toBeDisabled();
  });

  describe('프롬프트 히스토리', () => {
    it('히스토리가 비어 있으면 최근 프롬프트 영역을 숨긴다', () => {
      render(<PromptInput onGenerate={vi.fn()} isLoading={false} history={[]} />);
      expect(screen.queryByText('최근 프롬프트')).not.toBeInTheDocument();
    });

    it('히스토리 항목을 보여주고 클릭하면 입력창에 채운다', async () => {
      const user = userEvent.setup();
      render(
        <PromptInput
          onGenerate={vi.fn()}
          isLoading={false}
          history={['프로필 카드 만들어줘', '로그인 폼']}
        />,
      );

      await user.click(screen.getByRole('button', { name: '로그인 폼' }));
      expect(screen.getByRole('textbox')).toHaveValue('로그인 폼');
    });

    it('기록 삭제 버튼을 누르면 onClearHistory가 호출된다', async () => {
      const onClearHistory = vi.fn();
      const user = userEvent.setup();
      render(
        <PromptInput
          onGenerate={vi.fn()}
          isLoading={false}
          history={['a']}
          onClearHistory={onClearHistory}
        />,
      );

      await user.click(screen.getByRole('button', { name: '기록 삭제' }));
      expect(onClearHistory).toHaveBeenCalledTimes(1);
    });
  });

  describe('글자 수 제한', () => {
    const pasteInto = async (text: string) => {
      const user = userEvent.setup();
      await user.click(screen.getByRole('textbox'));
      await user.paste(text);
      return user;
    };

    it('입력한 글자 수를 최대 길이와 함께 보여준다', async () => {
      render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);
      await pasteInto('abc');
      expect(screen.getByText('3 / 500')).toBeInTheDocument();
    });

    it('500자까지는 에러 없이 생성할 수 있다', async () => {
      render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);
      await pasteInto('가'.repeat(500));
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: '컴포넌트 생성' })).toBeEnabled();
    });

    it('500자를 넘으면 에러 메시지를 보여주고 생성 버튼을 비활성화한다', async () => {
      render(<PromptInput onGenerate={vi.fn()} isLoading={false} />);
      await pasteInto('가'.repeat(501));
      expect(screen.getByRole('alert')).toHaveTextContent('500자 이하');
      expect(screen.getByRole('textbox')).toBeInvalid();
      expect(screen.getByRole('button', { name: '컴포넌트 생성' })).toBeDisabled();
    });

    it('500자를 넘으면 Ctrl+Enter로도 생성되지 않는다', async () => {
      const onGenerate = vi.fn();
      render(<PromptInput onGenerate={onGenerate} isLoading={false} />);
      const user = await pasteInto('가'.repeat(501));
      await user.keyboard('{Control>}{Enter}{/Control}');
      expect(onGenerate).not.toHaveBeenCalled();
    });
  });
});
