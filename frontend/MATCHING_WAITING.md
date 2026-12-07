# S9 매칭 대기 (BMA-65, BMA-92)

사양서 v1.5의 S9-01~09를 `/matching/waiting`에 구현한다. S4 저장 후 본인인증이
완료된 경우 바로 S9, 미완료인 경우 S15 인증 완료 후 S9로 이동한다.
S5의 매칭 시작도 같은 경로를 사용한다. 사이드바 없는 독립 화면이다.

## 백엔드 연동 (BMA-92)

`backend/docs/MATCHING_QUEUE_API.md`의 `/api/v1/matching/queue`를 사용한다.
POST(진입/재접속), GET(2초 폴링), DELETE(취소 후 GET 으로 성사 여부 재확인).

| 서버 응답          | 화면                                         |
| ------------------ | -------------------------------------------- |
| `WAITING`          | 대기, 경과 시간은 `waitedSeconds` 기준       |
| `MATCHED`          | S10 `/matching/{chatRoomId}/reveal` 로 이동  |
| `TIMEOUT` / `NONE` | 매칭 없음(S9-06~09, 다시 시도 / 나중에 하기) |
| `403 VERIFY_001`   | S15 본인인증으로 이동                        |
| `400 MATCH_005`    | S3 프로필 수정으로 이동(성별·지역 필요)      |
| `409 MATCH_006`    | 서버 메시지를 오류 화면에 표시               |
| `409 PAY_006`      | CM-13 소모형 구매 모달                       |

동시에 두 번 진입하면 서버에 대기 항목이 두 개 생겨 GET 이 성사를 놓친다.
`joinMatching()`은 진행 중인 POST 를 공유해 StrictMode 재마운트·연타에도 한 번만 보낸다.

## 로컬 확인

1. `docker compose up -d`, `cd frontend && npm run dev`
2. 서로 다른 브라우저(또는 시크릿 창)에서 계정 두 개를 각각 가입 → S3(성별·지역 필수) → S4 → S15
3. S15 개발용 목 인증 창은 휴대폰 번호가 매번 무작위로 채워진다
   (스텁은 이름·생년월일·번호로 중복 인증을 판정한다)
4. 두 계정이 서로의 선호 조건을 만족하면 바로 매칭되어 S10으로 이동한다.
   한 계정만 대기하면 5분 뒤 매칭 없음 화면이 나온다.

기존 CM-13 구현이 없어 공통 Modal 기반 소모형 진입 화면과 준비 중 안내를 제공한다.
PDF 원본 미제공으로 카드 여백 등은 기존 UI 톤에 맞춘 값이며 원본 대조가 필요하다.

검증: frontend에서 `npm run build`, `npm run lint`.
`qa/tests/e2e/matching-waiting.spec.ts`는 이전 MSW 시나리오 기준이라 백엔드 연동 기준으로 갱신이 필요하다.
