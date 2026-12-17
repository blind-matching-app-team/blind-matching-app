import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import SidebarNav from '../components/SidebarNav';
import {
  listBlockedUsers,
  listMyPayments,
  unblockUser,
  type BlockedUser,
  type PaymentRecord,
} from '../api/account';
import { toastMessages } from '../components/feedbackContent';
import { useToast } from '../components/useToast';
import { getUserId } from '../lib/auth';

const statusLabel: Record<PaymentRecord['status'], string> = {
  READY: '결제 대기',
  DONE: '결제 완료',
  CANCELED: '결제 취소',
  FAILED: '결제 실패',
};

const formatDate = (value: string) => value.slice(0, 16).replace('T', ' ');

function useList<T>(load: (signal: AbortSignal) => Promise<T[]>) {
  const userId = getUserId();
  const [items, setItems] = useState<T[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal)
      .then((result) => {
        setItems(result);
        setFailed(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [load, userId, attempt]);
  return { items, setItems, failed, retry: () => setAttempt((value) => value + 1) };
}

function ListShell({
  title,
  failed,
  loading,
  empty,
  emptyText,
  onRetry,
  children,
}: {
  title: string;
  failed: boolean;
  loading: boolean;
  empty: boolean;
  emptyText: string;
  onRetry: () => void;
  children: ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <div className="hub-shell chat-shell">
      <SidebarNav activeItem="mypage" />
      <main className="ui-enter hub-main notification-main">
        <header className="notification-header">
          <h1>{title}</h1>
          <button
            type="button"
            className="ui-interactive link-button"
            onClick={() => navigate('/profile')}
          >
            마이페이지로
          </button>
        </header>
        {failed ? (
          <section className="ui-empty notification-empty" role="alert">
            <p className="empty-title">{toastMessages.networkError}</p>
            <button
              type="button"
              className="ui-button ui-button--primary primary-button large"
              onClick={onRetry}
            >
              다시 시도
            </button>
          </section>
        ) : loading ? (
          <p role="status">불러오는 중…</p>
        ) : empty ? (
          <section className="ui-empty notification-empty">
            <p className="empty-title">{emptyText}</p>
          </section>
        ) : (
          <section className="notification-list" aria-label={title}>
            {children}
          </section>
        )}
      </main>
    </div>
  );
}

export function PaymentHistoryPage() {
  const { items, failed, retry } = useList(listMyPayments);
  return (
    <ListShell
      title="결제 내역"
      failed={failed}
      loading={!items}
      empty={items?.length === 0}
      emptyText="결제 내역이 없어요"
      onRetry={retry}
    >
      {items?.map((item) => (
        <div key={item.paymentId} className="notification-item">
          <span className="notification-content">
            <span className="notification-title">
              {item.orderName ?? (item.paymentKind === 'SUBSCRIPTION' ? '구독' : '이용권')}
            </span>
            <span className="notification-message">
              {item.amount.toLocaleString('ko-KR')}
              {item.currency === 'KRW' ? '원' : ` ${item.currency}`} · {statusLabel[item.status]}
            </span>
            {item.approvedDate && (
              <span className="notification-time">{formatDate(item.approvedDate)}</span>
            )}
          </span>
        </div>
      ))}
    </ListShell>
  );
}

export function BlockedUsersPage() {
  const showToast = useToast();
  const { items, setItems, failed, retry } = useList<BlockedUser>(listBlockedUsers);
  const [pending, setPending] = useState<number | null>(null);

  async function unblock(targetUserId: number) {
    if (pending !== null) return;
    setPending(targetUserId);
    try {
      await unblockUser(targetUserId);
      setItems((current) => current?.filter((item) => item.targetUserId !== targetUserId) ?? null);
      showToast('차단을 해제했어요');
    } catch {
      showToast(toastMessages.networkError);
    } finally {
      setPending(null);
    }
  }

  return (
    <ListShell
      title="차단 목록"
      failed={failed}
      loading={!items}
      empty={items?.length === 0}
      emptyText="차단한 사용자가 없어요"
      onRetry={retry}
    >
      {items?.map((item) => (
        <div key={item.targetUserId} className="notification-item">
          <span className="notification-content">
            <span className="notification-title">차단한 사용자</span>
            {item.reason && <span className="notification-message">{item.reason}</span>}
            <span className="notification-time">{formatDate(item.blockedAt)} 차단</span>
          </span>
          <button
            type="button"
            className="ui-button ui-button--secondary"
            disabled={pending !== null}
            onClick={() => void unblock(item.targetUserId)}
          >
            {pending === item.targetUserId ? '해제 중…' : '차단 해제'}
          </button>
        </div>
      ))}
    </ListShell>
  );
}
