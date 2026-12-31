import React from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { ToastContainer } from './components/common/Toast';
import { QuickViewModal } from './components/products/QuickViewModal';
import { CartDrawer } from './components/products/CartDrawer';
import { AiStylistDrawer } from './components/aiStylist/AiStylistDrawer';
import { HomePage } from './pages/HomePage';
import { CatalogPage } from './pages/CatalogPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { VirtualTryOnPage } from './pages/VirtualTryOnPage';
import { FaceAnalysisPage } from './pages/FaceAnalysisPage';
import { CartPage, WishlistPage, ComparePage } from './pages/CartWishlistPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { AccountPage } from './pages/AccountPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ManagerDashboardPage } from './pages/ManagerDashboardPage';
import { ServicesPage } from './pages/ServicesPage';

const AppShell: React.FC = () => {
  const { route, navigate } = useStore();

  const renderPage = () => {
    switch (route) {
      case 'home':
        return <HomePage />;
      case 'catalog':
        return <CatalogPage />;
      case 'product':
        return <ProductDetailPage />;
      case 'try-on':
        return <VirtualTryOnPage />;
      case 'face-analysis':
        return <FaceAnalysisPage />;
      case 'cart':
        return <CartPage />;
      case 'wishlist':
        return <WishlistPage />;
      case 'compare':
        return <ComparePage />;
      case 'checkout':
        return <CheckoutPage />;
      case 'account':
        return <AccountPage />;
      case 'admin':
        return <AdminDashboardPage />;
      case 'manager':
        return <ManagerDashboardPage />;
      case 'services':
        return <ServicesPage />;
      default:
        return (
          <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
            <p className="font-mono-num text-xs text-[#8C6D46] mb-2">404</p>
            <h1 className="font-display text-5xl font-semibold text-neutral-950 dark:text-white">
              Page not found
            </h1>
            <p className="text-sm text-neutral-500 mt-2">
              The collection or page you requested is unavailable.
            </p>
            <button
              type="button"
              onClick={() => navigate('home')}
              className="mt-6 px-6 py-2.5 bg-neutral-900 dark:bg-neutral-100 text-white dark:text-neutral-900 text-xs font-medium rounded-lg"
            >
              Return Home
            </button>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F7] text-[#111110]">
      <Header />
      <main className="flex-1">{renderPage()}</main>
      <Footer />
      <QuickViewModal />
      <CartDrawer />
      <AiStylistDrawer />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
