/**
 * BuyBright Centralized Application Routes with Performance-Optimized Code Splitting.
 */

import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

// Code-split pages on demand for optimal First Contentful Paint and minimal initial bundle size
const HomePage = lazy(() => import('../pages/HomePage').then((m) => ({ default: m.HomePage })));
const ShopPage = lazy(() => import('../pages/products/ShopPage').then((m) => ({ default: m.ShopPage })));
const ProductDetailPage = lazy(() => import('../pages/products/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })));
const BestsellersPage = lazy(() => import('../pages/products/BestsellersPage').then((m) => ({ default: m.BestsellersPage })));
const NewArrivalsPage = lazy(() => import('../pages/products/NewArrivalsPage').then((m) => ({ default: m.NewArrivalsPage })));
const AboutUsPage = lazy(() => import('../pages/AboutUsPage').then((m) => ({ default: m.AboutUsPage })));
const ContactPage = lazy(() => import('../pages/ContactPage').then((m) => ({ default: m.ContactPage })));
const PrivacyPolicyPage = lazy(() => import('../pages/support/PrivacyPolicyPage').then((m) => ({ default: m.PrivacyPolicyPage })));
const TermsOfUsePage = lazy(() => import('../pages/support/TermsOfUsePage').then((m) => ({ default: m.TermsOfUsePage })));
const ShippingPolicyPage = lazy(() => import('../pages/support/ShippingPolicyPage').then((m) => ({ default: m.ShippingPolicyPage })));
const ReturnPolicyPage = lazy(() => import('../pages/support/ReturnPolicyPage').then((m) => ({ default: m.ReturnPolicyPage })));
const UserProfilePage = lazy(() => import('../pages/UserProfilePage').then((m) => ({ default: m.UserProfilePage })));
const CartPage = lazy(() => import('../pages/checkout/CartPage').then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() => import('../pages/checkout/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const PaymentPage = lazy(() => import('../pages/checkout/PaymentPage').then((m) => ({ default: m.PaymentPage })));
const OrderSuccessPage = lazy(() => import('../pages/checkout/OrderSuccessPage').then((m) => ({ default: m.OrderSuccessPage })));
const TrackOrderPage = lazy(() => import('../pages/checkout/TrackOrderPage').then((m) => ({ default: m.TrackOrderPage })));
const LoginPage = lazy(() => import('../pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('../pages/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })));
const SellerProductsPage = lazy(() => import('../pages/seller/SellerProductsPage').then((m) => ({ default: m.SellerProductsPage })));
const SellerOrdersPage = lazy(() => import('../pages/seller/SellerOrdersPage').then((m) => ({ default: m.SellerOrdersPage })));
const SellerEarningsPage = lazy(() => import('../pages/seller/SellerEarningsPage').then((m) => ({ default: m.SellerEarningsPage })));
const SupportTicketsPage = lazy(() => import('../pages/user/SupportTicketsPage').then((m) => ({ default: m.SupportTicketsPage })));
const AdminDashboardPage = lazy(() => import('../pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));
const AdminSellersPage = lazy(() => import('../pages/admin/AdminSellersPage').then((m) => ({ default: m.AdminSellersPage })));
const AdminSettingsPage = lazy(() => import('../pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage })));
const AdminPayoutsPage = lazy(() => import('../pages/admin/AdminPayoutsPage').then((m) => ({ default: m.AdminPayoutsPage })));
const AdminTicketsPage = lazy(() => import('../pages/admin/AdminTicketsPage').then((m) => ({ default: m.AdminTicketsPage })));
const WalletPage = lazy(() => import('../pages/WalletPage').then((m) => ({ default: m.WalletPage })));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));

const RouteLoadingFallback: React.FC = () => (
  <div className="route-loading-container" aria-label="Loading content" role="status">
    <div className="route-spinner">
      <div className="spinner-ring" />
      <span className="spinner-label">Loading BuyBright...</span>
    </div>
  </div>
);

interface AppRoutesProps {
  searchQuery?: string;
}

export const AppRoutes: React.FC<AppRoutesProps> = ({ searchQuery }) => {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        <Route path="/" element={<HomePage searchQuery={searchQuery} />} />
        <Route path="/shop" element={<ShopPage initialSearchQuery={searchQuery} />} />
        <Route path="/products" element={<ShopPage initialSearchQuery={searchQuery} />} />
        <Route path="/bestsellers" element={<BestsellersPage />} />
        <Route path="/best-sellers" element={<BestsellersPage />} />
        <Route path="/new-arrivals" element={<NewArrivalsPage />} />
        <Route path="/new-arrival" element={<NewArrivalsPage />} />
        <Route path="/shop/:id" element={<ProductDetailPage />} />
        <Route path="/about" element={<AboutUsPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
        <Route path="/terms-of-use" element={<TermsOfUsePage />} />
        <Route path="/terms" element={<TermsOfUsePage />} />
        <Route path="/terms-and-conditions" element={<TermsOfUsePage />} />
        <Route path="/shipping-policy" element={<ShippingPolicyPage />} />
        <Route path="/shipping" element={<ShippingPolicyPage />} />
        <Route path="/return-policy" element={<ReturnPolicyPage />} />
        <Route path="/returns" element={<ReturnPolicyPage />} />
        <Route path="/returns-refunds" element={<ReturnPolicyPage />} />
        <Route path="/refund-policy" element={<ReturnPolicyPage />} />
        <Route path="/profile" element={<UserProfilePage />} />
        <Route path="/tickets" element={<SupportTicketsPage />} />
        <Route path="/wallet" element={<WalletPage />} />

        {/* Shopping Cart & Checkout Placeholders */}
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/payment" element={<PaymentPage />} />
        <Route path="/checkout/payment" element={<PaymentPage />} />
        <Route path="/order-success" element={<OrderSuccessPage />} />
        <Route path="/checkout/success" element={<OrderSuccessPage />} />
        <Route path="/track-order" element={<TrackOrderPage />} />
        <Route path="/track-order/:orderId" element={<TrackOrderPage />} />
        <Route path="/track" element={<TrackOrderPage />} />

        {/* Authentication Suite Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signin" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/signup" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Seller Portal Routes */}
        <Route path="/seller" element={<Navigate to="/seller/products" replace />} />
        <Route path="/seller/products" element={<SellerProductsPage />} />
        <Route path="/seller/orders" element={<SellerOrdersPage />} />
        <Route path="/seller/earnings" element={<SellerEarningsPage />} />

        {/* Administrator Portal Routes */}
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
        <Route path="/admin/sellers" element={<AdminSellersPage />} />
        <Route path="/admin/payouts" element={<AdminPayoutsPage />} />
        <Route path="/admin/tickets" element={<AdminTicketsPage />} />
        <Route path="/admin/settings" element={<AdminSettingsPage />} />
        <Route path="/admin/*" element={<Navigate to="/admin/dashboard" replace />} />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
};

