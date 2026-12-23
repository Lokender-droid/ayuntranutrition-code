import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { CartProvider } from './context/CartContext';
import { StoreLayout } from './components/layout/StoreLayout';
import { ScrollToTop } from './components/ui/ScrollToTop';
import { SmoothScroll } from './components/ui/SmoothScroll';
import { HomePage } from './pages/HomePage';

// Route-level code splitting for optimal bundle performance
const ShopPage = lazy(() => import('./pages/ShopPage').then((m) => ({ default: m.ShopPage })));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage })));
const CartPage = lazy(() => import('./pages/CartPage').then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() => import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage })));
const OrderConfirmationPage = lazy(() => import('./pages/OrderConfirmationPage').then((m) => ({ default: m.OrderConfirmationPage })));
const LoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.RegisterPage })));
const AccountDashboardPage = lazy(() => import('./pages/AccountDashboardPage').then((m) => ({ default: m.AccountDashboardPage })));
const WishlistPage = lazy(() => import('./pages/WishlistPage').then((m) => ({ default: m.WishlistPage })));
const OrderTrackingPage = lazy(() => import('./pages/OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage })));
const AboutPage = lazy(() => import('./pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('./pages/ContentPages').then((m) => ({ default: m.ContactPage })));
const FaqPage = lazy(() => import('./pages/ContentPages').then((m) => ({ default: m.FaqPage })));
const BlogPage = lazy(() => import('./pages/ContentPages').then((m) => ({ default: m.BlogPage })));
const BlogDetailPage = lazy(() => import('./pages/ContentPages').then((m) => ({ default: m.BlogDetailPage })));
const PolicyPage = lazy(() => import('./pages/ContentPages').then((m) => ({ default: m.PolicyPage })));
const DynamicPolicyPage = lazy(() => import('./pages/ContentPages').then((m) => ({ default: m.DynamicPolicyPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })));

// Lazy-loaded Admin CMS bundle
const AdminLayout = lazy(() => import('./pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const AdminDashboardPage = lazy(() => import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })));
const HomepageBuilderPage = lazy(() => import('./pages/admin/HomepageBuilderPage').then((m) => ({ default: m.HomepageBuilderPage })));
const AdminProductsPage = lazy(() => import('./pages/admin/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage })));
const AdminOrdersPage = lazy(() => import('./pages/admin/AdminOrdersPage').then((m) => ({ default: m.AdminOrdersPage })));
const AdminCategoriesPage = lazy(() => import('./pages/admin/AdminCmsResourcesPage').then((m) => ({ default: m.AdminCategoriesPage })));
const AdminCouponsPage = lazy(() => import('./pages/admin/AdminCmsResourcesPage').then((m) => ({ default: m.AdminCouponsPage })));
const AdminShippingPage = lazy(() => import('./pages/admin/AdminCmsResourcesPage').then((m) => ({ default: m.AdminShippingPage })));
const AdminCmsContentPage = lazy(() => import('./pages/admin/AdminCmsResourcesPage').then((m) => ({ default: m.AdminCmsContentPage })));
const AdminMediaPage = lazy(() => import('./pages/admin/AdminCmsResourcesPage').then((m) => ({ default: m.AdminMediaPage })));
const AdminUsersPage = lazy(() => import('./pages/admin/AdminCmsResourcesPage').then((m) => ({ default: m.AdminUsersPage })));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminCmsResourcesPage').then((m) => ({ default: m.AdminSettingsPage })));
const AdminLogsPage = lazy(() => import('./pages/admin/AdminCmsResourcesPage').then((m) => ({ default: m.AdminLogsPage })));

import { ApiError } from './lib/api';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
          return false;
        }
        return failureCount < 1;
      },
      refetchOnWindowFocus: false,
    },
  },
});

const PageFallback = () => (
  <div className="container-page py-16">
    <div className="h-64 rounded-3xl bg-[#EFE7D8]/70 animate-pulse" />
  </div>
);

export const App: React.FC = () => (
  <MotionConfig reducedMotion="user">
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <BrowserRouter>
              <SmoothScroll />
              <ScrollToTop />
              <Suspense fallback={<PageFallback />}>
                <Routes>
                  {/* Public Storefront */}
                  <Route element={<StoreLayout />}>
                    <Route path="/" element={<HomePage />} />
                    <Route path="/shop" element={<ShopPage />} />
                    <Route path="/category/:slug" element={<ShopPage />} />
                    <Route path="/search" element={<ShopPage />} />
                    <Route path="/product/:slug" element={<ProductDetailPage />} />
                    <Route path="/cart" element={<CartPage />} />
                    <Route path="/checkout" element={<CheckoutPage />} />
                    <Route path="/order-confirmation" element={<OrderConfirmationPage />} />
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                    <Route path="/account" element={<AccountDashboardPage />} />
                    <Route path="/wishlist" element={<WishlistPage />} />
                    <Route path="/track-order" element={<OrderTrackingPage />} />
                    <Route path="/about" element={<AboutPage />} />
                    <Route path="/contact" element={<ContactPage />} />
                    <Route path="/faqs" element={<FaqPage />} />
                    <Route path="/blog" element={<BlogPage />} />
                    <Route path="/blog/:slug" element={<BlogDetailPage />} />
                    <Route path="/privacy-policy" element={<PolicyPage slug="privacy-policy" />} />
                    <Route path="/terms" element={<PolicyPage slug="terms" />} />
                    <Route path="/shipping-policy" element={<PolicyPage slug="shipping-policy" />} />
                    <Route path="/refund-policy" element={<PolicyPage slug="refund-policy" />} />
                    <Route path="/cancellation-policy" element={<PolicyPage slug="cancellation-policy" />} />
                    <Route path="/policies/:slug" element={<DynamicPolicyPage />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Route>

                  {/* Admin CMS */}
                  <Route path="/admin" element={<AdminLayout />}>
                    <Route index element={<AdminDashboardPage />} />
                    <Route path="homepage-builder" element={<HomepageBuilderPage />} />
                    <Route path="products" element={<AdminProductsPage />} />
                    <Route path="categories" element={<AdminCategoriesPage />} />
                    <Route path="orders" element={<AdminOrdersPage />} />
                    <Route path="coupons" element={<AdminCouponsPage />} />
                    <Route path="shipping" element={<AdminShippingPage />} />
                    <Route path="cms" element={<AdminCmsContentPage />} />
                    <Route path="media" element={<AdminMediaPage />} />
                    <Route path="users" element={<AdminUsersPage />} />
                    <Route path="settings" element={<AdminSettingsPage />} />
                    <Route path="logs" element={<AdminLogsPage />} />
                  </Route>

                  <Route path="*" element={<Navigate to="/shop" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  </MotionConfig>
);

export default App;
