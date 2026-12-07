import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SidebarNav from '../components/SidebarNav';
import ConfirmModal from '../components/ConfirmModal';
import { confirmationContent } from '../components/feedbackContent';
import { refreshReveal, revealBlur, useChatStore } from '../lib/chatStore';
import { rematch } from '../api/reveal';
import { useToast } from '../components/useToast';
import RevealProgress from '../components/RevealProgress';

export default function HomePage() {
  const navigate = useNavigate();
  const [showRematchConfirm, setShowRematchConfirm] = useState(false);
  const { rooms } = useChatStore();
  // The in-progress match is the room that is still open (ended rooms stay as history).
  const room = rooms.find((item) => !item.isClosed);
  const roomId = room?.id;
  const showToast = useToast();

  useEffect(() => {
    if (roomId === undefined) return;
    refreshReveal(roomId).catch(() => {
      /* The card keeps the last known progress. */
    });
  }, [roomId]);

  // S10-19 from the hub: end the current match and queue right away.
  const handleRematch = () => {
    if (!room) return handleStartMatching();
    rematch(room.matchId)
      .then((next) =>
        navigate(
          next.status === 'matched' ? `/matching/${next.matchId}/reveal` : '/matching/waiting',
        ),
      )
      .catch((error: Error) => showToast(error.message));
  };

  const handleStartMatching = () => {
    navigate('/matching/waiting');
  };

  const handleOpenChat = () => {
    if (room) navigate(`/chat/${room.id}`);
  };

  return (
    <div className="hub-shell">
      <SidebarNav activeItem="matching" />

      <main className="ui-enter hub-main">
        <header className="hub-header">
          <div>
            <p className="eyebrow">Main Hub</p>
            <h1>매칭</h1>
          </div>
        </header>

        {room ? (
          <section className="match-panel">
            <div className="match-card">
              <div className="match-card-header">
                <div>
                  <p className="match-label">진행 중인 매칭</p>
                  <h2>{room.partnerName}님과의 매칭</h2>
                </div>
                <span className="match-status">매칭 중</span>
              </div>

              <div className="profile-ghost" aria-hidden="true">
                <div
                  className="ghost-avatar"
                  style={{ filter: `blur(${revealBlur(room.revealStage)}px)` }}
                >
                  {room.partnerName.charAt(0)}
                </div>
              </div>

              <RevealProgress room={room} />

              <button
                type="button"
                className="ui-button ui-button--primary primary-button large"
                onClick={handleOpenChat}
              >
                대화 시작하기
              </button>

              <button
                type="button"
                className="ui-interactive text-link subtle"
                onClick={handleStartMatching}
              >
                매칭 그만두기
              </button>
            </div>

            <div className="action-row">
              <button
                type="button"
                className="ui-button ui-button--secondary secondary-button"
                onClick={() => setShowRematchConfirm(true)}
              >
                재매칭하기
              </button>
            </div>
          </section>
        ) : (
          <section className="empty-panel">
            <div className="empty-icon" aria-hidden="true">
              <span>♡</span>
            </div>
            <p className="empty-title">아직 매칭된 상대가 없어요</p>
            <p className="empty-text">관심사를 바탕으로 새로운 매칭을 시작해 보세요.</p>
            <button
              type="button"
              className="ui-button ui-button--primary primary-button large"
              onClick={handleStartMatching}
            >
              매칭 시작하기
            </button>
          </section>
        )}
      </main>
      <ConfirmModal
        {...confirmationContent.rematch}
        open={showRematchConfirm}
        onClose={() => setShowRematchConfirm(false)}
        onConfirm={handleRematch}
      />
    </div>
  );
}
