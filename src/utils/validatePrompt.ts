export const MAX_PROMPT_LENGTH = 500;

export interface PromptValidation {
  valid: boolean;
  length: number;
  error?: string;
}

/** 앞뒤 공백을 제외한 글자 수(이모지는 1글자)가 최대 길이 이하인지 검증한다. */
export function validatePrompt(prompt: string): PromptValidation {
  const length = [...prompt.trim()].length;

  if (length > MAX_PROMPT_LENGTH) {
    return {
      valid: false,
      length,
      error: `프롬프트는 ${MAX_PROMPT_LENGTH}자 이하로 입력해주세요. (현재 ${length}자)`,
    };
  }

  return { valid: true, length };
}
