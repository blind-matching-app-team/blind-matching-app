import { passwordResetLoader } from './passwordResetLoader';
import { createBrowserRouter } from 'react-router-dom';
import ProtectedRoute from '../components/ProtectedRoute';
import AdminReportPage from '../pages/AdminReportPage';
import ErrorPage from '../pages/ErrorPage';
import MatchingWaitingPage from '../pages/MatchingWaitingPage';
import RevealPage from '../pages/RevealPage';
import AuthPage from '../pages/AuthPage';
import ChatListPage from '../pages/ChatListPage';
import ChatPage from '../pages/ChatPage';
import HomePage from '../pages/HomePage';
import NotificationPage from '../pages/NotificationPage';
import { BlockedUsersPage, PaymentHistoryPage } from '../pages/AccountListPage';
import ProfilePage from '../pages/ProfilePage';
import PreferencesPage from '../pages/PreferencesPage';
import IdentityVerificationPage from '../pages/IdentityVerificationPage';
import PhotoVerificationPage from '../pages/PhotoVerificationPage';
import ProfileSetupPage from '../pages/ProfileSetupPage';
import OnboardingPage from '../pages/OnboardingPage';
import SuspendedPage from '../pages/SuspendedPage';
import PasswordResetPage, { ForgotPasswordPage } from '../pages/PasswordResetPage';
import { PrivacyPage, TermsPage } from '../pages/PolicyPage';

const router = createBrowserRouter([
  { path: '*', element: <ErrorPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  // Public: opened from the signup form before an account exists.
  { path: '/terms', element: <TermsPage /> },
  { path: '/privacy', element: <PrivacyPage /> },
  {
    path: '/reset-password',
    loader: passwordResetLoader,
    element: <PasswordResetPage />,
    hydrateFallbackElement: (
      <main className="auth-page-shell">
        <div className="ui-enter auth-card" role="status">
          재설정 링크를 확인하고 있어요…
        </div>
      </main>
    ),
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: '/',
        element: <HomePage />,
      },
      {
        path: '/chat',
        element: <ChatListPage />,
      },
      {
        path: '/chat/:id',
        element: <ChatPage />,
      },
      {
        path: '/matching/waiting',
        element: <MatchingWaitingPage />,
      },
      {
        path: '/matching/:matchId/reveal',
        element: <RevealPage />,
      },
      {
        path: '/notifications',
        element: <NotificationPage />,
      },
      {
        path: '/profile',
        element: <ProfilePage />,
      },
      {
        path: '/profile/edit',
        element: <ProfileSetupPage />,
      },
      { path: '/onboarding', element: <OnboardingPage /> },
      {
        path: '/profile/preferences',
        element: <PreferencesPage />,
      },
      { path: '/profile/payments', element: <PaymentHistoryPage /> },
      { path: '/profile/blocks', element: <BlockedUsersPage /> },
      { path: '/identity-verification', element: <IdentityVerificationPage /> },
      { path: '/profile/photo-verification', element: <PhotoVerificationPage /> },
      // Admin role is enforced by the API (AUTH_005); the page renders without the user sidebar.
      { path: '/admin/reports', element: <AdminReportPage /> },
    ],
  },
  {
    path: '/login',
    element: <AuthPage />,
  },
  {
    path: '/signup',
    element: <AuthPage />,
  },
  {
    path: '/suspended',
    element: <SuspendedPage />,
  },
]);

export default router;
