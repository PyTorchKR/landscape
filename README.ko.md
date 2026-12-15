# Opensource AI Landscape

[English](README.md) | **한국어**

🗺️ **https://landscape.pytorch.kr**

[![Opensource AI Landscape (English, Treemap view)](docs/images/screenshot-en.png)](https://landscape.pytorch.kr)

## 소개

Opensource AI Landscape는 AI와 관련된 오픈소스 프로젝트를 한눈에 살펴볼 수 있는 인터랙티브 시각화 도구입니다.
이 프로젝트는 [AI Techmap](https://www.youtube.com/watch?v=z2Ge2QAEWbY)을 기반으로 구성되었으며, [Newsmap](https://www.google.com/search?num=10&newwindow=1&udm=2&q=newsmap)으로부터 영감을 받았습니다.

## 주요 기능

- **Treemap/Grid View**: 7개 모듈(인프라, 데이터, 모델, 학습/추론, 플랫폼, 응용, 보안) 기준으로 프로젝트를 시각화
- **국내 프로젝트 보기**: 우측 하단 🌐 버튼(마우스를 올리면 🇰🇷)을 누르면 국내 기업·기관 프로젝트(`region: "KR"`)만 보고 제목에 `(Korea🇰🇷)`가 붙음. 다시 누르면 전체로 돌아옴. 국내 프로젝트는 마우스를 올렸을 때 나오는 카드의 이름 앞에 KR로 표시. `?scope=kr`로 바로 링크할 수 있음
- **Module Filter**: 관심 있는 모듈만 선택하여 볼 수 있음
- **GitHub Stars based size**: 프로젝트 인지도를 직관적으로 파악
- **Commit time based color**: 최근 활발한 프로젝트를 한눈에 확인
- **Multi-language**: 한국어 / English 지원

## 하위 분류 찾기

상단의 [하위 분류 버튼](docs/images/categories-ko.png)을 누르면 7개 대분류에 속한 48개 하위 분류와 등록 건수가 나옵니다.
검색어와 국내 보기 설정이 건수에 반영됩니다. 같은 저장소가 여러 분류에 등록된 경우에는 각 항목을 따로 셉니다.
트리맵에서 제목을 표시할 공간이 부족한 분류도 목록에서 선택할 수 있습니다.

- 분류 목록이나 트리맵·그리드의 분류 제목을 누르면 해당 분류의 프로젝트만 표시됩니다. 상단의 ×를 누르면 이전 대분류 선택으로 돌아갑니다.
- 검색창에 프로젝트 이름, 저장소 주소, 설명, 태그 또는 한·영 분류명을 입력하세요. 칸이 너무 작아 프로젝트 이름이 안 보이면 그리드로 바꾸세요.
- 국내 대규모 언어 모델 목록을 공유하려면 주소 끝에 `?scope=kr&category=llm`을 붙이세요. 주소에는 검색어와 대분류 선택이 저장되지 않습니다.

## 프로젝트 추가 요청

AI 관련 오픈소스 프로젝트를 추가하고 싶으시다면, [프로젝트 추가 요청 이슈](https://github.com/PyTorchKR/landscape/issues/new?template=add-project.yml)를 생성해 주세요.
먼저 저장소 주소로 검색해 이미 등록된 프로젝트인지 확인해 주세요.
이슈에는 저장소 주소를 입력하고 주된 용도에 맞는 하위 분류 하나를 선택합니다.
각 선택지에는 상위 대분류도 표시됩니다. 승인 시 대분류는 하위 분류에 따라 자동으로 정해집니다.

## 관리자 명령어

`add-project` 라벨이 붙은 이슈에 저장소 OWNER / MEMBER / COLLABORATOR가 댓글을 남기면 동작합니다.
명령어는 **댓글의 첫 줄 맨 앞**에 있어야 하며, 본문 중간에 언급된 `/approve`는 무시됩니다.

| 명령어 | 동작 |
|---|---|
| `/approve` | 이슈의 저장소 URL과 하위 분류로 등재. 이전 양식에 대분류가 있으면 일치 여부도 확인 |
| `/approve <moduleId> <categoryId>` | 저장소 URL은 이슈 본문에서 읽고, 분류만 지정한 값으로 바꿔 등재 |
| `/approve <owner/repo> <moduleId> <categoryId>` | 저장소와 분류를 모두 지정해 등재 (이슈 본문 형식과 무관) |

```text
/approve
/approve platform-mlops memory-knowledge
/approve getzep/graphiti platform-mlops memory-knowledge
```

명령이 성공하면 다음 순서로 처리됩니다.

1. GitHub API로 저장소 정보(Stars, 라이선스, 최근 커밋 등)를 조회해 `data/tools/<moduleId>/tools.json`과 `data/categories/index.json`에 추가
   - HuggingFace에만 공개된 모델·데이터셋·컬렉션은 저장소 URL 자리에 HuggingFace URL을 넣으면 됩니다. 이때는 Stars 대신 Likes와 Downloads를 저장합니다. 모델·데이터셋은 HuggingFace에 짧은 설명 필드가 없어 이슈의 설명이 필요합니다. `/approve <owner/repo> ...` 형식은 GitHub 저장소에만 쓸 수 있습니다.
   - 관리자가 이슈에 `Korea` 라벨을 붙이면 `region: "KR"`을 함께 저장해 국내 프로젝트 보기에 표시합니다.
2. `main`에 커밋 (`feat: add <url> (closes #N)`)
3. 이슈에 결과 댓글을 남기고 이슈를 닫음
4. Build & Deploy를 실행해 사이트에 바로 반영

실패하면 이슈에 워크플로 로그 링크가 달립니다. 흔한 원인은 이미 등록된 프로젝트, 모듈과 카테고리 불일치, 비공개 또는 존재하지 않는 저장소입니다.
모듈 ID와 카테고리 ID는 [`data/modules/index.json`](data/modules/index.json), [`data/categories/index.json`](data/categories/index.json)에서 확인할 수 있습니다.

### 등록 전 점검

1. `pnpm check-data`로 분류와 프로젝트 ID, 이슈 양식, 한·영 표시 이름이 일치하는지 확인합니다. 이 명령은 외부 조회 없이 저장된 데이터를 읽습니다.
2. 결과에서 같은 주소를 쓰는 항목, 최근 조회 실패, 보관 또는 비활성 상태를 검토합니다. 이 항목들은 자동으로 삭제되지 않습니다.
3. 아래 개발 명령어의 `pnpm add-tool`에 `--dry-run`을 붙이면 파일을 변경하지 않고 등록할 내용과 중복 여부를 확인할 수 있습니다. 새 주소는 GitHub 또는 Hugging Face에서 조회합니다.

각 프로젝트 ID에는 한 개의 기본 분류를 지정합니다. 프로젝트의 `moduleId`는 파일 경로와 일치해야 합니다.
`categoryId`는 해당 대분류에 속해야 하며, 같은 프로젝트 ID가 해당 하위 분류의 `tools`에 한 번만 있어야 합니다.
승인 작업은 커밋 전에 이 관계를 검사합니다.

### 사이트 다시 빌드하기

Build & Deploy는 `main`에 push될 때와 매일 KST 03:00에 자동 실행되며, 이때 저장소 URL과 Stars 정보도 갱신합니다.
갱신에 성공한 결과는 저장하고, 실패한 시도는 `meta.lastFetchAttempt`와 `meta.fetchError`에 기록합니다.
조회에 실패한 항목은 이전 값과 `meta.fetchedAt`을 그대로 유지합니다.
워크플로는 `data` 디렉토리를 커밋하고, 갱신된 내용을 배포합니다.
이전에 메타데이터를 받은 저장소에 GitHub가 404를 반환하면, 경고를 기록하고 이전 값을 유지합니다.
그 밖의 실패는 0이 아닌 종료 코드를 반환합니다.
별도의 `check-refresh` 작업이 이 실패를 보고하며, 배포는 이와 관계없이 진행됩니다.

저장소 이름이 바뀌거나 이전된 경우, 갱신 작업은 GitHub 리다이렉트를 따라가 `githubUrl`을 고칩니다.
`name`의 프로젝트 표시 이름은 브랜딩과 대소문자를 포함해 그대로 유지합니다.
URL의 하위 디렉토리 경로, 쿼리, 프래그먼트도 유지합니다.
프로젝트 ID와 카테고리 참조는 바뀌지 않으며, HuggingFace 항목은 표시 이름을 유지합니다.
작업 요약에는 바뀐 저장소 URL이 모두 나옵니다.

수동으로 실행하려면 Actions 탭에서 **Build & Deploy → Run workflow**를 누르거나 다음 명령을 사용합니다.

```bash
gh workflow run daily-update.yml -R PyTorchKR/landscape
```

## 개발 및 기여

[pnpm](https://pnpm.io) 9.15.9를 사용합니다(`package.json`의 `packageManager`). Node.js 22 이상과 Corepack을 권장합니다.

```bash
corepack enable
pnpm install
pnpm dev
```

| 명령어 | 설명 |
|---|---|
| `pnpm dev` | 로컬 개발 서버 실행 |
| `pnpm check-data` | 분류와 등록 데이터 점검 및 검토 대상 출력 |
| `pnpm test` | 데이터 점검과 프로젝트 등록·갱신 테스트 실행 |
| `pnpm build` | 타입 검사 후 `dist/`로 프로덕션 빌드 |
| `pnpm preview` | 빌드 결과 미리보기 |
| `GITHUB_TOKEN=... pnpm update-stars` | 등록된 모든 프로젝트의 Stars, Forks, 최근 커밋 정보 갱신 (HuggingFace 항목은 Likes, Downloads) |
| `GITHUB_TOKEN=... pnpm add-tool -- --github-url <url> --module-id <id> --category-id <id> [--description <text>] [--region KR] [--dry-run]` | 프로젝트 1개를 로컬에서 직접 추가 (`/approve`가 내부적으로 사용). `<url>`은 GitHub 또는 HuggingFace URL |

### 데이터 구조

```text
data/
├── modules/index.json        # 7개 모듈과 모듈별 카테고리 목록
├── categories/index.json     # 카테고리 정의와 카테고리별 프로젝트 ID 목록
└── tools/<moduleId>/tools.json  # 모듈별 프로젝트 데이터
```

## 라이선스

[MIT](LICENSE)
