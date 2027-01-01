import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import CustomerLayout from './components/customer/CustomerLayout.jsx';
import ItemDetailSheet from './components/customer/ItemDetailSheet.jsx';
import CartDrawer from './components/customer/CartDrawer.jsx';
import OrderTrackerBanner from './components/customer/OrderTrackerBanner.jsx';
import HomePage from './pages/customer/HomePage.jsx';
import FavoritesPage from './pages/customer/FavoritesPage.jsx';
import FeedbackPage from './pages/customer/FeedbackPage.jsx';
import ProfilePage from './pages/customer/ProfilePage.jsx';
import UpdateBanner from './components/common/UpdateBanner.jsx';
import OfflineScreen from './components/common/OfflineScreen.jsx';
import { useApp } from './context/AppContext.jsx';
import { useMenuData } from './hooks/useMenuData.js';

const AdminLogin = lazy(() => import('./pages/admin/AdminLogin.jsx'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard.jsx'));

function AdminRouteFallback() {
  return (
    <div className="flex min-h-[100dvh] w-full items-center justify-center bg-[#12100E] text-[#F3DC8A]">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#D4AF37]/30 border-t-[#D4AF37]" />
    </div>
  );
}

function normalizePath(path) {
  if (!path || path === '/') return '/';
  return path.replace(/\/+$/, '') || '/';
}

export default function App() {
  const [pathname, setPathname] = useState(() =>
    normalizePath(window.location.pathname)
  );
  const [authAdmin, setAuthAdmin] = useState(null);

  const [activeTab, setActiveTab] = useState('home');
  const [selectedItem, setSelectedItem] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [trackerOpen, setTrackerOpen] = useState(false);
  const [forceOfflineScreen, setForceOfflineScreen] = useState(false);
  const { isOnline } = useApp();

  useEffect(() => {
    if (isOnline) {
      setForceOfflineScreen(false);
    }
  }, [isOnline]);

  const navigate = useCallback((to, { replace = false } = {}) => {
    const next = normalizePath(to);
    if (window.location.pathname !== next) {
      if (replace) {
        window.history.replaceState({}, '', next);
      } else {
        window.history.pushState({}, '', next);
      }
    }
    setPathname(next);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPathname(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const isAdminRoute = pathname.startsWith('/admin');

  useEffect(() => {
    const manifestLink =
      document.getElementById('app-manifest') ||
      document.querySelector('link[rel="manifest"]');
    const appleTitle =
      document.getElementById('apple-app-title') ||
      document.querySelector('meta[name="apple-mobile-web-app-title"]');

    if (isAdminRoute) {
      if (manifestLink) manifestLink.setAttribute('href', '/manifest-admin.webmanifest');
      if (appleTitle) appleTitle.setAttribute('content', 'Garba Admin');
      document.title = 'Garba Cafe Admin';
    } else {
      if (manifestLink) manifestLink.setAttribute('href', '/manifest.webmanifest');
      if (appleTitle) appleTitle.setAttribute('content', 'Garba Cafe');
      document.title = 'Garba Cafe — Gerba ano Coffee';
    }
  }, [isAdminRoute]);
  const { data, isLoading, isError } = useMenuData();
  const categories = data?.categories || [];
  const items = data?.items || [];
  const settings = data?.settings || {};
  const usdRate = settings?.usdExchangeRate || 125;
  const hasCachedMenu = items.length > 0 || categories.length > 0;
  const showOfflineOverlay =
    !isOnline &&
    (isAdminRoute ||
      forceOfflineScreen ||
      (!isLoading && !hasCachedMenu));

  let content;

  if (pathname === '/admin/login') {
    content = (
      <Suspense fallback={<AdminRouteFallback />}>
        <AdminLogin
          logoUrl={settings?.logoUrl}
          onLoginSuccess={(admin) => {
            setAuthAdmin(admin);
            navigate('/admin');
          }}
          onBackToMenu={() => navigate('/')}
        />
      </Suspense>
    );
  } else if (isAdminRoute) {
    content = (
      <Suspense fallback={<AdminRouteFallback />}>
        <AdminDashboard
          initialAdmin={authAdmin}
          logoUrl={settings?.logoUrl}
          onRequireLogin={() => {
            setAuthAdmin(null);
            navigate('/admin/login', { replace: true });
          }}
          onOpenCustomerMenu={() => navigate('/')}
        />
      </Suspense>
    );
  } else {
    content = (
      <>
        <CustomerLayout
          activeTab={activeTab}
          onTabChange={setActiveTab}
          logoUrl={settings?.logoUrl}
          floatingBar={
            <OrderTrackerBanner
              usdRate={usdRate}
              onOpenCart={() => setCartOpen(true)}
              trackerOpen={trackerOpen}
              setTrackerOpen={setTrackerOpen}
            />
          }
        >
          {activeTab === 'home' && (
            <HomePage
              categories={categories}
              items={items}
              settings={settings}
              isLoading={isLoading}
              isError={isError}
              onSelectItem={setSelectedItem}
              onGoToFeedback={() => setActiveTab('feedback')}
            />
          )}

          {activeTab === 'favorites' && (
            <FavoritesPage
              items={items}
              usdRate={usdRate}
              onSelectItem={setSelectedItem}
              onExploreMenu={() => setActiveTab('home')}
            />
          )}

          {activeTab === 'feedback' && (
            <FeedbackPage
              logoUrl={settings?.logoUrl}
              onBackToMenu={() => setActiveTab('home')}
            />
          )}

          {activeTab === 'profile' && <ProfilePage settings={settings} />}
        </CustomerLayout>

        <ItemDetailSheet
          item={selectedItem}
          usdRate={usdRate}
          onClose={() => setSelectedItem(null)}
          onGoToFeedback={() => setActiveTab('feedback')}
        />

        <CartDrawer
          isOpen={cartOpen}
          usdRate={usdRate}
          onClose={() => setCartOpen(false)}
          onOrderPlaced={() => setTrackerOpen(true)}
          onOfflineOrderAttempt={() => setForceOfflineScreen(true)}
        />
      </>
    );
  }

  return (
    <>
      <UpdateBanner />
      <AnimatePresence>
        {showOfflineOverlay && (
          <OfflineScreen
            hasCachedMenu={!isAdminRoute && hasCachedMenu}
            onContinueBrowsing={
              !isAdminRoute && hasCachedMenu
                ? () => setForceOfflineScreen(false)
                : undefined
            }
            onRecovered={() => setForceOfflineScreen(false)}
          />
        )}
      </AnimatePresence>
      {content}
    </>
  );
}
