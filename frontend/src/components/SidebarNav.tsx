import { useNavigate } from 'react-router-dom';
import { useEffect, useId, useRef, useState } from 'react';
import ConfirmModal from './ConfirmModal';
import { confirmationContent } from './feedbackContent';
import { clearAuthSession, getUserId } from '../lib/auth';
import { getMyAccount, getMyPhoto, type MyAccount } from '../api/profile';
import { readUnreadCount } from '../api/notifications';
import './SidebarNav.css';
import { useChatStore } from '../lib/chatStore';

export type SidebarItemId = 'matching' | 'chat' | 'alerts' | 'mypage';

export type SidebarNavProps = {
  activeItem: SidebarItemId;
};

// Shared across page navigations so the footer does not flash empty on every route.
let cachedAccount: MyAccount | null = null;
let cachedPhoto: { userId: number; url: string | null } | null = null;

const navItems: Array<{ id: SidebarItemId; label: string; badge: number }> = [
  { id: 'matching', label: '매칭', badge: 0 },
  { id: 'chat', label: '채팅목록', badge: 0 },
  { id: 'alerts', label: '알림', badge: 0 },
  { id: 'mypage', label: '마이페이지', badge: 0 },
];

export default function SidebarNav({ activeItem }: SidebarNavProps) {
  const navigate = useNavigate();
  const userId = getUserId();
  const [account, setAccount] = useState(() =>
    cachedAccount?.userId === userId ? cachedAccount : null,
  );
  const [photo, setPhoto] = useState(() => (cachedPhoto?.userId === userId ? cachedPhoto : null));
  const [unreadAlerts, setUnreadAlerts] = useState(0);
  const { rooms } = useChatStore();
  const unreadTotal = rooms.reduce((sum, room) => sum + room.unreadCount, 0);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const drawerId = useId();

  useEffect(() => {
    if (userId === null) return;
    let cancelled = false;
    getMyAccount()
      .then((result) => {
        cachedAccount = result;
        if (!cancelled) setAccount(result);
      })
      .catch(() => {
        /* Footer falls back to the session user id. */
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Refetched on every mount so a photo changed in S3 shows up on the next page.
  useEffect(() => {
    if (userId === null) return;
    const controller = new AbortController();
    getMyPhoto(controller.signal)
      .then((blob) => {
        const previous = cachedPhoto?.url;
        cachedPhoto = { userId, url: blob ? URL.createObjectURL(blob) : null };
        if (previous) URL.revokeObjectURL(previous);
        setPhoto(cachedPhoto);
      })
      .catch(() => {
        /* Avatar falls back to the nickname initial. */
      });
    return () => controller.abort();
  }, [userId]);

  // NOTIFICATION_API.md §2. Refetched per page, so reading alerts clears the badge on the next route.
  useEffect(() => {
    if (userId === null) return;
    const controller = new AbortController();
    readUnreadCount(controller.signal)
      .then(setUnreadAlerts)
      .catch(() => {
        /* No badge rather than a wrong one. */
      });
    return () => controller.abort();
  }, [userId, activeItem]);

  const currentAccount = account?.userId === userId ? account : null;
  const nickname = currentAccount?.nickname ?? null;
  const photoUrl = photo?.userId === userId ? photo.url : null;

  useEffect(() => {
    const media = window.matchMedia('(max-width: 860px)');
    const closeOnDesktop = () => {
      if (!media.matches) setMenuOpen(false);
    };
    media.addEventListener('change', closeOnDesktop);
    return () => media.removeEventListener('change', closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const drawer = drawerRef.current!;
    const trigger = triggerRef.current;
    const previousOverflow = document.body.style.overflow;
    drawer.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      drawer.close();
      document.body.style.overflow = previousOverflow;
      if (trigger?.getClientRects().length) trigger.focus();
    };
  }, [menuOpen]);

  const handleNavClick = (itemId: SidebarItemId) => {
    setMenuOpen(false);
    if (itemId === 'matching') {
      navigate('/');
      return;
    }

    if (itemId === 'chat') {
      navigate('/chat');
      return;
    }

    if (itemId === 'alerts') {
      navigate('/notifications');
      return;
    }

    if (itemId === 'mypage') {
      navigate('/profile');
      return;
    }
  };

  const handleLogout = () => {
    clearAuthSession();
    navigate('/login', { replace: true });
  };

  const mappedItems = navItems.map((item) => ({
    ...item,
    badge:
      item.id === 'chat'
        ? unreadTotal
        : item.id === 'alerts' && activeItem !== 'alerts'
          ? unreadAlerts
          : item.badge,
  }));

  const menuContent = (
    <>
      <div className="sidebar-brand">
        <div className="brand-mark">B</div>
        <span>Blind Matching</span>
      </div>

      <nav className="sidebar-nav" aria-label="메인 네비게이션">
        {mappedItems.map((item) => (
          <button
            key={item.id}
            type="button"
            className={
              item.id === activeItem ? 'ui-interactive nav-item active' : 'ui-interactive nav-item'
            }
            onClick={() => handleNavClick(item.id)}
            aria-current={item.id === activeItem ? 'page' : undefined}
          >
            <span>{item.label}</span>
            {item.badge > 0 && <span className="nav-badge">{item.badge}</span>}
          </button>
        ))}
      </nav>

      <div className="sidebar-user">
        <div className="user-avatar">
          {photoUrl ? <img src={photoUrl} alt="" /> : Array.from(nickname ?? '')[0] || '•'}
        </div>
        <div className="user-meta">
          <strong>{currentAccount ? nickname || '닉네임 미등록' : '내 정보'}</strong>
          {currentAccount?.email && <span>{currentAccount.email}</span>}
        </div>
      </div>

      <button
        type="button"
        className="ui-interactive sidebar-logout"
        onClick={() => {
          setMenuOpen(false);
          setShowLogoutConfirm(true);
        }}
      >
        로그아웃
      </button>
    </>
  );

  return (
    <>
      <header className="mobile-nav-header">
        <button
          ref={triggerRef}
          type="button"
          className="ui-interactive mobile-nav-button"
          aria-label="메뉴 열기"
          aria-expanded={menuOpen}
          aria-controls={drawerId}
          aria-haspopup="dialog"
          onClick={() => setMenuOpen(true)}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>
        <span>Blind Matching</span>
      </header>
      <aside className="hub-sidebar desktop-sidebar">{menuContent}</aside>
      <dialog
        ref={drawerRef}
        id={drawerId}
        className="mobile-nav-drawer"
        aria-label="메인 메뉴"
        onCancel={(event) => {
          event.preventDefault();
          setMenuOpen(false);
        }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          ) {
            setMenuOpen(false);
          }
        }}
      >
        <div className="hub-sidebar mobile-sidebar">
          <button
            type="button"
            className="ui-interactive mobile-nav-button mobile-nav-close"
            aria-label="메뉴 닫기"
            onClick={() => setMenuOpen(false)}
          >
            <span aria-hidden="true">×</span>
          </button>
          {menuOpen && menuContent}
        </div>
      </dialog>
      <ConfirmModal
        {...confirmationContent.logout}
        open={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        onConfirm={handleLogout}
      />
    </>
  );
}
