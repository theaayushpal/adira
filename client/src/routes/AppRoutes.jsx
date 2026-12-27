import { lazy } from 'react';
import { Route, Routes } from 'react-router';
import AppLayout from '../layouts/AppLayout.jsx';
import AskPage from '../pages/AskPage.jsx';
import AuthCallbackPage from '../pages/AuthCallbackPage.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import ForgotPasswordPage from '../pages/ForgotPasswordPage.jsx';
import HomePage from '../pages/HomePage.jsx';
import { PrivacyPage, TermsPage } from '../pages/LegalPages.jsx';
import InsightsPage from '../pages/InsightsPage.jsx';
import LearnPage from '../pages/LearnPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';
import OnboardingPage from '../pages/OnboardingPage.jsx';
import PeriodPage from '../pages/PeriodPage.jsx';
import ProfilePage from '../pages/ProfilePage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import SymptomLogPage from '../pages/SymptomLogPage.jsx';
import SymptomsPage from '../pages/SymptomsPage.jsx';
import ProtectedRoute from './ProtectedRoute.jsx';

const ArticlePage = lazy(() => import('../pages/ArticlePage.jsx')); // keeps the Markdown reader out of the first load

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="auth/callback" element={<AuthCallbackPage />} />
        <Route path="onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
        <Route path="dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
        <Route path="period" element={<ProtectedRoute><PeriodPage /></ProtectedRoute>} />
        <Route path="symptoms" element={<ProtectedRoute><SymptomsPage /></ProtectedRoute>} />
        <Route path="symptoms/log" element={<ProtectedRoute><SymptomLogPage /></ProtectedRoute>} />
        <Route path="insights" element={<ProtectedRoute><InsightsPage /></ProtectedRoute>} />
        <Route path="learn" element={<ProtectedRoute><LearnPage /></ProtectedRoute>} />
        <Route path="learn/:slug" element={<ProtectedRoute><ArticlePage /></ProtectedRoute>} />
        <Route path="ask" element={<ProtectedRoute><AskPage /></ProtectedRoute>} />
        <Route path="profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
