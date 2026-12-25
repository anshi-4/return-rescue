import { Routes, Route, Navigate } from 'react-router';
import AuthLayout from './components/layout/AuthLayout';
import BuyerLayout from './components/layout/BuyerLayout';
import SellerLayout from './components/layout/SellerLayout';

import LandingPage from './pages/LandingPage';
import DesignSystemPage from './pages/DesignSystemPage';
import AuthPage from './pages/auth/AuthPage';
import BuyerDashboardPage from './pages/buyer/BuyerDashboardPage';
import MyOrdersPage from './pages/buyer/MyOrdersPage';
import RequestReturnPage from './pages/buyer/RequestReturnPage';
import SuggestedFixPage from './pages/buyer/SuggestedFixPage';
import ReturnStatusPage from './pages/buyer/ReturnStatusPage';
import SellerDashboardPage from './pages/seller/SellerDashboardPage';
import ProductManagementPage from './pages/seller/ProductManagementPage';
import SellerReturnReviewPage from './pages/seller/SellerReturnReviewPage';
import RecoveryManagementPage from './pages/seller/RecoveryManagementPage';
import AnalyticsPage from './pages/seller/AnalyticsPage';
import ProfileSettingsPage from './pages/shared/ProfileSettingsPage';
import NotFoundPage from './pages/shared/NotFoundPage';

export default function App() {
  return (
    <Routes>
      {/* Overview / Workspace Switcher */}
      <Route path="/" element={<LandingPage />} />

      {/* Second Life Line Design System Specimen */}
      <Route path="/design" element={<DesignSystemPage />} />

      {/* Screen 1: Login & Signup */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
      </Route>

      {/* Buyer Layout (Screens 2–6 + Screen 12) */}
      <Route path="/buyer" element={<BuyerLayout />}>
        <Route index element={<Navigate to="/buyer/dashboard" replace />} />
        <Route path="dashboard" element={<BuyerDashboardPage />} />
        <Route path="orders" element={<MyOrdersPage />} />
        <Route path="orders/:orderItemId/return" element={<RequestReturnPage />} />
        <Route path="returns/new" element={<RequestReturnPage />} />
        <Route path="suggested-fix" element={<SuggestedFixPage />} />
        <Route path="returns/:id/suggested-fix" element={<SuggestedFixPage />} />
        <Route path="returns" element={<ReturnStatusPage />} />
        <Route path="returns/:id" element={<ReturnStatusPage />} />
        <Route path="profile" element={<ProfileSettingsPage workspaceLabel="Buyer" />} />
      </Route>

      {/* Seller Layout (Screens 7–11 + Screen 12) */}
      <Route path="/seller" element={<SellerLayout />}>
        <Route index element={<Navigate to="/seller/dashboard" replace />} />
        <Route path="dashboard" element={<SellerDashboardPage />} />
        <Route path="products" element={<ProductManagementPage />} />
        <Route path="returns" element={<SellerReturnReviewPage />} />
        <Route path="recovery" element={<RecoveryManagementPage />} />
        <Route path="analytics" element={<AnalyticsPage />} />
        <Route path="profile" element={<ProfileSettingsPage workspaceLabel="Seller" />} />
      </Route>

      {/* Direct shortcut for Screen 12 */}
      <Route path="/profile" element={<Navigate to="/buyer/profile" replace />} />

      {/* Fallback */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
