import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import apiClient, {
  clearAdminToken,
  getAdminToken,
  getCachedAdmin,
  setCachedAdmin,
} from '../../api/client.js';
import BrandLogo from '../../components/common/BrandLogo.jsx';
import AdminLayout from '../../components/admin/AdminLayout.jsx';
import AdminOrders from '../../components/admin/AdminOrders.jsx';
import AdminMenu from '../../components/admin/AdminMenu.jsx';
import AdminAnalytics from '../../components/admin/AdminAnalytics.jsx';
import AdminFeedback from '../../components/admin/AdminFeedback.jsx';
import AdminSettings from '../../components/admin/AdminSettings.jsx';
import {
  getCachedBioChallenge,
  setCachedBioChallenge,
} from '../../utils/webauthn.js';

export default function AdminDashboard({
  initialAdmin,
  logoUrl = '',
  onRequireLogin,
  onOpenCustomerMenu,
}) {
  const queryClient = useQueryClient();
  const [admin, setAdmin] = useState(() => initialAdmin || getCachedAdmin());
  const [checking, setChecking] = useState(
    () => !(initialAdmin || getCachedAdmin() || getAdminToken())
  );
  const [activeSection, setActiveSection] = useState('orders');

  useEffect(() => {
    if (initialAdmin) {
      setAdmin(initialAdmin);
      setCachedAdmin(initialAdmin);
      setChecking(false);
    }

    let active = true;
    apiClient
      .get('/api/admin/me')
      .then(({ data }) => {
        if (!active) return;
        if (data?.admin) {
          setAdmin(data.admin);
          setCachedAdmin(data.admin);
          setChecking(false);
          if (
            localStorage.getItem('garba_biometric_enrolled') === 'true' &&
            !getCachedBioChallenge()
          ) {
            apiClient
              .get('/api/admin/biometrics/preissue')
              .then((res) => {
                if (res.data?.nextBioChallenge) {
                  setCachedBioChallenge(res.data.nextBioChallenge);
                }
              })
              .catch(() => {});
          }
        } else {
          clearAdminToken();
          onRequireLogin();
        }
      })
      .catch((err) => {
        if (!active) return;
        const status = err?.response?.status;
        if (status === 401 || !getAdminToken()) {
          clearAdminToken();
          onRequireLogin();
        } else {
          setChecking(false);
        }
      });

    return () => {
      active = false;
    };
  }, [initialAdmin, onRequireLogin]);

  const handleLogout = async () => {
    try {
      sessionStorage.setItem('garba_just_logged_out', '1');
    } catch {
      // Ignore storage errors
    }
    try {
      await apiClient.post('/api/admin/logout');
    } catch {
      // Ignore network errors on logout
    }
    clearAdminToken();
    queryClient.clear();
    onRequireLogin();
  };

  if (checking) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#12100E] bg-hexagon-dark flex flex-col items-center justify-center relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-56 w-56 rounded-full bg-[#D4AF37]/10 blur-3xl animate-pulse"
        />
        <div className="relative flex h-28 w-28 items-center justify-center">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 animate-[spin_5s_linear_infinite] rounded-full border-2 border-dashed border-[#D4AF37]/65"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-[88px] w-[88px] animate-[spin_3s_linear_infinite_reverse] rounded-full border-2 border-t-[#FDE68A] border-r-transparent border-b-[#C89B3C] border-l-transparent"
          />
          <BrandLogo
            logoUrl={logoUrl}
            size="lg"
            className="h-16 w-16 shadow-[0_0_24px_rgba(212,175,55,0.45)] animate-pulse"
          />
        </div>
        <p className="font-serif text-sm tracking-widest uppercase text-[#D4AF37] mt-5 animate-pulse">
          Garba Admin
        </p>
      </div>
    );
  }

  return (
    <AdminLayout
      admin={admin}
      logoUrl={logoUrl}
      activeSection={activeSection}
      onSectionChange={setActiveSection}
      onLogout={handleLogout}
      onOpenCustomerMenu={onOpenCustomerMenu}
    >
      {({ soundProps, onNotify }) => (
        <>
          {activeSection === 'orders' && (
            <AdminOrders {...soundProps} logoUrl={logoUrl} onNotify={onNotify} />
          )}
          {activeSection === 'menu' && <AdminMenu onNotify={onNotify} />}
          {activeSection === 'analytics' && <AdminAnalytics onNotify={onNotify} />}
          {activeSection === 'feedback' && <AdminFeedback />}
          {activeSection === 'qr_settings' && (
            <AdminSettings
              {...soundProps}
              admin={admin}
              onAdminUpdated={setAdmin}
              logoUrl={logoUrl}
              onNotify={onNotify}
              onLogout={handleLogout}
            />
          )}
        </>
      )}
    </AdminLayout>
  );
}
