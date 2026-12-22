# AGENTS.md

## Operational Commands

패키지 매니저와 런타임은 bun 고정이다 (`bun.lock`, `package.json` scripts가 `bun`을 호출). npm/yarn/pnpm 사용 금지.

```bash
bun install
bun run dev        # API 서버(3002) + Vite(5173) 동시 실행
bun run server     # API 서버만 (bun --watch)
bun run test       # vitest run (src/**, server/** 테스트 전체)
bun run lint       # eslint .
bun run build      # tsc -b && vite build (dist/ 생성, 확인 후 삭제 가능)
```

- 단일 테스트: `bunx vitest run <파일 경로>`
- 변경 후 최소 검증 순서: `bun run lint` -> `bun run test` -> `bun run build`

## Project Context

프롬프트로 React 컴포넌트를 생성하고 react-live로 미리보기하는 도구. 소개/설치는 README.md 참고.

Stack: React 19, TypeScript, Vite, Bun(API 프록시), react-live, Vitest + Testing Library, 순수 CSS(Galmuri 픽셀 폰트).

## Golden Rules

### Immutable

- API 키는 서버 밖으로 내보내지 않는다. `/api/config`는 키 존재 여부(boolean)만 반환한다 (`server/index.ts:148-156`). 키 값을 응답, 로그, 에러 메시지에 넣지 않는다. Google 호출은 키가 URL 쿼리에 붙으므로(`server/index.ts:99`) 요청 URL을 로그/에러에 출력하지 않는다.
- `.env`는 커밋하지 않는다 (`.gitignore`, `.worktreeinclude`에 등록됨).
- **민감 파일 접근 차단:** `.env`, `.env.*`, credential/secret이 이름에 들어간 파일, `*.pem`, `*.key`, SSH 키, `~/.aws`, `~/.ssh` 등 보안 위험 파일은 읽기·수정·출력(`cat`, `Get-Content`, `grep` 등)·환경변수 덤프(`printenv`, `$env:`)를 하지 않는다. 이 차단은 `.claude/settings.json`의 `permissions.deny`로 강제된다. 거부되면 우회(다른 명령, 다른 경로, 인코딩 등)하지 말고 사용자에게 필요한 값만 직접 알려 달라고 요청한다. 새 종류의 민감 파일이 생기면 `permissions.deny`와 이 항목을 함께 갱신한다.

### 팀 고유 규칙 (코드 근거)

- **react-live 하드 제약:** 생성 코드는 `noInline` 모드로 실행되어 `render(<X />)` 호출이 있어야 미리보기가 그려진다 (`server/generator.ts:12-14`, `src/components/LivePreview.tsx:14`). import 문과 TypeScript 문법은 쓸 수 없다 (`server/index.ts:11,20`). 미리보기 관련 변경 시 이 세 가지(render 호출, import 금지, 순수 JS)를 깨지 않는다.
- **이중 방어 (제거 금지):** `render()` 호출은 시스템 프롬프트가 요구하고(`server/index.ts:12`) 응답 후처리 `ensureRenderCall`이 한 번 더 보정한다(`server/index.ts:188`). 코드펜스도 프롬프트가 금지하고(`server/index.ts:16`) `stripCodeFences`가 다시 제거한다. 한쪽을 지우면 모델 응답이 흔들릴 때 미리보기가 빈 화면이 된다.
- **비대칭 (Provider별 처리가 다름):** 모델 폴백(`server/index.ts:134-136`)과 `MAX_TOKENS` 잘림 감지(`server/index.ts:123`)는 Google 경로에만 있고, Anthropic은 단일 모델·`max_tokens: 4096`이다(`server/index.ts:77-78`). Provider 관련 수정은 두 경로를 모두 확인하고, 한쪽에만 적용했다면 이유를 남긴다.
- **에러 코드 문자열 결합:** HTTP 상태 매핑이 에러 메시지 문자열 `includes('503')`/`includes('429')`에 의존한다 (`server/index.ts:194,201`). 새 호출 함수의 에러 메시지는 `... error: ${status}` 형태로 상태 코드를 포함해야 한다.
- **Provider 타입 중복:** `Provider`가 서버(`server/request.ts:4`, `PROVIDERS` 화이트리스트 포함)와 클라이언트(`src/types/index.ts:1`)에 따로 정의되어 있다. 서버는 `src`를 import하지 않으므로 변경 시 양쪽을 함께 수정한다. 기본값도 서버는 `anthropic`(`server/index.ts:161`), UI는 `google`(`src/App.tsx:16`)로 다르다. 의도된 값이므로 임의로 맞추지 않는다.
- **포트 이중 설정:** API 포트 3002는 `server/index.ts:139`와 `vite.config.ts:10`에 각각 하드코딩되어 있다. 바꿀 때 둘 다 수정한다.
- **테스트 경계:** 테스트가 있는 곳은 순수 함수(`server/generator.ts`, `server/fallback.ts`)와 `src/components/PromptInput.tsx`뿐이다. `server/index.ts`는 import 시 `Bun.serve`가 실행되는 부수효과 모듈이라 테스트하지 않는다. 새 서버 로직은 순수 함수로 별도 파일에 분리해 테스트를 함께 추가한다 (`server/generator.ts:1-2`의 분리 의도).
- **UI 문구와 테스트 결합:** `PromptInput.test.tsx`가 버튼 이름 `컴포넌트 생성`, `생성 중...`과 단일 `textbox` 역할에 의존한다 (`src/components/PromptInput.test.tsx:9,17,27`). 해당 문구나 textarea 개수를 바꾸면 테스트를 함께 수정한다.

### Do's & Don'ts

- Do: UI 문구와 주석은 한국어로 작성한다 (기존 코드 전체가 한국어).
- Do: 스타일은 `src/App.css`의 CSS 변수(토큰)와 기존 클래스를 재사용한다. CSS 프레임워크를 추가하지 않는다.
- Do: 코드를 생성/수정하는 작업을 마치면 완료 보고 전에 `evaluator` 서브 에이전트(`.claude/agents/evaluator.md`)를 호출한다. 변경된 파일 경로와 작업 의도를 전달하고, 지적된 치명/중요 항목은 수정한 뒤 다시 평가받는다. 평가 결과를 임의로 무시하지 않는다.
- Don't: 서버 쪽에서 생성 코드를 직접 실행하거나 평가하지 않는다. 실행은 브라우저의 react-live 샌드박스 범위에서만 한다.

## Standards & References

- 커밋 메시지: `feat|fix|refactor|chore: 한국어 요약`. 절차는 `.claude/skills/commit/SKILL.md` 참고.
- 상세 규칙: 서버 작업은 `server/AGENTS.md`.

## Maintenance Policy

규칙과 코드 사이에 괴리(파일 이동, 라인 변경, 규칙 위반 필요)를 발견하면 작업을 마친 뒤 이 파일의 해당 항목 업데이트를 제안한다.
