---
name: create-pr
description: |
  현재 브랜치의 변경사항을 분석해 GitHub Pull Request를 생성한다. 서브 에이전트(fork)에서 실행되어 메인 대화를 오염시키지 않는다.
  프로젝트 성격에 따라 PR 템플릿 언어를 고른다. 해외 오픈소스 프로젝트는 영문 템플릿, 한국 프로젝트는 한국어 템플릿을 쓴다.
  "PR 만들어줘", "PR 올려줘", "풀리퀘스트 생성", "pull request 열어줘", "create pr", "open a PR", "/create-pr" 같은 요청에 반드시 이 스킬을 사용한다.
  사용자가 PR이라는 단어를 직접 말하지 않아도 "이 브랜치 리뷰 요청 올려줘"처럼 작업물을 리뷰에 올리려는 의도면 사용한다.
argument-hint: "[--draft] [--lang ko|en] [base-branch]"
context: fork
---

# Create PR

현재 브랜치의 커밋을 분석해 PR 제목과 본문을 쓰고, `gh`로 PR을 생성한다.
이 스킬은 fork된 서브 에이전트에서 돌아가므로 사용자에게 되묻기 어렵다. 판단이 필요한 지점은 아래 기준대로 스스로 결정하고, 결정 근거를 마지막 보고에 남긴다.

## 인자

- `--draft`: 드래프트 PR로 생성한다.
- `--lang ko|en`: 템플릿 언어를 강제한다. 지정하면 3단계 판별을 건너뛴다.
- `base-branch`: PR 대상 브랜치. 없으면 저장소 기본 브랜치.

## 절차

### 1. 사전 점검

다음 중 하나라도 해당하면 PR을 만들지 않고 이유와 해결 방법을 보고한 뒤 종료한다. 되돌리기 어려운 외부 작업이라 애매한 상태에서 진행하지 않는다.

```bash
git rev-parse --is-inside-work-tree   # git 저장소인지
gh auth status                        # gh 로그인 여부
git branch --show-current             # 현재 브랜치
git status --short                    # 커밋 안 된 변경
git remote -v                         # origin 존재 여부
```

- 현재 브랜치가 기본 브랜치(`main`/`master`)면 중단한다. 기본 브랜치에서 PR은 만들 수 없다. 작업 브랜치를 만들어 달라고 안내한다.
- 커밋되지 않은 변경이 있으면 중단하고 `/commit`을 먼저 실행하라고 안내한다. PR에 반영되지 않는 변경이 남는 것을 막기 위해서다.
- 이미 열린 PR이 있는지 확인한다: `gh pr view --json url,state 2>/dev/null`. 있으면 새로 만들지 않고 URL만 보고한다.

### 2. 변경사항 분석

```bash
gh repo view --json defaultBranchRef -q .defaultBranchRef.name   # base 기본값
git log --oneline <base>..HEAD
git diff <base>...HEAD --stat
git diff <base>...HEAD
```

- 커밋이 0개면 올릴 내용이 없으므로 중단한다.
- 커밋 메시지만 요약하지 말고 diff를 읽어 실제로 무엇이 바뀌었는지 확인한다. 커밋 메시지가 부실한 경우가 많기 때문이다.
- 변경이 서로 무관한 여러 주제를 섞고 있으면 본문에서 주제별로 나눠 쓰고, 분리를 권장한다는 한 줄을 보고에 넣는다.

### 3. 템플릿 선택

**저장소 자체 템플릿이 있으면 그것이 최우선이다.** 아래 경로를 확인한다.

```
.github/pull_request_template.md
.github/PULL_REQUEST_TEMPLATE.md
.github/PULL_REQUEST_TEMPLATE/
docs/pull_request_template.md
pull_request_template.md
```

자체 템플릿이 있으면 그 구조를 그대로 채우고 이 스킬의 템플릿은 쓰지 않는다. 팀이 정한 형식을 덮어쓰면 리뷰 흐름이 깨진다.

자체 템플릿이 없을 때만 언어를 판별한다. 아래 순서대로 확인하고 처음 결론이 나는 단계에서 멈춘다.

1. `--lang` 인자
2. `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`에 PR/커밋/문서 언어 규칙이 명시되어 있는가
3. 프로젝트 신호를 종합한다.
   - 최근 커밋 메시지 (`git log -n 20 --format=%s`)의 언어
   - `README.md`의 주 언어
   - 최근 PR 제목의 언어 (`gh pr list --state all --limit 10 --json title`)
   - 코드 주석과 UI 문구의 언어
4. 신호가 엇갈리거나 부족하면 영어를 기본값으로 한다. 오픈소스 맥락에서 읽는 사람이 더 넓기 때문이다.

판정 후 템플릿을 읽는다.

- 한국어: `references/template-ko.md`
- 영어: `references/template-en.md`

### 4. 제목과 본문 작성

**제목**
- 70자 이내, 한 줄.
- 프로젝트 커밋 컨벤션(`feat|fix|refactor|chore`)이 있으면 접두사를 맞춘다. 없으면 접두사를 생략한다.
- 한국어 템플릿이면 한국어, 영어 템플릿이면 영어. 영어는 명령형 현재 시제 (`Add prompt length validation`).

**본문**
- 선택한 템플릿의 섹션 구조를 유지하고 모든 자리표시자와 안내 주석을 실제 내용으로 바꾼다. 안내 주석이 PR에 남지 않게 한다.
- 변경 내용은 "무엇을, 왜" 중심으로 쓴다. 파일 목록을 그대로 나열하지 않는다.
- **실행하지 않은 검증을 완료로 쓰지 않는다.** 테스트 결과는 직접 실행해 확인한 것만 체크한다. 실행하지 않았다면 "미실행"이라고 쓴다. 리뷰어가 이 항목을 믿고 넘어가기 때문이다.
- 해당 없는 섹션(스크린샷 등)은 지우지 말고 "해당 없음"/"N/A"로 둔다.
- 관련 이슈를 커밋 메시지나 브랜치명에서 찾을 수 있으면 `Closes #번호`로 연결한다. 추측해서 번호를 만들지 않는다.
- 본문 끝에 환경이 지정한 PR attribution 문구가 있으면 그대로 붙인다.

본문은 임시 파일에 쓴다. 셸 인용 문제로 본문이 깨지는 것을 막기 위해 `--body` 대신 `--body-file`을 쓴다.

### 5. 푸시와 PR 생성

```bash
git push -u origin HEAD          # 강제 푸시(--force)는 하지 않는다
gh pr create --base <base> --title "<제목>" --body-file <임시파일> [--draft]
```

- 푸시가 거부되면 원인을 보고하고 중단한다. force push로 해결하지 않는다.
- 생성 후 임시 파일을 삭제한다.

### 6. 보고

fork의 최종 응답만 메인 대화에 전달되므로, 다음을 짧게 정리해 마무리한다.

- PR URL
- base 브랜치와 포함된 커밋 수
- 선택한 템플릿과 그 근거 (예: "최근 커밋 20개가 한국어라서 한국어 템플릿 사용", "저장소 자체 템플릿 사용")
- 실행하지 못한 검증이나 주의할 점

## 하지 않는 것

- 머지하지 않는다. 리뷰와 머지는 사람이 결정한다.
- `--force` 푸시, 기본 브랜치 직접 푸시, 훅 우회를 하지 않는다.
- 커밋을 새로 만들거나 수정하지 않는다. 커밋은 `/commit`의 역할이다.
- `.env` 등 비밀 값이 diff에 보이면 PR을 만들지 않고 경고한다.
