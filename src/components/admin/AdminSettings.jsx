import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Cpu,
  Download,
  Eye,
  EyeOff,
  Facebook,
  Fingerprint,
  Globe,
  HelpCircle,
  Info,
  Instagram,
  KeyRound,
  Laptop,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Moon,
  Music2,
  Palette,
  Phone,
  Plus,
  QrCode,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Unlock,
  Upload,
  User,
  Users,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import apiClient, { clearAdminToken, setCachedAdmin } from '../../api/client.js';
import {
  base64urlToBuffer,
  bufferToBase64url,
  clearCachedBioChallenge,
  PASSKEY_CREDENTIAL_KEY,
  setCachedBioChallenge,
} from '../../utils/webauthn.js';
import { useApp } from '../../context/AppContext.jsx';
import { getTranslation } from '../../i18n/translations.js';
import BrandLogo from '../common/BrandLogo.jsx';
import AdminQRGenerator from './AdminQRGenerator.jsx';
import { HERO_THEMES, getActiveHeroTheme } from '../../utils/themeEngine.js';
import { playAdminAlertSound } from '../../utils/soundStorage.js';
import { isOrderVibrationEnabled, VIBRATE_STORAGE_KEY } from '../../utils/adminSound.js';

export default function AdminSettings({
  admin,
  onAdminUpdated,
  muted = false,
  logoUrl = '',
  onToggleMute,
  onTestSound,
  onNotify,
  onLogout,
}) {
  const {
    lang,
    setLang,
    theme,
    setTheme,
    deviceId,
    installPromptEvent,
    isAppInstalled,
    isInAppBrowser,
    triggerInstallPrompt,
  } = useApp();
  const ts = getTranslation(lang).adminSettings;
  const queryClient = useQueryClient();

  const [activeSection, setActiveSection] = useState(null); // null | 'profile' | 'qr' | 'brand' | 'alerts' | 'info' | 'appearance' | 'pwa' | 'help' | 'about'
  const [openFaqKey, setOpenFaqKey] = useState('orders');
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [form, setForm] = useState(null);
  const [savedBanner, setSavedBanner] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [heroError, setHeroError] = useState('');
  const [uploadingLoginBanner, setUploadingLoginBanner] = useState(false);
  const [loginBannerError, setLoginBannerError] = useState('');

  // Admin Profile state
  const [profileForm, setProfileForm] = useState({
    displayName: admin?.displayName || 'Garba Owner',
    username: admin?.username || '',
    email: admin?.email || '',
    avatarUrl: admin?.avatarUrl || '',
  });
  const [useAsBrandLogo, setUseAsBrandLogo] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [profileError, setProfileError] = useState('');

  // Admin Password state
  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  // Notification Sound & Vibration state
  const [vibrateEnabled, setVibrateEnabled] = useState(() => isOrderVibrationEnabled());
  const [testAlertTipOpen, setTestAlertTipOpen] = useState(false);
  const [testAlertBusy, setTestAlertBusy] = useState(false);
  const hasNativeSoundPicker =
    typeof window !== 'undefined' &&
    typeof window.AndroidBridge?.pickPhoneNotificationSound === 'function';
  const hasNativeSoundSettings =
    typeof window !== 'undefined' &&
    typeof window.AndroidBridge?.openNotificationSoundSettings === 'function';
  const [selectedPhoneSoundTitle, setSelectedPhoneSoundTitle] = useState(() => {
    try {
      return window.AndroidBridge?.getSelectedPhoneSoundTitle?.() || 'System Default';
    } catch {
      return 'System Default';
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    window.__garbaOnPhoneSoundPicked = (title) => {
      const nextTitle = title || 'System Default';
      setSelectedPhoneSoundTitle(nextTitle);
      onNotify?.(`Phone alert sound set to: ${nextTitle}`);
    };
    return () => {
      delete window.__garbaOnPhoneSoundPicked;
    };
  }, [onNotify]);

  // Browser Web Push state
  const [pushBusy, setPushBusy] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushNotice, setPushNotice] = useState('');
  const isAndroidApk =
    typeof window !== 'undefined' && Boolean(window.AndroidBridge);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return;
    }
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (sub) setPushEnabled(true);
      })
      .catch(() => {});
  }, []);

  const handleEnableWebPush = async () => {
    if (
      typeof window === 'undefined' ||
      !('Notification' in window) ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      setPushNotice('Push notifications are not supported on this browser.');
      return;
    }
    setPushBusy(true);
    setPushNotice('');
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setPushNotice('Notification permission was denied.');
        return;
      }

      const { data: vapidData } = await apiClient.get('/api/admin/push/vapid-key');
      const publicKey = vapidData?.publicKey;
      if (!publicKey) {
        setPushNotice('VAPID_PUBLIC_KEY is not configured on the server yet.');
        return;
      }

      const padding = '='.repeat((4 - (publicKey.length % 4)) % 4);
      const base64 = (publicKey + padding).replace(/-/g, '+').replace(/_/g, '/');
      const rawData = window.atob(base64);
      const applicationServerKey = new Uint8Array(rawData.length);
      for (let i = 0; i < rawData.length; i += 1) {
        applicationServerKey[i] = rawData.charCodeAt(i);
      }

      const reg = await navigator.serviceWorker.ready;
      let subscription = await reg.pushManager.getSubscription();
      if (!subscription) {
        subscription = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        });
      }

      await apiClient.post('/api/admin/push/sync-token', {
        deviceId: deviceId || 'web-admin',
        platform: 'web',
        webSubscription: subscription.toJSON(),
      });

      setPushEnabled(true);
      setPushNotice('Browser Push Alerts active! You will receive closed-app alerts.');
      onNotify?.('Browser Push Alerts enabled');
    } catch (err) {
      setPushNotice(err.response?.data?.message || err.message || 'Could not enable push alerts.');
    } finally {
      setPushBusy(false);
    }
  };

  // PWA Install Prompt notice
  const [pwaNotice, setPwaNotice] = useState('');

  // Team & Active Devices state
  const [addAdminOpen, setAddAdminOpen] = useState(false);
  const [newAdminForm, setNewAdminForm] = useState({
    displayName: '',
    username: '',
    email: '',
    password: '',
    role: 'staff',
  });
  const [showNewAdminPw, setShowNewAdminPw] = useState(false);
  const [newAdminError, setNewAdminError] = useState('');
  const [teamConfirm, setTeamConfirm] = useState(null); // { type: 'revokeOthers' | 'revokeSession' | 'deleteAdmin', id?, label? }

  const { data: sessionsData, isLoading: sessionsLoading } = useQuery({
    queryKey: ['admin-sessions'],
    queryFn: async () => (await apiClient.get('/api/admin/sessions')).data,
    enabled: activeSection === 'team',
    refetchInterval: activeSection === 'team' ? 5000 : false,
  });

  const { data: teamData, isLoading: teamLoading } = useQuery({
    queryKey: ['admin-team'],
    queryFn: async () => (await apiClient.get('/api/admin/team')).data,
    enabled: activeSection === 'team' && admin?.role === 'owner',
  });

  const { data: locksData, isLoading: locksLoading } = useQuery({
    queryKey: ['admin-locks'],
    queryFn: async () => (await apiClient.get('/api/admin/locks')).data,
    enabled: activeSection === 'team' && admin?.role === 'owner',
    refetchInterval: activeSection === 'team' && admin?.role === 'owner' ? 5000 : false,
  });

  const unlockMutation = useMutation({
    mutationFn: async (payload) =>
      (await apiClient.post('/api/admin/locks/unlock', payload)).data,
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['admin-locks'] });
      onNotify?.(
        variables?.all
          ? 'All locked login attempts cleared.'
          : 'Login access unlocked.'
      );
    },
  });

  const revokeSessionMutation = useMutation({
    mutationFn: async (sessionId) =>
      (await apiClient.delete(`/api/admin/sessions/${sessionId}`)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-sessions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-team'] });
      setTeamConfirm(null);
      onNotify?.('Device session logged out.');
    },
  });

  const revokeOthersMutation = useMutation({
    mutationFn: async () =>
      (await apiClient.post('/api/admin/sessions/revoke-others')).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-sessions'] });
      queryClient.invalidateQueries({ queryKey: ['admin-team'] });
      setTeamConfirm(null);
      onNotify?.('All other devices logged out.');
    },
  });

  const createTeamMutation = useMutation({
    mutationFn: async (payload) =>
      (await apiClient.post('/api/admin/team', payload)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-team'] });
      setAddAdminOpen(false);
      setNewAdminError('');
      setNewAdminForm({
        displayName: '',
        username: '',
        email: '',
        password: '',
        role: 'staff',
      });
      onNotify?.('New admin added.');
    },
    onError: (err) => {
      setNewAdminError(
        err.response?.data?.message || 'Failed to create admin account.'
      );
    },
  });

  const deleteTeamMutation = useMutation({
    mutationFn: async (id) =>
      (await apiClient.delete(`/api/admin/team/${id}`)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-team'] });
      queryClient.invalidateQueries({ queryKey: ['admin-sessions'] });
      setTeamConfirm(null);
      onNotify?.('Admin removed.');
    },
  });

  useEffect(() => {
    if (admin) {
      setProfileForm({
        displayName: admin.displayName || 'Garba Owner',
        username: admin.username || '',
        email: admin.email || '',
        avatarUrl: admin.avatarUrl || '',
      });
      setRecoveryEmailInput(admin.recoveryEmail || admin.email || '');
      const hasApkBio =
        typeof window !== 'undefined' &&
        Boolean(window.AndroidBridge?.isBiometricAvailable?.());
      if (hasApkBio) {
        setBiometricActive(
          Boolean(
            window.AndroidBridge?.isBiometricEnabled?.() &&
              window.AndroidBridge?.getTrustedToken?.()
          )
        );
      } else {
        const hasLocalCred = Boolean(localStorage.getItem(PASSKEY_CREDENTIAL_KEY));
        const serverCount = Number(admin.passkeyCount ?? admin.passkeyCredentials?.length ?? 0);
        setBiometricActive(hasLocalCred || serverCount > 0);
      }
    }
  }, [admin]);

  const [recoveryEmailInput, setRecoveryEmailInput] = useState(
    () => admin?.recoveryEmail || admin?.email || ''
  );
  const [biometricActive, setBiometricActive] = useState(() => {
    if (
      typeof window !== 'undefined' &&
      window.AndroidBridge?.isBiometricAvailable?.()
    ) {
      return Boolean(
        window.AndroidBridge?.isBiometricEnabled?.() &&
          window.AndroidBridge?.getTrustedToken?.()
      );
    }
    return Boolean(
      localStorage.getItem(PASSKEY_CREDENTIAL_KEY) ||
        (admin?.passkeyCredentials?.length ?? 0) > 0
    );
  });
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [biometricStatusMsg, setBiometricStatusMsg] = useState('');
  const [biometricError, setBiometricError] = useState('');

  const recoveryEmailMutation = useMutation({
    mutationFn: async (email) =>
      (await apiClient.patch('/api/admin/security/email', { email })).data,
    onSuccess: (res) => {
      if (res?.admin) {
        onAdminUpdated?.(res.admin);
        setCachedAdmin(res.admin);
      }
      if (res?.emailSent === false) {
        onNotify?.(
          `Email saved, but mail delivery failed: ${res.emailError || 'Check mail configuration'}`
        );
      } else {
        onNotify?.('✉️ Recovery email saved & welcome email sent!');
      }
    },
    onError: (err) => {
      onNotify?.(
        err.response?.data?.message || 'Failed to update recovery email.'
      );
    },
  });

  const handleToggleBiometric = async () => {
    if (biometricBusy) return;
    setBiometricError('');

    const hasApkBio =
      typeof window !== 'undefined' &&
      Boolean(window.AndroidBridge?.isBiometricAvailable?.());

    if (hasApkBio) {
      if (biometricActive) {
        setBiometricBusy(true);
        setBiometricStatusMsg('Disabling biometric login...');
        try {
          window.AndroidBridge?.clearTrustedToken?.();
          window.AndroidBridge?.setBiometricEnabled?.(false);
          localStorage.removeItem('garba_biometric_enrolled');
          setBiometricActive(false);
          setBiometricStatusMsg('');
          onNotify?.('Biometric login disabled for this device.');
        } catch (err) {
          setBiometricError(err?.message || 'Failed to disable biometric login.');
          setBiometricStatusMsg('');
        } finally {
          setBiometricBusy(false);
        }
        return;
      }

      setBiometricBusy(true);
      setBiometricStatusMsg('Enrolling device biometrics...');
      try {
        const apkDeviceId =
          window.AndroidBridge?.getDeviceId?.() || deviceId || 'android-apk';
        const { data } = await apiClient.post('/api/admin/biometrics/apk-enroll', {
          deviceId: apkDeviceId,
        });
        if (!data?.biometricToken) {
          throw new Error('Server did not return a biometric token.');
        }
        window.AndroidBridge?.saveTrustedToken?.(data.biometricToken);
        window.AndroidBridge?.setBiometricEnabled?.(true);
        localStorage.setItem('garba_biometric_enrolled', 'true');
        setBiometricActive(true);
        setBiometricStatusMsg('');
        try {
          navigator.vibrate?.(20);
        } catch {
          // Ignore
        }
        onNotify?.('👆 Fingerprint / Face Unlock enabled for this device!');
      } catch (err) {
        setBiometricActive(false);
        setBiometricStatusMsg('');
        setBiometricError(
          err.response?.data?.message ||
            err.message ||
            'Failed to enroll device biometrics.'
        );
      } finally {
        setBiometricBusy(false);
      }
      return;
    }

    if (biometricActive) {
      setBiometricBusy(true);
      setBiometricStatusMsg('Disabling biometric login...');
      try {
        const savedId = localStorage.getItem(PASSKEY_CREDENTIAL_KEY) || undefined;
        await apiClient.post('/api/admin/biometrics/revoke', {
          credentialId: savedId,
        });
        localStorage.removeItem(PASSKEY_CREDENTIAL_KEY);
        localStorage.removeItem('garba_biometric_enrolled');
        clearCachedBioChallenge();
        setBiometricActive(false);
        setBiometricStatusMsg('');
        onNotify?.('Biometric login disabled for this device.');
      } catch (err) {
        setBiometricError(
          err.response?.data?.message || 'Failed to revoke biometric passkey.'
        );
        setBiometricStatusMsg('');
      } finally {
        setBiometricBusy(false);
      }
      return;
    }

    if (
      typeof window === 'undefined' ||
      !window.PublicKeyCredential ||
      !navigator.credentials?.create
    ) {
      setBiometricError(
        'Your browser does not support WebAuthn Passkeys on this device.'
      );
      return;
    }

    setBiometricBusy(true);
    setBiometricStatusMsg('Please verify your fingerprint/face now...');

    try {
      const { data: opts } = await apiClient.post(
        '/api/admin/biometrics/enroll-challenge'
      );

      const credential = await navigator.credentials.create({
        publicKey: {
          challenge: base64urlToBuffer(opts.challenge),
          rp: {
            name: opts.rp?.name || 'Garba Cafe Admin',
            id: window.location.hostname,
          },
          user: {
            id: base64urlToBuffer(opts.user.id),
            name: opts.user.name,
            displayName: opts.user.displayName,
          },
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 },
          ],
          authenticatorSelection: opts.authenticatorSelection || {
            authenticatorAttachment: 'platform',
            userVerification: 'required',
            residentKey: 'preferred',
          },
          timeout: 60000,
          excludeCredentials: (opts.excludeCredentials || []).map((c) => ({
            id: base64urlToBuffer(c.id),
            type: 'public-key',
            transports: ['internal'],
          })),
        },
      });

      if (!credential) {
        throw new Error('Biometric verification was cancelled.');
      }

      const credentialId = bufferToBase64url(credential.rawId);
      const rawPublicKey =
        typeof credential.response?.getPublicKey === 'function' &&
        credential.response.getPublicKey()
          ? bufferToBase64url(credential.response.getPublicKey())
          : bufferToBase64url(credential.response.attestationObject);

      const { data: verifyRes } = await apiClient.post(
        '/api/admin/biometrics/enroll-verify',
        {
          credentialId,
          publicKey: rawPublicKey,
        }
      );

      localStorage.setItem(PASSKEY_CREDENTIAL_KEY, credentialId);
      localStorage.setItem('garba_biometric_enrolled', 'true');
      if (verifyRes?.nextBioChallenge) {
        setCachedBioChallenge(verifyRes.nextBioChallenge);
      }
      setBiometricActive(true);
      setBiometricStatusMsg('');
      try {
        navigator.vibrate?.(20);
      } catch {
        // Ignore
      }
      onNotify?.('👆 Fingerprint / Passkey verified & enabled!');
    } catch (err) {
      setBiometricActive(false);
      setBiometricStatusMsg('');
      setBiometricError(
        err.response?.data?.message ||
          err.message ||
          'Biometric verification cancelled or failed.'
      );
    } finally {
      setBiometricBusy(false);
    }
  };

  const { data, isLoading } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => (await apiClient.get('/api/admin/settings')).data,
  });

  useEffect(() => {
    if (data?.settings && !form) {
      const s = data.settings;
      setForm({
        cafeName: s.cafeName || '',
        logoUrl: s.logoUrl || '',
        logoPublicId: s.logoPublicId || '',
        adminLoginBannerUrl: s.adminLoginBannerUrl || '',
        adminLoginBannerPublicId: s.adminLoginBannerPublicId || '',
        heroBanner: {
          mode: s.heroBanner?.mode || 'auto_weekly',
          presetTheme: s.heroBanner?.presetTheme || 'obsidian_gold',
          customImageUrl: s.heroBanner?.customImageUrl || '',
          customImagePublicId: s.heroBanner?.customImagePublicId || '',
          customBadgeText: s.heroBanner?.customBadgeText || '',
        },
        usdExchangeRate: s.usdExchangeRate || 125,
        heroTagline: {
          en: s.heroTagline?.en || '',
          om: s.heroTagline?.om || '',
          am: s.heroTagline?.am || '',
        },
        aboutText: {
          en: s.aboutText?.en || '',
          om: s.aboutText?.om || '',
          am: s.aboutText?.am || '',
        },
        workingHours: s.workingHours || '',
        phone: s.phone || '',
        wifiName: s.wifiName || 'Garba_Cafe_Guest',
        wifiPassword: s.wifiPassword || 'GerbaAno2026',
        socialLinks: {
          telegram: s.socialLinks?.telegram || '',
          whatsapp: s.socialLinks?.whatsapp || '',
          instagram: s.socialLinks?.instagram || '',
          tiktok: s.socialLinks?.tiktok || '',
          facebook: s.socialLinks?.facebook || '',
        },
        googleMapEmbedUrl:
          s.googleMapEmbedUrl ||
          'https://maps.google.com/maps?q=5.6438531,38.2379223+(GERBA+ANNO+COFFEE)&t=&z=18&ie=UTF8&iwloc=&output=embed',
        googleMapDirectionsUrl:
          s.googleMapDirectionsUrl ||
          'https://www.google.com/maps/place/GERBA+ANNO+COFFEE/@5.6438531,38.2379223,17z/data=!3m1!4b1!4m6!3m5!1s0x17ba4bd382068b43:0x86005fecde4d94c8!8m2!3d5.6438531!4d38.2379223!16s%2Fg%2F11_1jsg29q',
      });
    }
  }, [data, form]);

  const saveMutation = useMutation({
    mutationFn: async (payload) =>
      (await apiClient.put('/api/admin/settings', payload)).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      queryClient.invalidateQueries({ queryKey: ['public-menu'] });
      setSavedBanner(true);
      onNotify?.(ts.savedNotice);
      setTimeout(() => setSavedBanner(false), 3000);
    },
  });

  const profileMutation = useMutation({
    mutationFn: async (payload) => {
      const res = (await apiClient.patch('/api/admin/profile', payload)).data;
      if (useAsBrandLogo && form) {
        const nextLogoUrl = payload.avatarUrl || '';
        await apiClient.put('/api/admin/settings', {
          ...form,
          logoUrl: nextLogoUrl,
          usdExchangeRate: Number(form.usdExchangeRate),
        });
        setForm((prev) => (prev ? { ...prev, logoUrl: nextLogoUrl } : prev));
        queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
        queryClient.invalidateQueries({ queryKey: ['public-menu'] });
      }
      return res;
    },
    onSuccess: (res) => {
      setProfileError('');
      if (res?.admin) onAdminUpdated?.(res.admin);
      onNotify?.(ts.profileForm.profileUpdated);
    },
    onError: (err) => {
      setProfileError(
        err.response?.data?.message || 'Failed to update admin profile.'
      );
    },
  });

  const passwordMutation = useMutation({
    mutationFn: async ({ currentPassword, newPassword }) =>
      (await apiClient.patch('/api/admin/password', { currentPassword, newPassword }))
        .data,
    onSuccess: () => {
      setPwError('');
      setPwSuccess(ts.passwordUpdated);
      setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      onNotify?.(ts.passwordUpdated);
      setTimeout(() => setPwSuccess(''), 3500);
    },
    onError: (err) => {
      setPwSuccess('');
      setPwError(err.response?.data?.message || 'Failed to update password.');
    },
  });

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    setProfileError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const { data: res } = await apiClient.post('/api/admin/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setProfileForm((prev) => ({
        ...prev,
        avatarUrl: res.imageUrl || res.url || '',
      }));
    } catch (err) {
      setProfileError(
        err.response?.data?.message ||
          'Avatar upload failed. You can paste an image URL instead.'
      );
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const handleToggleVibrate = () => {
    const next = !vibrateEnabled;
    setVibrateEnabled(next);
    try {
      localStorage.setItem(VIBRATE_STORAGE_KEY, String(next));
      if (next) navigator.vibrate?.(40);
    } catch {
      // Ignore storage/vibration errors
    }
    onNotify?.(next ? 'Vibration on new order enabled' : 'Vibration on new order disabled');
  };

  const handlePickPhoneSound = () => {
    try {
      window.AndroidBridge?.pickPhoneNotificationSound?.();
    } catch {
      onNotify?.('Could not open phone sound picker.');
    }
  };

  const handlePreviewPhoneSound = () => {
    try {
      window.AndroidBridge?.previewPhoneNotificationSound?.();
    } catch {
      onNotify?.('Could not preview phone notification sound.');
    }
  };

  const handleOpenPhoneSoundSettings = () => {
    try {
      window.AndroidBridge?.openNotificationSoundSettings?.();
    } catch {
      onNotify?.('Could not open phone notification sound settings.');
    }
  };

  const handleSendTestAlertForSound = async () => {
    setTestAlertTipOpen(true);
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushNotice('Notifications are not supported in this browser.');
      return;
    }
    setTestAlertBusy(true);
    setPushNotice('');
    try {
      let permission = Notification.permission;
      if (permission !== 'granted') {
        permission = await Notification.requestPermission();
      }
      if (permission !== 'granted') {
        setPushNotice('Please allow notifications in your browser to send a test alert.');
        return;
      }

      const notifOptions = {
        body: 'Long-press this alert → Settings/Gear → Sound & Vibrate to pick your phone tone.',
        icon: '/pwa-192.png',
        badge: '/pwa-192.png',
        vibrate: [400, 150, 400, 150, 500],
        tag: 'garba-order-alert',
        renotify: true,
        requireInteraction: true,
      };

      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.ready;
        await reg.showNotification('🔔 Garba Admin Order Alert', notifOptions);
      } else {
        new Notification('🔔 Garba Admin Order Alert', notifOptions);
      }
      onNotify?.('Test alert sent! Long-press it to pick your phone sound.');
    } catch (err) {
      setPushNotice(err?.message || 'Could not display test notification.');
    } finally {
      setTestAlertBusy(false);
    }
  };

  const handleTestSoundClick = async () => {
    if (onTestSound) {
      await onTestSound();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = AudioCtx ? new AudioCtx() : null;
    if (ctx && ctx.state === 'suspended') await ctx.resume();
    await playAdminAlertSound(ctx);
  };

  const handleHeroUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHero(true);
    setHeroError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const { data: res } = await apiClient.post('/api/admin/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm((prev) => ({
        ...prev,
        heroBanner: {
          ...prev.heroBanner,
          mode: 'custom_image',
          customImageUrl: res.imageUrl || res.url || '',
          customImagePublicId: res.imagePublicId || res.publicId || '',
        },
      }));
    } catch (err) {
      setHeroError(
        err.response?.data?.message ||
          'Banner upload failed. You can paste a direct image URL instead.'
      );
    } finally {
      setUploadingHero(false);
      e.target.value = '';
    }
  };

  const handleLoginBannerUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLoginBanner(true);
    setLoginBannerError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const { data: res } = await apiClient.post('/api/admin/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm((prev) => ({
        ...prev,
        adminLoginBannerUrl: res.imageUrl || res.url || '',
        adminLoginBannerPublicId: res.imagePublicId || res.publicId || '',
      }));
    } catch (err) {
      setLoginBannerError(
        err.response?.data?.message ||
          'Upload failed. You can paste a direct image URL instead.'
      );
    } finally {
      setUploadingLoginBanner(false);
      e.target.value = '';
    }
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    setPwError('');
    setPwSuccess('');
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwError(ts.passwordMismatch);
      return;
    }
    passwordMutation.mutate({
      currentPassword: pwForm.currentPassword,
      newPassword: pwForm.newPassword,
    });
  };

  const handleInstallPwa = async () => {
    const choice = await triggerInstallPrompt();
    if (choice?.outcome === 'accepted') {
      setPwaNotice('Garba Admin App installed!');
    } else if (choice?.outcome === 'unavailable') {
      setPwaNotice(
        'To install as a real app, tap ⋮ → Open in Chrome first, then tap Install App!'
      );
    }
  };

  if (isLoading || !form) {
    return <div className="py-8 text-sm text-[#CDB085]">Loading settings...</div>;
  }

  const previewHero = getActiveHeroTheme(form.heroBanner);
  const previewTheme = previewHero.theme;
  const rawName = form.cafeName || 'Garba Cafe (Gerba Ano Coffee)';
  const parenMatch = rawName.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
  const previewTitle = parenMatch ? parenMatch[1].trim() : rawName;
  const previewSub = parenMatch ? parenMatch[2].trim() : '';

  const hubRows = [
    {
      id: 'profile',
      title: ts.hub.profileTitle,
      sub: ts.hub.profileSub,
      icon: ShieldCheck,
      badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/35',
    },
    {
      id: 'qr',
      title: ts.hub.qrTitle,
      sub: ts.hub.qrSub,
      icon: QrCode,
      badgeClass: 'bg-amber-500/20 text-[#FDE68A] border-[#D4AF37]/45',
    },
    {
      id: 'brand',
      title: ts.hub.brandTitle,
      sub: ts.hub.brandSub,
      icon: Palette,
      badgeClass: 'bg-purple-500/20 text-purple-300 border-purple-500/35',
    },
    {
      id: 'team',
      title: ts.hub.teamTitle,
      sub: ts.hub.teamSub,
      icon: Users,
      badgeClass: 'bg-indigo-500/20 text-indigo-300 border-[#D4AF37]/45',
    },
    {
      id: 'alerts',
      title: ts.hub.alertsTitle,
      sub: ts.hub.alertsSub,
      icon: Bell,
      badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/35',
    },
    {
      id: 'info',
      title: ts.hub.infoTitle,
      sub: ts.hub.infoSub,
      icon: MapPin,
      badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/35',
    },
    {
      id: 'appearance',
      title: ts.hub.appearanceTitle,
      sub: ts.hub.appearanceSub,
      icon: Globe,
      badgeClass: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/35',
    },
    {
      id: 'pwa',
      title: ts.hub.pwaTitle,
      sub: ts.hub.pwaSub,
      icon: Smartphone,
      badgeClass: 'bg-teal-500/20 text-teal-300 border-teal-500/35',
    },
    {
      id: 'help',
      title: ts.hub.helpTitle,
      sub: ts.hub.helpSub,
      icon: HelpCircle,
      badgeClass: 'bg-sky-500/20 text-sky-300 border-sky-500/35',
    },
    {
      id: 'about',
      title: ts.hub.aboutTitle,
      sub: ts.hub.aboutSub,
      icon: Info,
      badgeClass: 'bg-[#D4AF37]/15 text-[#8C6818] border-[#D4AF37]/30 dark:bg-white/10 dark:text-[#FAF8F5] dark:border-white/20',
    },
  ];

  const activeRowMeta = hubRows.find((r) => r.id === activeSection);

  const renderSaveBar = () => (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4AF37]/30 bg-white/95 p-3.5 shadow-sm dark:bg-[#1A140E]/95">
      {savedBanner ? (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          {ts.savedNotice}
        </span>
      ) : (
        <span className="text-xs text-[#5C4530] dark:text-[#CDB085]">
          Changes apply live to Customer &amp; Admin apps.
        </span>
      )}
      <button
        type="submit"
        disabled={saveMutation.isPending}
        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] px-4 py-2.5 text-xs font-extrabold text-[#12100E] shadow-sm transition hover:brightness-105 active:scale-95 disabled:opacity-70"
      >
        {saveMutation.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Save className="h-4 w-4" />
        )}
        {saveMutation.isPending ? ts.saving : ts.saveAll}
      </button>
    </div>
  );

  return (
    <AnimatePresence mode="wait">
      {activeSection === null ? (
        <motion.div
          key="settings-hub"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.18 }}
          className="space-y-4"
        >
          {/* Top Profile Card */}
          <button
            type="button"
            onClick={() => setActiveSection('profile')}
            className="mb-4 flex w-full items-center gap-3.5 rounded-2xl border border-[#D4AF37]/30 bg-white/95 p-4 text-left shadow-md transition hover:border-[#D4AF37]/55 active:scale-[0.99] dark:bg-[#1A140E]/95"
          >
            {admin?.avatarUrl ? (
              <img
                src={admin.avatarUrl}
                alt={admin.displayName || admin.username}
                className="h-14 w-14 shrink-0 rounded-full border-2 border-[#D4AF37]/60 object-cover"
              />
            ) : (
              <BrandLogo logoUrl={form.logoUrl || logoUrl} size="md" />
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate font-serif text-base font-bold text-[#1A120B] dark:text-[#FAF8F5]">
                {admin?.displayName || 'Garba Owner'}
              </p>
              <p className="truncate text-xs font-bold text-[#8C6818] dark:text-[#D4AF37]">
                @{admin?.username || 'admin'}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[#5C4530] dark:text-[#CDB085]">
                {ts.hubSubtitle}
              </p>
            </div>

            <ChevronRight className="h-5 w-5 shrink-0 text-[#8C6818] dark:text-[#D4AF37]/75" />
          </button>

          {/* Clean Grouped Menu Container */}
          <div className="divide-y divide-[#D4AF37]/15 overflow-hidden rounded-2xl border border-[#D4AF37]/30 bg-white/95 shadow-lg dark:bg-[#1A140E]/95">
            {hubRows.map((row) => {
              const Icon = row.icon;
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => setActiveSection(row.id)}
                  className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-[#FAF5EB] active:bg-[#F3E9D2] dark:hover:bg-[#241A12]/70 dark:active:bg-[#281C13]"
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${row.badgeClass}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#1A120B] dark:text-[#FAF8F5]">
                      {row.title}
                    </p>
                    <p className="truncate text-xs text-[#5C4530] dark:text-[#CDB085]">{row.sub}</p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[#8C6818] dark:text-[#9E8B75]" />
                </button>
              );
            })}
          </div>

          {/* Standalone Log Out Button */}
          <button
            type="button"
            onClick={() => setLogoutConfirmOpen(true)}
            className="mt-4 flex w-full items-center justify-center gap-2.5 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm font-semibold text-rose-700 shadow-md transition-all hover:bg-rose-500/20 active:scale-[0.99] dark:bg-rose-950/35 dark:text-rose-300 dark:hover:bg-rose-950/55"
          >
            <LogOut className="h-4 w-4" />
            <span>{ts.logout}</span>
          </button>

          {logoutConfirmOpen &&
            createPortal(
              <div
                className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
                role="dialog"
                aria-modal="true"
                aria-labelledby="logout-confirm-title"
              >
                <div className="w-full max-w-sm space-y-4 rounded-3xl border border-rose-500/35 bg-[#18120D] p-5 text-[#FAF8F5] shadow-2xl">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-rose-500/40 bg-rose-950/60 text-rose-300">
                      <LogOut className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h3
                        id="logout-confirm-title"
                        className="font-serif text-base font-bold text-[#FAF8F5]"
                      >
                        {ts.logoutConfirmTitle}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#CDB085]">
                        {ts.logoutConfirmMsg}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={loggingOut}
                      onClick={() => setLogoutConfirmOpen(false)}
                      className="rounded-xl border border-[#D4AF37]/30 bg-[#120D08] px-4 py-2 text-xs font-bold text-[#F3DC8A] transition hover:border-[#D4AF37]/60 active:scale-95 disabled:opacity-60"
                    >
                      {ts.cancel}
                    </button>
                    <button
                      type="button"
                      disabled={loggingOut}
                      onClick={async () => {
                        setLoggingOut(true);
                        try {
                          if (onLogout) {
                            await onLogout();
                          } else {
                            try {
                              await apiClient.post('/api/admin/logout');
                            } catch {
                              // Ignore network errors on logout
                            }
                            try {
                              sessionStorage.setItem('garba_just_logged_out', '1');
                            } catch {
                              // Ignore
                            }
                            clearAdminToken();
                            queryClient.clear();
                            window.history.replaceState({}, '', '/admin/login');
                            window.location.replace('/admin/login');
                          }
                        } finally {
                          setLoggingOut(false);
                          setLogoutConfirmOpen(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/60 bg-gradient-to-r from-rose-600 to-rose-700 px-4 py-2 text-xs font-extrabold text-white shadow-[0_4px_14px_rgba(225,29,72,0.35)] transition hover:from-rose-500 hover:to-rose-600 active:scale-95 disabled:opacity-60"
                    >
                      {loggingOut && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>{ts.yesLogout}</span>
                    </button>
                  </div>
                </div>
              </div>,
              document.body
            )}
        </motion.div>
      ) : (
        <motion.div
          key={`section-${activeSection}`}
          initial={{ opacity: 0, x: 14 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -14 }}
          transition={{ duration: 0.18 }}
          className="space-y-4"
        >
          {/* Sticky Back Header */}
          <div className="sticky top-0 z-20 flex items-center justify-between gap-2 rounded-2xl border border-[#D4AF37]/25 bg-white/95 px-3 py-2.5 shadow-sm backdrop-blur-md dark:bg-[#16100B]/95">
            <button
              type="button"
              onClick={() => setActiveSection(null)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D4AF37]/30 bg-[#FAF5EB] px-3 py-1.5 text-xs font-bold text-[#8C6818] transition hover:border-[#D4AF37]/60 active:scale-95 dark:bg-[#1A140E] dark:text-[#F3DC8A]"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span>{ts.backToSettings.replace(/^←\s*/, '')}</span>
            </button>
            <span className="whitespace-nowrap font-serif text-sm font-bold text-[#1A120B] dark:text-[#FAF8F5]">
              {activeRowMeta?.title}
            </span>
          </div>

          {/* ==================== PROFILE & SECURITY ==================== */}
          {activeSection === 'profile' && (
            <div className="space-y-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  profileMutation.mutate(profileForm);
                }}
                className="space-y-4 rounded-3xl border border-[#D4AF37]/30 bg-white/95 p-5 text-[#1A120B] shadow-md dark:bg-[#1A140E]/95 dark:text-[#FAF8F5]"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/20 text-emerald-300">
                    <User className="h-4 w-4" />
                  </div>
                  <h3 className="text-sm font-bold">{ts.profileForm.title}</h3>
                </div>

                {profileError && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-300">
                    {profileError}
                  </div>
                )}

                <div className="flex items-center gap-3.5">
                  {profileForm.avatarUrl ? (
                    <img
                      src={profileForm.avatarUrl}
                      alt="Avatar"
                      className="h-16 w-16 shrink-0 rounded-full border-2 border-[#D4AF37]/50 object-cover"
                    />
                  ) : (
                    <BrandLogo logoUrl={form.logoUrl || logoUrl} size="lg" />
                  )}
                  <div className="flex-1 space-y-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E6C665] to-[#D4AF37] px-3.5 py-2 text-xs font-extrabold text-[#12100E] shadow-sm active:scale-95">
                      {uploadingAvatar ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {uploadingAvatar
                          ? 'Uploading...'
                          : ts.profileForm.uploadAvatar}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarUpload}
                        disabled={uploadingAvatar}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="url"
                      value={profileForm.avatarUrl}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, avatarUrl: e.target.value })
                      }
                      placeholder={ts.profileForm.avatarUrl}
                      className="w-full rounded-xl border border-[#D4AF37]/35 bg-white px-3 py-1.5 text-xs text-[#1A120B] placeholder-[#9E8B75] dark:bg-[#120D08] dark:text-[#FAF8F5]"
                    />
                    <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs font-medium text-[#5C4530] dark:text-[#CDB085]">
                      <input
                        type="checkbox"
                        checked={useAsBrandLogo}
                        onChange={(e) => setUseAsBrandLogo(e.target.checked)}
                        className="h-3.5 w-3.5 accent-[#D4AF37]"
                      />
                      <span>Also use as Cafe Brand Logo</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                      {ts.profileForm.displayName}
                    </label>
                    <input
                      type="text"
                      required
                      value={profileForm.displayName}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, displayName: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white px-3 py-2 text-sm text-[#1A120B] placeholder-[#9E8B75] outline-none focus:border-[#D4AF37] dark:bg-[#120D08] dark:text-[#FAF8F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                      {ts.profileForm.username}
                    </label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      value={profileForm.username}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, username: e.target.value })
                      }
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white px-3 py-2 text-sm text-[#1A120B] placeholder-[#9E8B75] outline-none focus:border-[#D4AF37] dark:bg-[#120D08] dark:text-[#FAF8F5]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                      {ts.profileForm.email}
                    </label>
                    <input
                      type="email"
                      required
                      value={profileForm.email}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, email: e.target.value })
                      }
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white px-3 py-2 text-sm text-[#1A120B] placeholder-[#9E8B75] outline-none focus:border-[#D4AF37] dark:bg-[#120D08] dark:text-[#FAF8F5]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={profileMutation.isPending}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] py-2.5 text-xs font-extrabold text-[#12100E] shadow-sm transition active:scale-[0.99] disabled:opacity-70"
                >
                  {profileMutation.isPending && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  {profileMutation.isPending
                    ? ts.profileForm.savingProfile
                    : ts.profileForm.saveProfile}
                </button>
              </form>

              {/* Section 1: Recovery Email Setup */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!recoveryEmailInput.trim()) return;
                  recoveryEmailMutation.mutate(recoveryEmailInput.trim());
                }}
                className="space-y-3.5 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      <Mail className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold">Recovery Email Channel</h3>
                      <p className="text-xs text-[#5C4530] dark:text-[#CDB085]">
                        Receive 6-digit OTP reset codes securely via email.
                      </p>
                    </div>
                  </div>
                  {(admin?.recoveryEmail || admin?.email) && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      ✓ Active: {admin.recoveryEmail || admin.email}
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                    Recovery Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={recoveryEmailInput}
                    onChange={(e) => setRecoveryEmailInput(e.target.value)}
                    placeholder="admin@garbacafe.com"
                    className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5] placeholder-[#9E8B75] outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={recoveryEmailMutation.isPending}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] py-2.5 text-xs font-extrabold text-[#12100E] shadow-sm transition active:scale-[0.99] disabled:opacity-70"
                >
                  {recoveryEmailMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Mail className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {recoveryEmailMutation.isPending
                      ? 'Saving & Sending...'
                      : '✉️ Save & Send Welcome Email'}
                  </span>
                </button>
              </form>

              {/* Section 2: Fingerprint / Passkey Biometrics Toggle */}
              <div className="space-y-3 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#8C6818] dark:text-[#FDE68A]">
                      <Fingerprint className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold">Fingerprint / Passkey Login</h3>
                      <p
                        className={`text-xs font-semibold ${
                          biometricActive
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {biometricActive
                          ? 'Biometric Login: Active (This Device)'
                          : 'Biometric Login: Disabled'}
                      </p>
                    </div>
                  </div>

                  {/* Custom 3D Tactile Toggle Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={biometricActive}
                    disabled={biometricBusy}
                    onClick={handleToggleBiometric}
                    className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center rounded-full border-2 p-0.5 transition-all active:scale-95 disabled:opacity-60 ${
                      biometricActive
                        ? 'border-emerald-400 bg-gradient-to-r from-emerald-500 to-emerald-600 shadow-[0_0_14px_rgba(16,185,129,0.45)]'
                        : 'border-[#D4AF37]/40 bg-[#FAF5EB] dark:bg-[#120D08]'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full shadow-md transition-transform duration-200 ${
                        biometricActive
                          ? 'translate-x-6 bg-white text-emerald-700'
                          : 'translate-x-0 bg-[#D4AF37] text-[#12100E]'
                      }`}
                    >
                      {biometricBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Fingerprint className="h-3.5 w-3.5" />
                      )}
                    </span>
                  </button>
                </div>

                {biometricStatusMsg && (
                  <p className="rounded-xl border border-[#D4AF37]/30 bg-[#FAF5EB] dark:bg-[#120D08] px-3 py-2 text-xs font-semibold text-[#8C6818] dark:text-[#FDE68A] animate-pulse">
                    {biometricStatusMsg}
                  </p>
                )}

                {biometricError && (
                  <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                    {biometricError}
                  </p>
                )}
              </div>

              {/* Change Admin Password */}
              <form
                onSubmit={handlePasswordSubmit}
                className="space-y-4 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#FDE68A]">
                    <KeyRound className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold">{ts.securityTitle}</h3>
                    <p className="text-xs text-[#5C4530] dark:text-[#CDB085]">{ts.securityDesc}</p>
                  </div>
                </div>

                {pwError && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-300">
                    {pwError}
                  </div>
                )}
                {pwSuccess && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{pwSuccess}</span>
                  </div>
                )}

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                      {ts.currentPassword}
                    </label>
                    <div className="relative mt-1">
                      <input
                        type={showCurrentPw ? 'text' : 'password'}
                        required
                        value={pwForm.currentPassword}
                        onChange={(e) =>
                          setPwForm({ ...pwForm, currentPassword: e.target.value })
                        }
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        className="w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] py-2 pl-3 pr-10 text-sm text-[#1A120B] dark:text-[#FAF8F5] outline-none focus:border-[#D4AF37]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw((prev) => !prev)}
                        aria-label={showCurrentPw ? ts.hidePassword : ts.showPassword}
                        className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#5C4530] dark:text-[#CDB085] transition hover:text-[#1A120B] dark:text-[#FAF8F5]"
                      >
                        {showCurrentPw ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                        {ts.newPassword}
                      </label>
                      <div className="relative mt-1">
                        <input
                          type={showNewPw ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={pwForm.newPassword}
                          onChange={(e) =>
                            setPwForm({ ...pwForm, newPassword: e.target.value })
                          }
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          className="w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] py-2 pl-3 pr-10 text-sm text-[#1A120B] dark:text-[#FAF8F5] outline-none focus:border-[#D4AF37]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPw((prev) => !prev)}
                          aria-label={showNewPw ? ts.hidePassword : ts.showPassword}
                          className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#5C4530] dark:text-[#CDB085] transition hover:text-[#1A120B] dark:text-[#FAF8F5]"
                        >
                          {showNewPw ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                        {ts.confirmPassword}
                      </label>
                      <div className="relative mt-1">
                        <input
                          type={showConfirmPw ? 'text' : 'password'}
                          required
                          minLength={6}
                          value={pwForm.confirmPassword}
                          onChange={(e) =>
                            setPwForm({ ...pwForm, confirmPassword: e.target.value })
                          }
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          className="w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] py-2 pl-3 pr-10 text-sm text-[#1A120B] dark:text-[#FAF8F5] outline-none focus:border-[#D4AF37]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPw((prev) => !prev)}
                          aria-label={showConfirmPw ? ts.hidePassword : ts.showPassword}
                          className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#5C4530] dark:text-[#CDB085] transition hover:text-[#1A120B] dark:text-[#FAF8F5]"
                        >
                          {showConfirmPw ? (
                            <EyeOff className="h-4 w-4" />
                          ) : (
                            <Eye className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={passwordMutation.isPending}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] py-2.5 text-xs font-extrabold text-[#12100E] shadow-sm transition active:scale-[0.99] disabled:opacity-70"
                >
                  {passwordMutation.isPending && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  {passwordMutation.isPending ? ts.updatingPassword : ts.updatePassword}
                </button>
              </form>
            </div>
          )}

          {/* ==================== QR STAND GENERATOR ==================== */}
          {activeSection === 'qr' && (
            <AdminQRGenerator logoUrl={form.logoUrl || logoUrl} />
          )}

          {/* ==================== BRAND, LOGO & HERO BANNER ==================== */}
          {activeSection === 'brand' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMutation.mutate({
                  ...form,
                  usdExchangeRate: Number(form.usdExchangeRate),
                });
              }}
              className="space-y-5"
            >
              {renderSaveBar()}

              <div className="rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]">
                <label className="block text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                  {ts.brand?.cafeName || 'Cafe Name'}
                </label>
                <input
                  type="text"
                  required
                  value={form.cafeName}
                  onChange={(e) => setForm({ ...form, cafeName: e.target.value })}
                  className="mt-1.5 w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2.5 text-sm text-[#1A120B] dark:text-[#FAF8F5] outline-none focus:border-[#D4AF37]"
                />
              </div>

              {/* Hero Banner & Holiday Manager */}
              <div className="space-y-4 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-sm font-bold">
                    <Sparkles className="h-4 w-4 text-[#D4AF37]" />
                    {ts.brand?.heroManager || 'Hero Banner & Holiday Manager'}
                  </h3>
                  <span className="rounded-full border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3 py-1 text-[11px] font-bold text-[#8C6818] dark:text-[#F3DC8A]">
                    {previewHero.isCustomImage
                      ? 'Custom Holiday Banner'
                      : form.heroBanner.mode === 'preset'
                      ? `Fixed • ${previewTheme.name}`
                      : `Week ${previewHero.weekIndex + 1} of 4 • ${previewTheme.name}`}
                  </span>
                </div>

                <div className="mx-auto max-w-md">
                  <div
                    className={`relative overflow-hidden rounded-3xl border bg-[#16100B] p-5 text-[#1A120B] dark:text-[#FAF8F5] ${previewTheme.border} ${previewTheme.cardShadow}`}
                  >
                    {previewHero.isCustomImage ? (
                      <>
                        <img
                          src={previewHero.customImageUrl}
                          alt="Hero preview"
                          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                        />
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/50 to-black/25" />
                      </>
                    ) : (
                      <div
                        className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${previewTheme.gradient}`}
                      />
                    )}
                    <div className="relative z-10">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${previewTheme.badgeClass}`}
                      >
                        <Sparkles className={`h-3 w-3 ${previewTheme.accentColor}`} />
                        {form.heroBanner.customBadgeText || 'Signature Ethiopian Coffee'}
                      </span>
                      <h4 className="mt-1.5 font-serif text-2xl font-black text-[#1A120B] dark:text-[#FAF8F5]">
                        {previewTitle}
                      </h4>
                      <p className={`text-[11px] font-semibold ${previewTheme.subTextColor}`}>
                        {previewSub
                          ? `${previewSub} • Ade Building, Bule Hora`
                          : 'Ade Building, Bule Hora'}
                      </p>
                      <p className="mt-1 text-xs text-[#1A120B] dark:text-[#FAF8F5]/80">
                        {form.heroTagline.en || 'Specialty Ethiopian Coffee & Fresh Kitchen'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {[
                    {
                      id: 'auto_weekly',
                      label: ts.brand?.autoWeekly || 'Auto-Weekly',
                      desc: ts.brand?.autoWeeklyDesc || '4 themes rotate Mondays',
                    },
                    {
                      id: 'preset',
                      label: ts.brand?.fixedPreset || 'Fixed Preset',
                      desc: ts.brand?.fixedPresetDesc || 'Lock one luxury palette',
                    },
                    {
                      id: 'custom_image',
                      label: ts.brand?.holidayBanner || 'Holiday Banner',
                      desc: ts.brand?.holidayBannerDesc || 'Upload custom art',
                    },
                  ].map((opt) => {
                    const active = form.heroBanner.mode === opt.id;
                    return (
                      <label
                        key={opt.id}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                          active
                            ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#1A120B] dark:text-[#FAF8F5]'
                            : 'border-[#D4AF37]/20 bg-white dark:bg-[#120D08] text-[#5C4530] dark:text-[#CDB085]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="heroBannerMode"
                          value={opt.id}
                          checked={active}
                          onChange={() =>
                            setForm({
                              ...form,
                              heroBanner: { ...form.heroBanner, mode: opt.id },
                            })
                          }
                          className="mt-0.5 accent-[#D4AF37]"
                        />
                        <div>
                          <div className="text-xs font-bold">{opt.label}</div>
                          <div className="text-[11px] opacity-75">{opt.desc}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>

                {form.heroBanner.mode === 'preset' && (
                  <select
                    value={form.heroBanner.presetTheme}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        heroBanner: { ...form.heroBanner, presetTheme: e.target.value },
                      })
                    }
                    className="w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5]"
                  >
                    {HERO_THEMES.map((th) => (
                      <option key={th.id} value={th.id}>
                        {th.name}
                      </option>
                    ))}
                  </select>
                )}

                {form.heroBanner.mode === 'custom_image' && (
                  <div className="space-y-3 rounded-xl border border-[#D4AF37]/30 bg-white dark:bg-[#120D08] p-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E6C665] to-[#D4AF37] px-3.5 py-2 text-xs font-extrabold text-[#12100E] shadow-sm">
                        {uploadingHero ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {uploadingHero
                            ? '...'
                            : ts.brand?.uploadHolidayBanner || 'Upload Holiday Banner'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleHeroUpload}
                          disabled={uploadingHero}
                          className="hidden"
                        />
                      </label>
                    </div>
                    <input
                      type="url"
                      value={form.heroBanner.customImageUrl}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          heroBanner: {
                            ...form.heroBanner,
                            customImageUrl: e.target.value,
                            customImagePublicId: '',
                          },
                        })
                      }
                      placeholder="https://... (Holiday banner URL)"
                      className="w-full rounded-xl border border-[#D4AF37]/35 bg-[#16100B] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5] placeholder-[#9E8B75]"
                    />
                    {heroError && (
                      <p className="text-xs font-medium text-rose-400">{heroError}</p>
                    )}
                  </div>
                )}

                <input
                  type="text"
                  maxLength={80}
                  value={form.heroBanner.customBadgeText}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      heroBanner: { ...form.heroBanner, customBadgeText: e.target.value },
                    })
                  }
                  placeholder="Optional Hero Badge Text"
                  className="w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5] placeholder-[#9E8B75]"
                />
              </div>

              {/* Admin Login Background Photo Uploader */}
              <div className="space-y-3 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold">
                      {ts.brand?.adminLoginBannerTitle || '🏢 Admin Login Background Photo'}
                    </h3>
                    <p className="text-xs text-[#5C4530] dark:text-[#CDB085]">
                      {ts.brand?.adminLoginBannerDesc ||
                        'Displayed behind the circular logo on the Admin Login wave banner.'}
                    </p>
                  </div>
                  {form.adminLoginBannerUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          adminLoginBannerUrl: '',
                          adminLoginBannerPublicId: '',
                        })
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#D4AF37]/35 px-2.5 py-1 text-[11px] font-bold text-[#8C6818] hover:bg-[#FAF5EB] dark:text-[#F3DC8A] dark:hover:bg-[#241B12]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Reset to Default
                    </button>
                  )}
                </div>

                {form.adminLoginBannerUrl && (
                  <div className="relative h-28 w-full overflow-hidden rounded-2xl border border-[#D4AF37]/35">
                    <img
                      src={form.adminLoginBannerUrl}
                      alt="Admin Login Background Preview"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-[#1A1008]/60 via-[#24160B]/40 to-[#120A05]/80" />
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E6C665] to-[#D4AF37] px-3.5 py-2 text-xs font-extrabold text-[#12100E] shadow-sm active:scale-95">
                    {uploadingLoginBanner ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {uploadingLoginBanner
                        ? '...'
                        : ts.brand?.uploadCafePhoto || 'Upload Cafe Photo'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleLoginBannerUpload}
                      disabled={uploadingLoginBanner}
                      className="hidden"
                    />
                  </label>
                </div>

                <input
                  type="url"
                  value={form.adminLoginBannerUrl}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      adminLoginBannerUrl: e.target.value,
                      adminLoginBannerPublicId: '',
                    })
                  }
                  placeholder="https://... (Cafe building photo URL)"
                  className="w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5] placeholder-[#9E8B75]"
                />
                {loginBannerError && (
                  <p className="text-xs font-medium text-rose-500">{loginBannerError}</p>
                )}
              </div>

              <div className="space-y-4 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]">
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                    {ts.brand?.heroTaglineLabel || 'Hero Tagline (EN / OM / AM)'}
                  </h3>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {['en', 'om', 'am'].map((lc) => (
                      <input
                        key={lc}
                        type="text"
                        placeholder={`Tagline (${lc.toUpperCase()})`}
                        value={form.heroTagline[lc]}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            heroTagline: { ...form.heroTagline, [lc]: e.target.value },
                          })
                        }
                        className="rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5] placeholder-[#9E8B75]"
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                    {ts.brand?.aboutStoryLabel || 'About Us Story (EN / OM / AM)'}
                  </h3>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    {['en', 'om', 'am'].map((lc) => (
                      <textarea
                        key={lc}
                        rows={3}
                        placeholder={`About (${lc.toUpperCase()})`}
                        value={form.aboutText[lc]}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            aboutText: { ...form.aboutText, [lc]: e.target.value },
                          })
                        }
                        className="resize-none rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5] placeholder-[#9E8B75]"
                      />
                    ))}
                  </div>
                </div>
              </div>

              {renderSaveBar()}
            </form>
          )}

          {/* ==================== TEAM & ACTIVE DEVICES ==================== */}
          {activeSection === 'team' && (
            <div className="space-y-4">
              {/* Section 1: Active Logged-In Devices */}
              <div className="space-y-3 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#8C6818] dark:text-[#F3DC8A]">
                      <ShieldCheck className="h-4 w-4 text-[#D4AF37]" />
                      <span>{ts.team.devicesTitle}</span>
                    </h3>
                    <p className="mt-0.5 text-xs text-[#5C4530] dark:text-[#CDB085]">
                      {ts.team.devicesSub}
                    </p>
                  </div>
                </div>

                {(() => {
                  const sessions = sessionsData?.sessions || [];
                  const otherSessions = sessions.filter((s) => !s.isCurrent);
                  return (
                    <>
                      <button
                        type="button"
                        disabled={otherSessions.length === 0 || revokeOthersMutation.isPending}
                        onClick={() => setTeamConfirm({ type: 'revokeOthers' })}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-500/45 bg-gradient-to-r from-rose-950/60 to-amber-950/40 px-4 py-3 text-xs font-extrabold text-rose-200 shadow-sm transition hover:border-rose-400/70 active:scale-[0.99] disabled:opacity-45"
                      >
                        <ShieldCheck className="h-4 w-4 text-amber-300" />
                        <span>{ts.team.logoutAllOthers}</span>
                      </button>

                      {sessionsLoading ? (
                        <div className="py-6 text-center text-xs text-[#5C4530] dark:text-[#CDB085]">
                          Loading active devices...
                        </div>
                      ) : (
                        <div className="space-y-2.5">
                          {sessions.map((sess) => {
                            const isMobile = sess.deviceType === 'mobile';
                            const DeviceIcon = isMobile ? Smartphone : Laptop;
                            return (
                              <div
                                key={sess.sessionId}
                                className="flex items-center justify-between gap-3 rounded-2xl border border-[#D4AF37]/25 bg-white dark:bg-[#120D08] p-3.5"
                              >
                                <div className="flex min-w-0 items-center gap-3">
                                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/30 bg-[#1C140E] text-[#8C6818] dark:text-[#F3DC8A]">
                                    <DeviceIcon className="h-4 w-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <p className="truncate text-xs font-bold text-[#1A120B] dark:text-[#FAF8F5]">
                                        {sess.deviceLabel}
                                      </p>
                                      {sess.isCurrent && (
                                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                          {ts.team.thisDevice}
                                        </span>
                                      )}
                                    </div>
                                    <p className="mt-0.5 truncate text-[11px] text-[#5C4530] dark:text-[#CDB085]">
                                      @{sess.admin?.username || 'admin'}
                                      {sess.ipAddress ? ` • ${sess.ipAddress}` : ''}
                                    </p>
                                    <p className="mt-0.5 text-[10px] text-[#9E8B75]">
                                      {ts.team.lastActive}:{' '}
                                      {sess.lastActiveAt
                                        ? new Date(sess.lastActiveAt).toLocaleString()
                                        : '—'}
                                    </p>
                                  </div>
                                </div>

                                {!sess.isCurrent && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setTeamConfirm({
                                        type: 'revokeSession',
                                        id: sess.sessionId,
                                        label: sess.deviceLabel,
                                      })
                                    }
                                    className="shrink-0 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3 py-1.5 text-[11px] font-bold text-rose-300 transition hover:bg-rose-950/70 active:scale-95"
                                  >
                                    {ts.team.logOutDevice}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                          {otherSessions.length === 0 && (
                            <p className="text-center text-[11px] text-[#9E8B75]">
                              {ts.team.noOtherDevices}
                            </p>
                          )}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>

              {/* Section 2: Manage Admins (Owner only) */}
              {admin?.role === 'owner' && (
                <div className="space-y-3 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#8C6818] dark:text-[#F3DC8A]">
                        <Users className="h-4 w-4 text-[#D4AF37]" />
                        <span>{ts.team.manageAdminsTitle}</span>
                      </h3>
                      <p className="mt-0.5 text-xs text-[#5C4530] dark:text-[#CDB085]">
                        {ts.team.manageAdminsSub}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setNewAdminError('');
                        setAddAdminOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] px-3.5 py-2 text-xs font-extrabold text-[#12100E] shadow-sm transition active:scale-95"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>{ts.team.addNewAdmin.replace(/^\+\s*/, '')}</span>
                    </button>
                  </div>

                  {teamLoading ? (
                    <div className="py-6 text-center text-xs text-[#5C4530] dark:text-[#CDB085]">
                      Loading team...
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {(teamData?.team || []).map((member) => {
                        const isSelf = String(member._id) === String(admin?._id);
                        const isOwnerRole = member.role === 'owner';
                        return (
                          <div
                            key={member._id}
                            className="flex items-center justify-between gap-3 rounded-2xl border border-[#D4AF37]/25 bg-white dark:bg-[#120D08] p-3.5"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="truncate text-xs font-bold text-[#1A120B] dark:text-[#FAF8F5]">
                                  {member.displayName || member.username}
                                </p>
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                                    isOwnerRole
                                      ? 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#8C6818] dark:text-[#F3DC8A]'
                                      : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                  }`}
                                >
                                  {member.role}
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-[#5C4530] dark:text-[#CDB085]">
                                @{member.username} • {member.email}
                              </p>
                              <p className="mt-0.5 text-[10px] text-[#9E8B75]">
                                {member.activeSessionCount || 0} {ts.team.sessionsBadge}
                              </p>
                            </div>

                            <button
                              type="button"
                              disabled={isSelf}
                              aria-label={`Remove ${member.username}`}
                              onClick={() =>
                                setTeamConfirm({
                                  type: 'deleteAdmin',
                                  id: member._id,
                                  label: member.displayName || member.username,
                                })
                              }
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-rose-500/35 bg-rose-500/15 text-rose-300 transition hover:bg-rose-500/25 active:scale-95 disabled:opacity-30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Section 3: Locked Login Attempts (Owner only) */}
              {admin?.role === 'owner' && (
                <div className="space-y-3 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="flex items-center gap-2 font-serif text-base font-bold text-[#8C6818] dark:text-[#F3DC8A]">
                        <Lock className="h-4 w-4 text-[#D4AF37]" />
                        <span>{ts.team.lockedAttempts}</span>
                      </h3>
                    </div>
                    {(locksData?.locks || []).length > 0 && (
                      <button
                        type="button"
                        disabled={unlockMutation.isPending}
                        onClick={() => unlockMutation.mutate({ all: true })}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-3 py-1.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-950/80 active:scale-95 disabled:opacity-60"
                      >
                        <Unlock className="h-3.5 w-3.5" />
                        <span>{ts.team.unlockAll}</span>
                      </button>
                    )}
                  </div>

                  {locksLoading ? (
                    <div className="py-4 text-center text-xs text-[#5C4530] dark:text-[#CDB085]">
                      Loading...
                    </div>
                  ) : (locksData?.locks || []).length === 0 ? (
                    <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{ts.team.noLockedAccounts}</span>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {(locksData?.locks || []).map((entry) => {
                        const mins = Math.floor((entry.remainingSeconds || 0) / 60);
                        const secs = (entry.remainingSeconds || 0) % 60;
                        const timeLabel = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
                        return (
                          <div
                            key={entry.key}
                            className="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/30 bg-white dark:bg-[#120D08] p-3.5"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-[#1A120B] dark:text-[#FAF8F5]">
                                {entry.identifier}
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-[#5C4530] dark:text-[#CDB085]">
                                {entry.ip} • {entry.attempts} attempts • {timeLabel}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={unlockMutation.isPending}
                              onClick={() => unlockMutation.mutate({ key: entry.key })}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-500/45 bg-emerald-950/50 px-3 py-1.5 text-[11px] font-bold text-emerald-300 transition hover:bg-emerald-950/80 active:scale-95 disabled:opacity-60"
                            >
                              <Unlock className="h-3.5 w-3.5" />
                              <span>{ts.team.unlockNow}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Add New Admin Modal */}
              {addAdminOpen &&
                createPortal(
                  <div
                    className="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-4"
                    role="dialog"
                    aria-modal="true"
                  >
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        setNewAdminError('');
                        createTeamMutation.mutate(newAdminForm);
                      }}
                      className="w-full max-w-md space-y-4 rounded-t-3xl border border-[#D4AF37]/35 bg-[#18120D] p-5 text-[#1A120B] dark:text-[#FAF8F5] shadow-2xl sm:rounded-3xl"
                    >
                      <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-3">
                        <h3 className="font-serif text-base font-bold text-[#8C6818] dark:text-[#F3DC8A]">
                          {ts.team.addAdminModalTitle}
                        </h3>
                        <button
                          type="button"
                          onClick={() => setAddAdminOpen(false)}
                          className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#D4AF37]/25 bg-white dark:bg-[#120D08] text-[#5C4530] dark:text-[#CDB085]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      {newAdminError && (
                        <div className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-300">
                          {newAdminError}
                        </div>
                      )}

                      <div className="space-y-3">
                        <div>
                          <label className="block text-[11px] font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                            {ts.team.displayName}
                          </label>
                          <input
                            type="text"
                            required
                            value={newAdminForm.displayName}
                            onChange={(e) =>
                              setNewAdminForm({ ...newAdminForm, displayName: e.target.value })
                            }
                            className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5] outline-none focus:border-[#D4AF37]"
                          />
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className="block text-[11px] font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                              {ts.team.username}
                            </label>
                            <input
                              type="text"
                              required
                              minLength={3}
                              value={newAdminForm.username}
                              onChange={(e) =>
                                setNewAdminForm({ ...newAdminForm, username: e.target.value })
                              }
                              autoCapitalize="none"
                              autoCorrect="off"
                              spellCheck={false}
                              className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5] outline-none focus:border-[#D4AF37]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                              {ts.team.role}
                            </label>
                            <select
                              value={newAdminForm.role}
                              onChange={(e) =>
                                setNewAdminForm({ ...newAdminForm, role: e.target.value })
                              }
                              className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5] outline-none focus:border-[#D4AF37]"
                            >
                              <option value="staff">{ts.team.roleStaff}</option>
                              <option value="owner">{ts.team.roleOwner}</option>
                            </select>
                          </div>
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                            {ts.team.email}
                          </label>
                          <input
                            type="email"
                            required
                            value={newAdminForm.email}
                            onChange={(e) =>
                              setNewAdminForm({ ...newAdminForm, email: e.target.value })
                            }
                            autoCapitalize="none"
                            autoCorrect="off"
                            spellCheck={false}
                            className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5] outline-none focus:border-[#D4AF37]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                            {ts.team.password}
                          </label>
                          <div className="relative mt-1">
                            <input
                              type={showNewAdminPw ? 'text' : 'password'}
                              required
                              minLength={6}
                              value={newAdminForm.password}
                              onChange={(e) =>
                                setNewAdminForm({ ...newAdminForm, password: e.target.value })
                              }
                              autoCapitalize="none"
                              autoCorrect="off"
                              spellCheck={false}
                              className="w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] py-2 pl-3 pr-10 text-sm text-[#1A120B] dark:text-[#FAF8F5] outline-none focus:border-[#D4AF37]"
                            />
                            <button
                              type="button"
                              onClick={() => setShowNewAdminPw((prev) => !prev)}
                              aria-label={showNewAdminPw ? ts.hidePassword : ts.showPassword}
                              className="absolute right-2.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-[#5C4530] dark:text-[#CDB085] transition hover:text-[#1A120B] dark:text-[#FAF8F5]"
                            >
                              {showNewAdminPw ? (
                                <EyeOff className="h-4 w-4" />
                              ) : (
                                <Eye className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2.5 pt-2">
                        <button
                          type="button"
                          onClick={() => setAddAdminOpen(false)}
                          className="rounded-xl border border-[#D4AF37]/30 bg-white dark:bg-[#120D08] px-4 py-2 text-xs font-bold text-[#8C6818] dark:text-[#F3DC8A]"
                        >
                          {ts.cancel}
                        </button>
                        <button
                          type="submit"
                          disabled={createTeamMutation.isPending}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] px-4 py-2 text-xs font-extrabold text-[#12100E] shadow-sm disabled:opacity-70"
                        >
                          {createTeamMutation.isPending && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          <span>
                            {createTeamMutation.isPending
                              ? ts.team.creatingAdmin
                              : ts.team.createAdminBtn}
                          </span>
                        </button>
                      </div>
                    </form>
                  </div>,
                  document.body
                )}

              {/* Team & Session Confirmation Modal */}
              {teamConfirm &&
                createPortal(
                  <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
                    role="dialog"
                    aria-modal="true"
                  >
                    <div className="w-full max-w-sm space-y-4 rounded-3xl border border-rose-500/35 bg-[#18120D] p-5 text-[#1A120B] dark:text-[#FAF8F5] shadow-2xl">
                      <div>
                        <h3 className="font-serif text-base font-bold text-[#1A120B] dark:text-[#FAF8F5]">
                          {teamConfirm.type === 'revokeOthers'
                            ? ts.team.logoutAllConfirmTitle
                            : teamConfirm.type === 'revokeSession'
                            ? ts.team.revokeDeviceTitle
                            : ts.team.deleteAdminTitle}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#5C4530] dark:text-[#CDB085]">
                          {teamConfirm.type === 'revokeOthers'
                            ? ts.team.logoutAllConfirmMsg
                            : teamConfirm.type === 'revokeSession'
                            ? `${ts.team.revokeDeviceMsg} (${teamConfirm.label})`
                            : `${ts.team.deleteAdminMsg} (${teamConfirm.label})`}
                        </p>
                      </div>

                      <div className="flex items-center justify-end gap-2.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setTeamConfirm(null)}
                          className="rounded-xl border border-[#D4AF37]/30 bg-white dark:bg-[#120D08] px-4 py-2 text-xs font-bold text-[#8C6818] dark:text-[#F3DC8A]"
                        >
                          {ts.cancel}
                        </button>
                        <button
                          type="button"
                          disabled={
                            revokeOthersMutation.isPending ||
                            revokeSessionMutation.isPending ||
                            deleteTeamMutation.isPending
                          }
                          onClick={() => {
                            if (teamConfirm.type === 'revokeOthers') {
                              revokeOthersMutation.mutate();
                            } else if (teamConfirm.type === 'revokeSession') {
                              revokeSessionMutation.mutate(teamConfirm.id);
                            } else if (teamConfirm.type === 'deleteAdmin') {
                              deleteTeamMutation.mutate(teamConfirm.id);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/60 bg-gradient-to-r from-rose-600 to-rose-700 px-4 py-2 text-xs font-extrabold text-white shadow-sm disabled:opacity-60"
                        >
                          <span>
                            {teamConfirm.type === 'revokeOthers'
                              ? ts.team.yesLogoutAll
                              : teamConfirm.type === 'revokeSession'
                              ? ts.team.logOutDevice
                              : ts.team.yesDeleteAdmin}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>,
                  document.body
                )}
            </div>
          )}

          {/* ==================== NOTIFICATIONS & SOUND ==================== */}
          {activeSection === 'alerts' && (
            <div className="space-y-4 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#8C6818] dark:text-[#FDE68A]">
                    <Bell className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold">{ts.alertsTitle}</h3>
                    <p className="text-xs text-[#5C4530] dark:text-[#CDB085]">{ts.alertsDesc}</p>
                  </div>
                </div>

                {onToggleMute && (
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                      muted
                        ? 'border-rose-500/50 bg-rose-950/70 text-rose-300'
                        : 'border-emerald-500/50 bg-emerald-950/70 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.25)]'
                    }`}
                  >
                    {muted ? (
                      <VolumeX className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                    <span>{muted ? ts.muted : ts.enabled}</span>
                  </button>
                )}
              </div>

              {/* System Notification Sound & Vibration Card */}
              <div className="space-y-3 rounded-2xl border border-[#D4AF37]/30 bg-[#FAF8F5] dark:bg-[#120D08] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#1A120B] dark:text-[#FAF8F5]">
                      System Notification Sound &amp; Vibration
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#5C4530] dark:text-[#CDB085]">
                      {hasNativeSoundPicker || hasNativeSoundSettings
                        ? 'Choose your phone’s loud native SMS/Notification tone (e.g. Human Whistle) & vibration.'
                        : 'Use your phone’s built-in loud notification tone alongside the in-app luxury chime.'}
                    </p>
                  </div>
                </div>

                {hasNativeSoundPicker ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between rounded-xl border border-[#D4AF37]/30 bg-white dark:bg-[#1A140E] px-3.5 py-2.5">
                      <span className="text-[11px] font-semibold text-[#5C4530] dark:text-[#CDB085]">
                        Active Phone Sound
                      </span>
                      <span className="text-xs font-extrabold text-[#7A5A10] dark:text-[#FDE68A]">
                        {selectedPhoneSoundTitle}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={handlePickPhoneSound}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] px-4 py-2.5 text-xs font-extrabold text-[#12100E] shadow-sm transition active:scale-[0.98]"
                    >
                      <span>🔔 Choose Phone Notification Sound</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handlePreviewPhoneSound}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/45 bg-white dark:bg-[#1A140E] px-3 py-2 text-xs font-bold text-[#7A5A10] dark:text-[#FDE68A] transition hover:bg-[#D4AF37]/15 active:scale-95"
                      >
                        <span>▶ Preview Sound</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleOpenPhoneSoundSettings}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#1A140E] px-3 py-2 text-xs font-bold text-[#5C4530] dark:text-[#CDB085] transition hover:bg-[#D4AF37]/10 active:scale-95"
                      >
                        <span>⚙️ System Channel Settings</span>
                      </button>
                    </div>
                  </div>
                ) : hasNativeSoundSettings ? (
                  <button
                    type="button"
                    onClick={handleOpenPhoneSoundSettings}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] px-4 py-2.5 text-xs font-extrabold text-[#12100E] shadow-sm transition active:scale-[0.98]"
                  >
                    <span>🔔 Open Phone Notification Sound &amp; Vibrate</span>
                  </button>
                ) : (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={handleSendTestAlertForSound}
                      disabled={testAlertBusy}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] px-4 py-2.5 text-xs font-extrabold text-[#12100E] shadow-sm transition active:scale-[0.98] disabled:opacity-60"
                    >
                      {testAlertBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>🔔 Send Test Alert to Pick Phone Sound</span>
                    </button>

                    {testAlertTipOpen && (
                      <div className="rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 px-3.5 py-2.5 text-[11px] leading-relaxed text-[#5C4530] dark:text-[#F3DC8A]">
                        <p className="font-bold text-[#7A5A10] dark:text-[#FDE68A]">
                          2-Step Phone Sound Setup:
                        </p>
                        <p className="mt-0.5">
                          To choose your phone&apos;s loud SMS/Notification tone (like Human Whistle):{' '}
                          <span className="font-semibold">
                            1. Long-press the Garba Admin notification → 2. Tap Settings/Gear → Sound &amp; Vibrate!
                          </span>
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* In-App Chime & Vibration Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#D4AF37]/25 bg-white dark:bg-[#120D08] px-3.5 py-3">
                <div className="flex items-center gap-2.5">
                  <div>
                    <p className="text-xs font-bold text-[#1A120B] dark:text-[#FAF8F5]">
                      Vibrate on New Order
                    </p>
                    <p className="text-[11px] text-[#5C4530] dark:text-[#CDB085]">
                      Strong vibration pattern alongside the loud chime
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={vibrateEnabled}
                    onClick={handleToggleVibrate}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                      vibrateEnabled
                        ? 'border-[#D4AF37] bg-[#D4AF37]'
                        : 'border-[#D4AF37]/30 bg-[#E5DDD0] dark:bg-[#2A2018]'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                        vibrateEnabled ? 'translate-x-5' : 'translate-x-1'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={handleTestSoundClick}
                    className="rounded-xl border border-[#D4AF37]/50 bg-[#FAF8F5] dark:bg-[#1C140E] px-4 py-2 text-xs font-bold text-[#7A5A10] dark:text-[#FDE68A] transition hover:bg-[#D4AF37]/15 active:scale-95"
                  >
                    ▶ Test Sound
                  </button>
                </div>
              </div>

              {/* Closed-App Push Notifications (Android APK & Browser PWA) */}
              <div className="mt-2 space-y-2.5 rounded-2xl border border-[#D4AF37]/25 bg-white dark:bg-[#120D08] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold text-[#1A120B] dark:text-[#FAF8F5]">
                      Closed-App Push & App Icon Badge
                    </p>
                    <p className="text-[11px] text-[#5C4530] dark:text-[#CDB085]">
                      {isAndroidApk
                        ? 'Native Android APK FCM Bridge Active'
                        : 'Receive high-priority order alerts even when browser is closed'}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                      isAndroidApk || pushEnabled
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                        : 'border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#8C6818] dark:text-[#F3DC8A]'
                    }`}
                  >
                    {isAndroidApk
                      ? 'Android APK Ready'
                      : pushEnabled
                        ? 'Web Push Active'
                        : 'Not Subscribed'}
                  </span>
                </div>

                {!isAndroidApk && (
                  <button
                    type="button"
                    onClick={handleEnableWebPush}
                    disabled={pushBusy}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-4 py-2.5 text-xs font-bold text-[#8C6818] transition hover:bg-[#D4AF37]/25 active:scale-[0.99] disabled:opacity-60 dark:text-[#F3DC8A]"
                  >
                    {pushBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>
                      {pushEnabled ? 'Refresh Browser Push Subscription' : 'Enable Browser Push Alerts'}
                    </span>
                  </button>
                )}

                {pushNotice && (
                  <p className="text-[11px] font-medium text-[#8C6818] dark:text-[#F3DC8A]">
                    {pushNotice}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* ==================== CAFE INFO, WI-FI & MAP ==================== */}
          {activeSection === 'info' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMutation.mutate({
                  ...form,
                  usdExchangeRate: Number(form.usdExchangeRate),
                });
              }}
              className="space-y-5"
            >
              {renderSaveBar()}

              <div className="space-y-3 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]">
                <div className="flex items-center gap-2">
                  <Wifi className="h-4 w-4 text-[#D4AF37]" />
                  <h3 className="text-sm font-bold">
                    {ts.info?.wifiAndCurrency || 'Guest Wi-Fi & Currency'}
                  </h3>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                      {ts.info?.wifiSsid || 'Wi-Fi SSID'}
                    </label>
                    <input
                      type="text"
                      value={form.wifiName}
                      onChange={(e) => setForm({ ...form, wifiName: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                      {ts.info?.wifiPassword || 'Wi-Fi Password'}
                    </label>
                    <input
                      type="text"
                      value={form.wifiPassword}
                      onChange={(e) => setForm({ ...form, wifiPassword: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 font-mono text-sm text-[#1A120B] dark:text-[#FAF8F5]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                      {ts.info?.usdRate || 'USD Rate (1 USD = ETB)'}
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="0.1"
                      required
                      value={form.usdExchangeRate}
                      onChange={(e) =>
                        setForm({ ...form, usdExchangeRate: e.target.value })
                      }
                      className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5]"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]">
                <h3 className="text-sm font-bold">
                  {ts.info?.socialsPhoneHours || 'Social Media, Phone & Hours'}
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {[
                    { key: 'tiktok', label: 'TikTok', Icon: Music2, color: 'text-[#D4AF37]' },
                    { key: 'telegram', label: 'Telegram', Icon: Send, color: 'text-sky-400' },
                    { key: 'whatsapp', label: 'WhatsApp', Icon: MessageCircle, color: 'text-emerald-400' },
                    { key: 'instagram', label: 'Instagram', Icon: Instagram, color: 'text-pink-400' },
                    { key: 'facebook', label: 'Facebook', Icon: Facebook, color: 'text-blue-400' },
                  ].map(({ key, label, Icon, color }) => (
                    <div key={key}>
                      <label className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                        <Icon className={`h-3.5 w-3.5 ${color}`} />
                        {label}
                      </label>
                      <input
                        type="text"
                        value={form.socialLinks[key]}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            socialLinks: { ...form.socialLinks, [key]: e.target.value },
                          })
                        }
                        className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5]"
                      />
                    </div>
                  ))}
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                      <Phone className="h-3.5 w-3.5 text-[#D4AF37]" />
                      {ts.info?.phoneNumber || 'Phone Number'}
                    </label>
                    <input
                      type="text"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5]"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                      <Clock className="h-3.5 w-3.5 text-[#D4AF37]" />
                      {ts.info?.workingHours || 'Working Hours'}
                    </label>
                    <input
                      type="text"
                      value={form.workingHours}
                      onChange={(e) => setForm({ ...form, workingHours: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5] sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                    {ts.info?.mapEmbedUrl || 'Google Map Embed URL'}
                  </label>
                  <input
                    type="url"
                    value={form.googleMapEmbedUrl}
                    onChange={(e) =>
                      setForm({ ...form, googleMapEmbedUrl: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#5C4530] dark:text-[#C5A880]">
                    {ts.info?.mapDirectionsUrl || 'Google Map Directions URL'}
                  </label>
                  <input
                    type="url"
                    value={form.googleMapDirectionsUrl}
                    onChange={(e) =>
                      setForm({ ...form, googleMapDirectionsUrl: e.target.value })
                    }
                    className="mt-1 w-full rounded-xl border border-[#D4AF37]/35 bg-white dark:bg-[#120D08] px-3 py-2 text-sm text-[#1A120B] dark:text-[#FAF8F5]"
                  />
                </div>
              </div>

              {renderSaveBar()}
            </form>
          )}

          {/* ==================== APPEARANCE & LANGUAGE ==================== */}
          {activeSection === 'appearance' && (
            <div className="space-y-4 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-bold">
                  {theme === 'dark' ? (
                    <Moon className="h-4 w-4 text-[#D4AF37]" />
                  ) : (
                    <Sun className="h-4 w-4 text-[#D4AF37]" />
                  )}
                  <span>{ts.themeLabel || 'Theme'}</span>
                </div>
                <div className="flex rounded-full border border-[#D4AF37]/25 bg-white dark:bg-[#120D08] p-1">
                  {['light', 'dark'].map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setTheme(mode)}
                      className={`rounded-full px-4 py-1.5 text-xs font-bold capitalize transition ${
                        theme === mode
                          ? 'bg-gradient-to-r from-[#E6C665] to-[#D4AF37] text-[#12100E]'
                          : 'text-[#5C4530] dark:text-[#CDB085]'
                      }`}
                    >
                      {mode === 'light'
                        ? getTranslation(lang).profile.light
                        : getTranslation(lang).profile.dark}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-[#D4AF37]/15 pt-4">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <Globe className="h-4 w-4 text-[#D4AF37]" />
                  <span>{ts.languageLabel || 'Language'}</span>
                </div>
                <div className="flex rounded-full border border-[#D4AF37]/25 bg-white dark:bg-[#120D08] p-1">
                  {[
                    { code: 'en', label: 'EN' },
                    { code: 'om', label: 'OM' },
                    { code: 'am', label: 'አማ' },
                  ].map((opt) => (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setLang(opt.code)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                        lang === opt.code
                          ? 'bg-gradient-to-r from-[#E6C665] to-[#D4AF37] text-[#12100E]'
                          : 'text-[#5C4530] dark:text-[#CDB085]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================== INSTALL APP (PWA) ==================== */}
          {activeSection === 'pwa' && (
            <div className="space-y-4 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-teal-500/35 bg-teal-500/20 text-teal-300">
                  <Smartphone className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold">{ts.pwa.title}</h3>
                  <p className="text-xs text-[#5C4530] dark:text-[#CDB085]">{ts.pwa.desc}</p>
                </div>
              </div>

              {isAppInstalled ? (
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-3 text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{ts.pwa.adminInstalled || '✅ Garba Admin App is Installed!'}</span>
                </div>
              ) : installPromptEvent ? (
                <button
                  type="button"
                  onClick={handleInstallPwa}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#E6C665] via-[#D4AF37] to-[#B38F28] py-3 text-xs font-extrabold text-[#12100E] shadow-[0_0_20px_rgba(212,175,55,0.35)] transition hover:brightness-105 active:scale-[0.99]"
                >
                  <Download className="h-4 w-4" />
                  <span>{ts.pwa.installAdminBtn || '⬇ Install Garba Admin App'}</span>
                </button>
              ) : (
                <div className="rounded-2xl border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-xs leading-relaxed text-amber-200">
                  {isInAppBrowser
                    ? getTranslation(lang).profile.inAppBrowserHint
                    : ts.pwa.openBrowserHint}
                </div>
              )}

              {pwaNotice && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-950/40 px-3.5 py-2 text-xs text-amber-200">
                  {pwaNotice}
                </div>
              )}

              <div className="space-y-2 rounded-2xl border border-[#D4AF37]/20 bg-white dark:bg-[#120D08] p-3.5 text-xs text-[#5C4530] dark:text-[#CDB085]">
                <p>{ts.pwa.androidGuide}</p>
                <p>{ts.pwa.iosGuide}</p>
              </div>
            </div>
          )}

          {/* ==================== HELP CENTER ==================== */}
          {activeSection === 'help' && (
            <div className="space-y-4">
              <div className="space-y-3 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5 text-[#1A120B] dark:text-[#FAF8F5]">
                <div>
                  <h3 className="font-serif text-base font-bold text-[#8C6818] dark:text-[#F3DC8A]">
                    {ts.help.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#5C4530] dark:text-[#CDB085]">
                    {ts.help.subtitle}
                  </p>
                </div>

                <div className="space-y-2.5">
                  {(ts.help.items || []).map((item, idx) => {
                    const itemKey = item.key || String(idx);
                    const isOpen = openFaqKey === itemKey;
                    const iconMeta = {
                      orders: { Icon: Bell, badge: 'border-amber-400/35 bg-amber-500/15 text-amber-300' },
                      menu: { Icon: UtensilsCrossed, badge: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300' },
                      qr: { Icon: QrCode, badge: 'border-sky-400/35 bg-sky-500/15 text-sky-300' },
                      stats: { Icon: BarChart3, badge: 'border-violet-400/35 bg-violet-500/15 text-violet-300' },
                      themes: { Icon: Palette, badge: 'border-rose-400/35 bg-rose-500/15 text-rose-300' },
                      pwa: { Icon: Smartphone, badge: 'border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#8C6818] dark:text-[#F3DC8A]' },
                    }[itemKey] || { Icon: HelpCircle, badge: 'border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#8C6818] dark:text-[#F3DC8A]' };
                    const GuideIcon = iconMeta.Icon;

                    return (
                      <div
                        key={itemKey}
                        className="overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-white dark:bg-[#120D08] transition"
                      >
                        <button
                          type="button"
                          onClick={() => setOpenFaqKey(isOpen ? null : itemKey)}
                          className="flex w-full items-center justify-between gap-3 p-3.5 text-left transition hover:bg-[#1C140E]"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${iconMeta.badge}`}
                            >
                              <GuideIcon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-[#1A120B] dark:text-[#FAF8F5]">
                                {item.title}
                              </p>
                              {item.summary && (
                                <p className="mt-0.5 truncate text-[11px] text-[#5C4530] dark:text-[#CDB085]">
                                  {item.summary}
                                </p>
                              )}
                            </div>
                          </div>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-[#D4AF37] transition-transform duration-200 ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {isOpen && (
                          <div className="border-t border-[#D4AF37]/15 bg-[#16100B] px-4 py-3 text-xs leading-relaxed text-[#E5D5BE]">
                            {item.desc}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quick Troubleshooting & Support Card */}
              <div className="space-y-3 rounded-3xl border border-[#D4AF37]/30 bg-gradient-to-b from-[#1C140E]/95 to-[#120D08] p-5 text-[#1A120B] dark:text-[#FAF8F5]">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/15 text-[#8C6818] dark:text-[#F3DC8A]">
                    <Wrench className="h-4 w-4" />
                  </span>
                  <h4 className="font-serif text-sm font-bold text-[#8C6818] dark:text-[#F3DC8A]">
                    {ts.help.troubleshootingTitle}
                  </h4>
                </div>

                <ul className="space-y-2 text-xs leading-relaxed text-[#5C4530] dark:text-[#CDB085]">
                  {(ts.help.tips || []).map((tip, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-xl border border-[#D4AF37]/15 bg-white dark:bg-[#120D08]/90 px-3 py-2"
                    >
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>

                <div className="rounded-2xl border border-[#D4AF37]/25 bg-[#140E0A] p-3.5">
                  <p className="text-xs font-bold text-[#8C6818] dark:text-[#F3DC8A]">
                    {ts.help.supportTitle}
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#5C4530] dark:text-[#CDB085]">
                    {ts.help.supportDesc}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ==================== ABOUT GARBA CAFE ==================== */}
          {activeSection === 'about' && (
            <div className="space-y-4 text-[#1A120B] dark:text-[#FAF8F5]">
              {/* Top Medallion Header */}
              <div className="relative overflow-hidden rounded-3xl border border-[#D4AF37]/35 bg-gradient-to-b from-[#20160F] via-[#17100B] to-[#120D08] p-6 text-center shadow-lg">
                <div className="relative mx-auto inline-flex rounded-full p-1 ring-2 ring-[#D4AF37]/40 shadow-[0_0_28px_rgba(212,175,55,0.28)]">
                  <BrandLogo
                    logoUrl={form.logoUrl || logoUrl}
                    size="lg"
                    className="mx-auto"
                  />
                </div>
                <h3 className="mt-3 font-serif text-lg font-bold text-[#8C6818] dark:text-[#F3DC8A]">
                  {ts.about.title}
                </h3>
                <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 bg-[#D4AF37]/15 px-3 py-0.5 text-[11px] font-extrabold text-[#8C6818] dark:text-[#F3DC8A]">
                  {ts.about.version}
                </span>

                {/* 4 Live System Health Pills */}
                <div className="mt-4 grid grid-cols-2 gap-2">
                  {(ts.about.healthPills || []).map((pill, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-[#D4AF37]/25 bg-white dark:bg-[#120D08]/90 px-2.5 py-1.5 text-[11px] font-semibold text-[#E5D5BE]"
                    >
                      {pill}
                    </div>
                  ))}
                </div>
              </div>

              {/* Brand Heritage Card */}
              <div className="space-y-2.5 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5">
                <div className="flex items-center gap-2 text-[#8C6818] dark:text-[#F3DC8A]">
                  <MapPin className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                  <h4 className="font-serif text-sm font-bold">
                    {ts.about.heritageTitle}
                  </h4>
                </div>
                <p className="text-xs font-semibold text-[#D4AF37]">
                  {ts.about.location}
                </p>
                <p className="text-xs leading-relaxed text-[#E5D5BE]">
                  {ts.about.heritage}
                </p>
              </div>

              {/* Platform Capabilities Grid */}
              <div className="space-y-3 rounded-3xl border border-[#D4AF37]/30 bg-white/95 dark:bg-[#1A140E]/95 p-5">
                <div className="flex items-center gap-2 text-[#8C6818] dark:text-[#F3DC8A]">
                  <Sparkles className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                  <h4 className="font-serif text-sm font-bold">
                    {ts.about.capabilitiesTitle}
                  </h4>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {(ts.about.capabilities || []).map((cap, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 rounded-2xl border border-[#D4AF37]/30 bg-white dark:bg-[#120D08] px-3 py-2.5 text-xs font-semibold text-[#1A120B] dark:text-[#FAF8F5]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#D4AF37]" />
                      <span className="truncate">{cap}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Architecture & Engineering Credits Card */}
              <div className="space-y-2.5 rounded-3xl border border-[#D4AF37]/25 bg-[#0E0A07] p-5 text-center">
                <div className="flex items-center justify-center gap-2 text-[#8C6818] dark:text-[#F3DC8A]">
                  <Cpu className="h-4 w-4 text-[#D4AF37]" />
                  <h4 className="font-serif text-sm font-bold">
                    {ts.about.stackTitle}
                  </h4>
                </div>
                <p className="text-[11px] font-medium leading-relaxed text-[#5C4530] dark:text-[#CDB085]">
                  {ts.about.stackDesc}
                </p>
                <p className="pt-1 text-[11px] font-semibold text-[#9E8B75]">
                  {ts.about.copyright}
                </p>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
