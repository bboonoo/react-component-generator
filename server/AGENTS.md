# server/AGENTS.md

## Module Context

Bun 런타임 API 프록시. 프론트(`src/`)의 `/api/generate`, `/api/config` 요청을 받아 Anthropic/Google API를 호출하고 정규화된 코드를 돌려준다. 프론트와는 HTTP로만 연결되며 `src`를 import하지 않는다.

## Tech Stack & Constraints

- 런타임은 Bun (`Bun.serve`, `process.env`). Node `http`나 Express를 도입하지 않는다.
- 외부 호출은 전역 `fetch`만 사용한다 (공식 SDK 미사용, `server/index.ts:69,101`). 의존성을 추가하지 않는다.
- 모든 응답(OPTIONS, 정상, 에러, 404, 403 포함)에 `CORS_HEADERS`를 넘긴다. 새 `Response`를 추가할 때 누락하지 않는다.
- 로컬 개발 서버라 `fetch` 최상단에서 `isAllowedOrigin`(`server/cors.ts`)으로 localhost 계열이 아닌 Origin을 403 처리한다. LAN 주소 등으로 접속해야 하면 이 정규식을 함께 수정한다.
- 스트리밍(`/api/generate/stream`)은 NDJSON(`delta`/`done`/`error`)을 내려보낸다. 변환 로직은 `server/stream.ts`의 `createNdjsonStream`(reader 직접 보유, cancel 전파)에 있고 `StreamEvent` 타입은 클라이언트(`src/hooks/useComponentGenerator.ts`)에도 중복 정의돼 있으니 함께 수정한다.

## Implementation Patterns

- 응답 형식: 성공 `{ code }`, 실패 `{ error }` + 상태 코드. 클라이언트가 `data.error`를 그대로 화면에 표시한다 (`src/hooks/useComponentGenerator.ts:31-33`).
- 새 Provider 추가 시 함께 수정할 곳:
  - `server/request.ts`의 `PROVIDERS`(빠지면 새 provider가 `Invalid provider`로 거부된다)
  - `server/index.ts`의 `ENV_KEYS`, `/api/config`의 `envKeys`, `/api/generate`·`/api/generate/stream` 호출 분기(`openXxxStream`, `callXxx`), `extractXxxChunk`(`server/stream.ts`)
  - `src/types/index.ts`의 `Provider`, `src/App.tsx`의 `PROVIDER_CONFIG`(8)와 `envKeys` 초기 상태(17)
- Google 모델 우선순위는 `GOOGLE_MODELS` 배열 순서다 (`server/index.ts:5`). 폴백 로직 자체는 `withModelFallback`에 있고 모델 ID만 배열에서 관리한다.
- 시스템 프롬프트(`SYSTEM_PROMPT`)를 수정하면 `generator.ts`의 후처리 가정(코드펜스 없음, `render()` 호출 포함)과 충돌하지 않는지 확인한다.

## Testing Strategy

```bash
bunx vitest run server
```

- 테스트 대상은 `generator.ts`, `fallback.ts`의 순수 함수다. 새 로직은 부수효과 없는 함수로 만들어 `*.test.ts`를 같은 폴더에 둔다.
- 서버 테스트도 `vite.config.ts:14,19`에 따라 jsdom 환경에서 실행된다. 테스트되는 모듈에서 Bun 전용 API를 쓰지 않는다.

## Local Golden Rules

- Don't: 테스트에서 `server/index.ts`를 import하지 않는다. import 즉시 포트 3002에서 서버가 시작된다 (`server/index.ts:138`).
- Don't: `/api/config`에 키 값 자체나 키 일부를 담지 않는다 (`!!ENV_KEYS.x` 형태 유지, `server/index.ts:151-152`).
- Don't: 클라이언트가 보낸 `apiKey`를 로그에 남기지 않는다. 클라이언트 키가 서버 `.env` 키보다 우선한다 (`server/index.ts:65`).
- Do: 외부 API 에러는 상태 코드를 메시지에 포함해 던진다 (`Claude API error: 503` 형태). 상위 핸들러가 `includes('503')`, `includes('429')`로 한국어 안내 문구로 변환한다 (`server/index.ts:194-206`).
- Do: Google 경로의 `MAX_TOKENS` 처리처럼 provider별 응답 이상 신호를 사용자에게 의미 있는 한국어 메시지로 던진다 (`server/index.ts:123-125`).
