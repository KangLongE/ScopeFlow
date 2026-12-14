# Vercel 환경 분리 적용안 · 2026-11-17

## 최초 점검 결과

로그인한 Chrome에서 두 대시보드와 General의 Project ID를 확인했다. 사용자 제공 ID와 일치한다. 같은 프로젝트의 MCP 조회는 404여서 브라우저와 MCP의 접근 결과가 다르다. MCP 공통 장애의 원인까지 확정한 것은 아니다.

| 대상 | 확인한 상태 |
| --- | --- |
| Frontend `scope-flow` | Neon 자동 관리 변수 18개가 모든 환경에 연결됨. DB URL·비밀번호는 Config 유형. 별도 Groq 키도 Production에 남아 있음 |
| Backend `scope-flow-backend` | 변수 8개가 Production·Preview를 함께 대상으로 지정. DB·인증 Secret·Groq 키도 같은 항목을 공유. 유형은 Secret |
| Backend 빌드 | Root Directory는 Backend. 빌드 명령에 마이그레이션 단계가 포함됨 |
| 운영 버전 | Frontend 대시보드에서 main `8481df2` Ready 확인 |

비밀값을 열거나 복사하지 않고 이름·범위·유형만 확인했다. Secret 편집에서 키 입력은 변경 불가이며 저장된 값은 다시 읽을 수 없다. 기존 DB Secret의 이름만 바꾸어 마이그레이션용으로 보존하는 방식은 사용할 수 없다.

## 1단계: 환경별 접근 분리

Production의 현재 DB 접속값·인증 Secret·AI 키는 보존한다. 사용 중인 DB 사용자 교체나 인증 Secret 회전, 운영 재배포는 이 단계에 포함하지 않는다.

1. Frontend의 Neon **Remove Project Connection**으로 자동 DB 변수 주입을 해제한다. DB·Neon 프로젝트 삭제는 하지 않는다. [Neon 공식 문서](https://github.com/neondatabase/website/blob/main/content/docs/guides/vercel-managed-integration.md)의 프로젝트 연결 해제 절차를 따르며 Frontend 빌드가 DB에 의존하지 않는지도 확인한다.
2. Frontend에서 사용하지 않는 `GROQ_API_KEY`·`AI_PROVIDER`·`AI_FAST_MODEL`·`AI_STANDARD_MODEL`·`BETTER_AUTH_SECRET`를 제거한다. 현재 소스와 HEAD에서 이 값들을 인증·AI 실행에 사용하지 않음을 확인했다. 업무 인증·AI는 Backend가 담당한다.
3. Backend의 `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `FRONTEND_URL`, `GROQ_API_KEY`를 Production에만 유지한다. 기존 비밀값을 교체하지 않고 Preview 범위를 해제한다.
4. Preview에는 준비된 `scopeflow_preview` 접속값과 별도 인증 Secret을 Secret 유형으로 설정한다. 운영 DB 행은 복사하지 않는다.
5. Backend `DATABASE_ENVIRONMENT`, Frontend `BACKEND_ENVIRONMENT`를 Development·Preview·Production에 각각 같은 환경명으로 설정한다. 로컬 개발 DB 비밀번호를 Vercel에 복사하지 않는다.
6. Preview 전용 Groq 키와 정확한 Frontend·Backend URL을 별도로 준비한다. 이 값이 준비되기 전 Preview 배포는 기동 또는 요청에서 차단될 수 있다. 정상 사용 가능한 Preview가 완성됐다고 표시하지 않는다.

모델 이름은 비밀값이 아니므로 Backend에서 공유할 수 있다. 실제 AI 요청은 추가하지 않는다. 이미 허용된 실제 호출 2회 한도는 소진됐다.

## 2단계 최초 검토안

아래 안은 설정 전 검토 기록이다. 적용한 절차는 하단의 [운영 마이그레이션과 배포](#운영-마이그레이션과-배포)에 기록했다.

1. 새 코드의 `MIGRATION_DATABASE_URL` 지원을 먼저 준비한다. 미지정 시 기존 `DATABASE_URL`로 동작해 현재 빌드를 유지한다.
2. 마이그레이션 접속값은 Vercel Backend의 **Production Secret**에 직접 입력하거나 연결 도구로 안전하게 전달한다. 소유자 비밀번호를 로컬 파일·명령행·로그에 저장하지 않는다. 필요한 Secret 값의 입력은 운영자가 Neon의 보호된 접속 화면을 이용할 수 있다.
3. 런타임 `DATABASE_URL`을 준비된 `scopeflow_production_app`으로 변경한다. 마이그레이션과 런타임은 같은 DB·스키마여야 하며 pooled/direct 차이만 허용한다.
4. 코드와 설정을 함께 반영한 배포에서 마이그레이션·인증·회사별 데이터 접근·내보내기를 검증한다. DB 계정만 먼저 바꾸어 이전 코드의 배포 마이그레이션을 깨뜨리지 않는다.

## 2026-11-17 1단계 적용 기록

사용자의 명시적 1단계 승인 후 Chrome에서 아래 설정을 저장하고 페이지를 다시 불러와 적용 범위를 검증했다.

- Frontend의 Neon 프로젝트 연결 해제 완료. 자동 DB 변수 18개가 제거됐고 Neon 관리 API에서 운영 `neondb`와 `scopeflow_preview`가 유지됨을 확인했다.
- Frontend의 미사용 변수 5개 제거 완료. 남은 항목은 기존 Production `BACKEND_URL`과 환경별 `BACKEND_ENVIRONMENT` 3개로 총 4개다.
- Backend의 기존 DB·인증 Secret·서비스 URL·Groq 키는 Production에만 유지했다. 기존 비밀값을 입력하거나 교체하지 않았다.
- Preview 전용 DB 연결·인증 Secret을 별도의 Preview Secret으로 저장했다.
- Backend `DATABASE_ENVIRONMENT`, Frontend `BACKEND_ENVIRONMENT`는 세 환경 각각 해당 환경명으로 저장했다.
- 사용자가 직접 입력한 별도 Preview Groq 키를 Secret·Preview 범위로 저장했다. 새로고침 후 Production·Preview의 별도 Secret 항목을 확인했다. 키 값은 로그·문서·로컬 파일에 기록하지 않았고 실제 AI 호출은 하지 않았다.
- Preview Frontend·Backend URL은 아직 지정하지 않았다. 운영 Origin을 Preview에 재사용하지 않았다.

운영 Frontend 인증 경로와 Backend health는 HTTP 200으로 응답했다. 운영 재배포·코드 커밋·푸시·비밀번호 회전·실제 AI 호출은 수행하지 않았다. **환경 변수 변경은 새 배포에 반영되며, 기존 배포의 환경 스냅샷은 재배포·정리 전까지 남는다.** 따라서 이 기록을 운영 보안 준비 전체 완료 또는 정상 사용 가능한 Preview 완성으로 해석하지 않는다.

앞선 Save는 자동 승인 검토로 보류됐지만 사용자가 Preview 준비 중 차단 가능성을 포함해 적용을 허용한 뒤 진행했다. Preview DB와 운영 DB의 컴퓨트·6시간 PITR은 여전히 같은 main 브랜치를 공유한다. 세 환경 AI 키의 값 대조와 운영 앱 제한 계정 전환은 별도 검증·적용이 남았다.

## 2026-11-19 Preview 연결

두 프로젝트의 배포 화면에서 `codex/preview` 브랜치 도메인을 확인했다. 해당 브랜치 전용으로 Frontend의 `BACKEND_URL`과 Backend의 `BETTER_AUTH_URL`을 Backend 도메인으로, Backend의 `FRONTEND_URL`을 Frontend 도메인으로 저장했다. 두 주소 모두 HTTPS를 사용한다.

Backend의 Trusted Sources에 같은 팀 Frontend 프로젝트의 Preview → Preview 한 쌍을 등록했다. Frontend는 검증한 Backend 브랜치 주소로 보내는 서버 요청에만 런타임 OIDC 신원을 붙인다. 앱 세션, 회사 권한 확인 및 Vercel 배포 보호가 함께 적용된다. [Vercel Trusted Sources](https://vercel.com/changelog/trusted-sources-for-deployment-protection)

브랜치 커밋 `e78f7ab`에서 두 Preview가 Ready가 됐다. 합성 계정으로 회원가입·로그아웃·로그인·세션 유지, 회사 생성, 설정 페이지, 소유자 JSON 내보내기를 확인했다. 비로그인 내보내기는 401, 다른 회사의 실제 ID를 사용한 내보내기는 403이었다. 정확한 Frontend Origin의 CORS 사전 요청은 204, 외부 Origin은 403이었다. 운영 DB를 읽기 전용으로 조회해 테스트 계정과 회사가 없음을 확인하고 Preview에 생성한 두 쌍을 제거했다. 실제 Groq 호출은 0회였다.

## 운영 마이그레이션과 배포

운영자는 운영 마이그레이션을 배포와 분리하는 방식을 선택했다. `Backend/vercel.json`에서 Preview는 전용 DB에 `prisma migrate deploy`를 실행한다. Production은 제한된 앱 계정으로 `prisma migrate status`가 성공해야 빌드를 진행한다. 운영 Vercel에 소유자 접속값이나 `MIGRATION_DATABASE_URL`을 추가할 필요가 없다.

새 마이그레이션이 있는 릴리스에서는 승인된 관리자 실행 환경에서 대상 DB와 적용할 SQL을 검토한 뒤 `npm run db:deploy`를 먼저 수행한다. 이후 운영 제한 계정으로 `prisma migrate status`를 확인하고 main을 배포한다. 운영 앱 계정은 업무 테이블의 필요한 읽기·쓰기를 유지하며 `_prisma_migrations`는 조회만 가능하다. 마이그레이션 상태가 일치해도 DB 스키마 드리프트 전체를 확인한 것은 아니다.

2026-11-19에 양쪽 Production 프로젝트가 `91c242b` Ready 상태이고 운영 도메인이 이 배포를 가리킴을 확인했다. Backend 빌드 로그에 `prisma migrate status` 실행과 스키마 최신 상태가 표시됐다. Backend health·Frontend 비로그인 세션 확인·유료 이용 정책 초안은 200, 비로그인 내보내기는 401이었다. 운영 Origin의 CORS 사전 요청은 204, 외부 Origin은 403이었다. 존재하지 않는 합성 공유 링크를 조회해 404를 확인했고 같은 시각의 DB 연결에서 `scopeflow_production_app` 역할이 조회를 수행했다. 운영 검증은 읽기 요청으로 진행했다.

직전 Frontend·Backend 배포의 고유 주소는 비로그인 요청에 Vercel 인증을 요구한다. 이전 환경 스냅샷 정리와 소유자 자격 증명 회전은 별도로 남았다. 2026-12-08에는 Development에서 실제 AI 키를 제거하고 모의 응답 테스트를 사용하는 코드가 준비됐다.

## 2026-12-08 기존 배포 점검

- 두 운영 도메인은 `26c0415`에 연결되어 있고 두 프로젝트에서 Ready 및 Current를 확인했다. 직전 제한 계정 전환 버전 `91c242b`도 두 프로젝트에서 Ready이며 Instant Rollback 메뉴가 활성화되어 있다.
- 삭제 전에 대시보드 목록에서 전환 전 Production 배포를 Frontend 6개, Backend 6개 확인했다. 12개의 고유 주소는 모두 비로그인 검사에서 Vercel 인증으로 리디렉션했다.
- Neon의 확인 시점에 운영 제한 계정 연결 1개, 소유자 계정 연결 0개가 보였다. 관리자 마이그레이션과 간헐 실행 작업의 의존 여부는 점검 시점의 연결 수만으로 확인할 수 없다.

전환 전 배포를 정리하려면 먼저 추가 도메인·연동 사용 여부를 확인하고 운영 및 롤백 버전을 보존한다. 삭제된 배포의 고유 주소를 사용하던 링크는 끊긴다. 소유자 비밀번호 교체 전에는 관리자 마이그레이션 접속을 별도로 확인한다. [Vercel 배포 관리](https://vercel.com/docs/deployments/managing-deployments)

## 2026-12-08 전환 전 배포 삭제

운영자 승인 후 별도 도메인이 없는 전환 전 배포 12개를 삭제했다. 두 프로젝트에서 각각 `8481df2`, `29e6a3e`, `8d5d9be`, `e102995`, `ffe444e`, `50dc2f4`에 해당한다. 모두 Vercel의 Recently Deleted Deployments에 들어갔으며 삭제 시점에 표시된 복구 가능 기간은 25~28일이었다.

삭제 후 양쪽 운영 도메인의 `26c0415` Current와 `91c242b` Instant Rollback 활성 상태를 다시 확인했다. 운영 Frontend와 Backend health는 200, 비로그인 내보내기는 401이었다. DB 소유자 자격 증명 회전은 별도로 남았다.
