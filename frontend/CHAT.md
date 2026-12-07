# S11 채팅 (백엔드 연동, BMA-92)

`/`의 **대화 시작하기**, S10의 **대화 시작하기**, `/chat`의 방 선택으로 `/chat/:chatRoomId`에 진입합니다.

## 연동 API

| 기능                 | API                                                                                                |
| -------------------- | -------------------------------------------------------------------------------------------------- |
| 채팅방 목록(S6)      | `GET /api/v1/chat/rooms` — 목록·메인 카드·사이드바 안읽음 배지가 같은 store(`lib/chatStore.ts`)    |
| 이력                 | `GET /api/v1/chat/rooms/{id}/messages?page=0&size=100` (최신순 → 화면은 오래된 순)                 |
| 전송                 | `POST /api/v1/chat/rooms/{id}/messages` — 서버가 `/topic/chat/{id}`로도 브로드캐스트               |
| 실시간 수신          | STOMP `/ws/websocket`, `CONNECT Authorization: Bearer`, `SUBSCRIBE /topic/chat/{id}`               |
| 읽음                 | `PUT /api/v1/chat/rooms/{id}/read?messageId=`                                                      |
| 진행바               | `GET /api/v1/matches/{matchId}/reveal`의 `currentLevel`·`progressRate`                             |
| 신고 / 차단 / 나가기 | `POST /api/v1/reports` / `POST /api/v1/users/{partnerId}/block` / `DELETE /api/v1/chat/rooms/{id}` |

- 계약 문서: `backend/docs/CHAT_ROOM_API.md`, `CHAT_API.md`, `WEBSOCKET.md`.
- 개발 서버는 `vite.config.ts`의 `/ws` 프록시(`ws: true`)로 백엔드에 붙습니다.
  운영은 `VITE_API_BASE_URL`(없으면 현재 origin)의 `ws(s)://…/ws/websocket`을 씁니다.
- `@stomp/stompjs`가 하트비트(10초)와 재연결(2초)을 맡고, 연결될 때마다 이력을 다시 받아
  끊긴 사이 메시지를 메웁니다(WEBSOCKET.md 5절). 같은 메시지는 `messageId`로 한 번만 붙습니다.
- 종료된 방(`ENDED`)은 소켓을 열지 않고 이력만 읽기 전용으로 보여줍니다.
- 상대 이름은 공개 단계에 따라 서버가 마스킹한 값(`nickname` 없으면 "???")을 그대로 씁니다.
- 상대 접속 상태(온라인 점)는 백엔드에 없어 표시하지 않습니다.
- 알림 읽음 표시는 아직 목 알림 목록 기준이라 기기별 localStorage에 보관합니다.

## 로컬 확인

`MATCHING_WAITING.md`의 로컬 확인 절차로 두 계정을 매칭한 뒤, 각 브라우저에서 S10 **대화 시작하기** →
메시지를 주고받으면 상대 화면에 바로 나타나는지 확인합니다.

## 미제공 사양

S11_스타일가이드_v1.3.pdf 및 S11_사양서_v1.3.xlsx는 저장소에 없습니다. 기타 신고의 상세사유 필수,
1000자 제한은 첨부 사양 미제공에 따른 임시 UX입니다.

`qa/tests/e2e/chat.spec.ts`는 이전 목 소켓 기준이라 백엔드 연동 기준으로 갱신이 필요합니다.
