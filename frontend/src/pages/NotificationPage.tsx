import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SidebarNav from '../components/SidebarNav';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notificationRoute,
  type NotificationItem,
} from '../api/notifications';
import { toastMessages } from '../components/feedbackContent';
import { useToast } from '../components/useToast';
import { getUserId } from '../lib/auth';

// Icon by event (S7-11~14 have their own), falling back to the type group.
const eventMeta: Record<string, { iconBg: string; icon: string }> = {
  MATCH_UNVERIFIED_PARTNER: { iconBg: '#FCEBEB', icon: '⚠' },
  REVEAL_REQUESTED: { iconBg: '#FBEAF0', icon: '✦' },
  WARNING_ISSUED: { iconBg: '#FCEBEB', icon: '!' },
  MATCH_ENDED: { iconBg: '#F1EFE8', icon: '✓' },
};
const typeMeta: Record<NotificationItem['type'], { iconBg: string; icon: string }> = {
  MATCH: { iconBg: '#FBEAF0', icon: '♡' },
  MESSAGE: { iconBg: '#E1F5EE', icon: '✉' },
  REVEAL: { iconBg: '#FBEAF0', icon: '✦' },
  REPORT: { iconBg: '#FCEBEB', icon: '!' },
  SYSTEM: { iconBg: '#F1EFE8', icon: '🔔' },
};

// createdDate is server local time without a zone (KST), as elsewhere in the API.
function timeAgo(createdDate: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(createdDate).getTime()) / 60000));
  if (minutes < 1) return '방금 전';
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}시간 전`;
  return `${Math.floor(minutes / (60 * 24))}일 전`;
}

export default function NotificationPage() {
  const navigate = useNavigate();
  const showToast = useToast();
  const userId = getUserId();
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    listNotifications(controller.signal)
      .then((result) => {
        setItems(result);
        setFailed(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [userId, attempt]);

  const markAllRead = async () => {
    if (!items?.some((item) => !item.read)) return;
    try {
      await markAllNotificationsRead();
      setItems((current) => current?.map((item) => ({ ...item, read: true })) ?? null);
    } catch {
      showToast(toastMessages.networkError);
    }
  };

  const handleNotificationClick = (item: NotificationItem) => {
    if (!item.read) {
      setItems(
        (current) =>
          current?.map((entry) =>
            entry.notificationId === item.notificationId ? { ...entry, read: true } : entry,
          ) ?? null,
      );
      markNotificationRead(item.notificationId).catch(() => {
        /* The dot comes back on the next visit; navigation should not wait for it. */
      });
    }
    const route = notificationRoute(item);
    if (route) navigate(route);
  };

  return (
    <div className="hub-shell chat-shell">
      <SidebarNav activeItem="alerts" />

      <main className="ui-enter hub-main notification-main">
        <header className="notification-header">
          <h1>알림</h1>
          <button type="button" className="ui-interactive link-button" onClick={markAllRead}>
            전체 읽음
          </button>
        </header>

        {failed ? (
          <section className="ui-empty notification-empty" role="alert">
            <p className="empty-title">알림을 불러오지 못했어요</p>
            <button
              type="button"
              className="ui-button ui-button--primary primary-button large"
              onClick={() => {
                setFailed(false);
                setAttempt((value) => value + 1);
              }}
            >
              다시 시도
            </button>
          </section>
        ) : !items ? (
          <p role="status" className="notification-loading">
            알림을 불러오는 중…
          </p>
        ) : items.length === 0 ? (
          <section className="ui-empty notification-empty">
            <div className="empty-icon" aria-hidden="true">
              <span>🔔</span>
            </div>
            <p className="empty-title">아직 알림이 없어요</p>
            <button
              type="button"
              className="ui-button ui-button--primary primary-button large"
              onClick={() => navigate('/')}
            >
              매칭 시작하기
            </button>
          </section>
        ) : (
          <section className="notification-list" aria-label="알림 목록">
            {items.map((item) => {
              const meta = eventMeta[item.eventCode] ?? typeMeta[item.type] ?? typeMeta.SYSTEM;
              return (
                <button
                  key={item.notificationId}
                  type="button"
                  className="ui-interactive notification-item"
                  onClick={() => handleNotificationClick(item)}
                >
                  <span className="notification-icon" style={{ background: meta.iconBg }}>
                    {meta.icon}
                  </span>

                  <span className="notification-content">
                    <span className="notification-title">{item.title}</span>
                    {item.content && <span className="notification-message">{item.content}</span>}
                    <span className="notification-time">{timeAgo(item.createdDate)}</span>
                  </span>

                  {!item.read && <span className="notification-dot" aria-label="읽지 않은 알림" />}
                </button>
              );
            })}
          </section>
        )}
      </main>
    </div>
  );
}
