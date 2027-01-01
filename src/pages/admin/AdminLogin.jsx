import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import apiClient, {
  clearAdminToken,
  getAdminToken,
  setAdminToken,
  setCachedAdmin,
} from '../../api/client.js';
import { useApp } from '../../context/AppContext.jsx';
import { useMenuData } from '../../hooks/useMenuData.js';
import BrandLogo from '../../components/common/BrandLogo.jsx';
import {
  bufferToBase64url,
  buildPlatformGetOptions,
  clearCachedBioChallenge,
  getCachedBioChallenge,
  PASSKEY_CREDENTIAL_KEY,
  setCachedBioChallenge,
} from '../../utils/webauthn.js';

const LANG_OPTIONS = [
  { code: 'en', label: 'EN' },
  { code: 'om', label: 'OM' },
  { code: 'am', label: 'አማ' },
];

export default function AdminLogin({ logoUrl = '', onLoginSuccess, onBackToMenu }) {
  const { lang, setLang, theme, toggleTheme, t } = useApp();
  const tl = t.adminLogin || {};
  const { data: menuData } = useMenuData();
  const loginBannerUrl = menuData?.settings?.adminLoginBannerUrl || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Biometric unlock state: 'idle' | 'opening' | 'verifying'
  const [biometricPhase, setBiometricPhase] = useState('idle');
  const [biometricModal, setBiometricModal] = useState(null); // { title, desc }

  // Email-Only 3-Step OTP Forgot Password Modal state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotStep, setForgotStep] = useState(1); // 1: dispatch, 2: 6-box OTP, 3: new password
  const [recoveryIdentifier, setRecoveryIdentifier] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', '']);
  const [otpCountdown, setOtpCountdown] = useState(900); // 15:00
  const [resendCooldown, setResendCooldown] = useState(60);
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [recoveryError, setRecoveryError] = useState('');

  const otpInputsRef = useRef([]);
  const autoPromptedRef = useRef(false);
  const preloadedChallengeRef = useRef(null);
  const preloadPromiseRef = useRef(null);
  const apkPromptSilentRef = useRef(false);

  // Check if an existing session is already valid
  useEffect(() => {
    let active = true;
    const checkExisting = async () => {
      try {
        const { data } = await apiClient.get('/api/admin/me');
        if (active && data?.admin) {
          setCachedAdmin(data.admin);
          onLoginSuccess(data.admin);
          return;
        }
      } catch {
        if (getAdminToken()) {
          clearAdminToken();
        }
      } finally {
        if (active) setCheckingSession(false);
      }
    };
    checkExisting();
    return () => {
      active = false;
    };
  }, [onLoginSuccess]);

  // Live 15:00 OTP countdown & 60s resend cooldown in Step 2
  useEffect(() => {
    if (!forgotOpen || forgotStep !== 2) return undefined;
    const timer = window.setInterval(() => {
      setOtpCountdown((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [forgotOpen, forgotStep]);

  // Auto-focus first OTP box on Step 2
  useEffect(() => {
    if (forgotOpen && forgotStep === 2) {
      const id = window.setTimeout(() => {
        otpInputsRef.current[0]?.focus();
      }, 120);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [forgotOpen, forgotStep]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    setErrorMsg('');

    try {
      const { data } = await apiClient.post('/api/admin/login', {
        email: email.trim(),
        password,
      });
      if (data?.token) {
        setAdminToken(data.token);
      }
      if (data?.nextBioChallenge) {
        setCachedBioChallenge(data.nextBioChallenge);
      }
      const meRes = await apiClient.get('/api/admin/me');
      const resolvedAdmin = meRes.data?.admin || data.admin;
      if (resolvedAdmin) {
        setCachedAdmin(resolvedAdmin);
      }
      onLoginSuccess(resolvedAdmin);
    } catch (err) {
      if (err.response?.status === 429) {
        setErrorMsg(
          tl.tooManyAttempts ||
            'Too many failed attempts. Please wait a few minutes or ask the Owner to unlock your access from Settings → Team & Active Devices.'
        );
      } else {
        setErrorMsg(
          err.response?.data?.message ||
            tl.invalidCredentials ||
            'Invalid credentials. Please try again.'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const preloadChallenge = useCallback((identifier) => {
    const req = apiClient
      .post('/api/admin/biometrics/login-challenge', {
        identifier: identifier || undefined,
      })
      .then(({ data }) => {
        preloadedChallengeRef.current = {
          data,
          expiresAt: data?.expiresAt || Date.now() + 110_000,
        };
        if (!identifier && data) {
          setCachedBioChallenge(data);
        }
        return data;
      })
      .catch(() => null)
      .finally(() => {
        preloadPromiseRef.current = null;
      });
    preloadPromiseRef.current = req;
    return req;
  }, []);

  // Native Android APK BiometricPrompt callbacks
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    window.__garbaOnApkBiometricSuccess = async (biometricToken, deviceId) => {
      setBiometricPhase('verifying');
      try {
        const { data } = await apiClient.post('/api/admin/biometrics/apk-login', {
          deviceId,
          biometricToken,
        });
        if (data?.token) {
          setAdminToken(data.token);
        }
        if (data?.admin) {
          setCachedAdmin(data.admin);
        }
        localStorage.setItem('garba_biometric_enrolled', 'true');
        onLoginSuccess(data.admin);
      } catch (err) {
        if (!apkPromptSilentRef.current) {
          setBiometricModal({
            title: tl.biometricTitle || 'Biometric Unlock',
            desc:
              err.response?.data?.message ||
              'Biometric token expired or revoked. Please sign in with your password.',
          });
        }
      } finally {
        setBiometricPhase('idle');
      }
    };

    window.__garbaOnApkBiometricError = (errMsg) => {
      setBiometricPhase('idle');
      if (!apkPromptSilentRef.current && errMsg && !String(errMsg).toLowerCase().includes('password')) {
        setBiometricModal({
          title: tl.biometricTitle || 'Biometric Unlock',
          desc: String(errMsg),
        });
      }
    };

    return () => {
      delete window.__garbaOnApkBiometricSuccess;
      delete window.__garbaOnApkBiometricError;
    };
  }, [onLoginSuccess, tl.biometricTitle]);

  const handleBiometricUnlock = useCallback(
    async ({ silent = false, instantChallenge = null } = {}) => {
      if (biometricPhase !== 'idle') return;

      const hasApkBio =
        typeof window !== 'undefined' &&
        Boolean(window.AndroidBridge?.isBiometricAvailable?.());

      if (hasApkBio) {
        const enabled = Boolean(window.AndroidBridge?.isBiometricEnabled?.());
        const token = window.AndroidBridge?.getTrustedToken?.() || '';
        if (!enabled || !token) {
          if (!silent) {
            setBiometricModal({
              title: tl.biometricsNotEnabledTitle || 'Biometrics Not Enabled on This Device',
              desc:
                tl.biometricsNotEnabledDesc ||
                'Please log in with your password once and turn on Fingerprint in Admin Settings → Profile & Security.',
            });
          }
          return;
        }
        apkPromptSilentRef.current = silent;
        setBiometricPhase('opening');
        window.AndroidBridge.triggerBiometricLogin();
        return;
      }

      const hasWebAuthn =
        typeof window !== 'undefined' &&
        Boolean(window.PublicKeyCredential) &&
        Boolean(navigator.credentials?.get);

      if (!hasWebAuthn) {
        if (!silent) {
          setBiometricModal({
            title: tl.biometricsUnavailable || 'Biometrics Unavailable',
            desc:
              tl.biometricsUnsupportedDesc ||
              'Your browser does not support WebAuthn Passkeys. Please log in with password.',
          });
        }
        return;
      }

      setBiometricPhase('opening');
      try {
        let challengeData = instantChallenge;

        if (!challengeData && !email.trim()) {
          const cachedStorage = getCachedBioChallenge();
          if (cachedStorage) {
            challengeData = cachedStorage;
          }
        }

        if (challengeData) {
          clearCachedBioChallenge();
          preloadedChallengeRef.current = null;
        } else {
          const cached = preloadedChallengeRef.current;
          if (cached && Date.now() < cached.expiresAt && !email.trim()) {
            challengeData = cached.data;
            preloadedChallengeRef.current = null;
            clearCachedBioChallenge();
          } else if (preloadPromiseRef.current && !email.trim()) {
            challengeData = await preloadPromiseRef.current;
            preloadedChallengeRef.current = null;
            clearCachedBioChallenge();
          }
        }

        if (!challengeData) {
          const { data } = await apiClient.post(
            '/api/admin/biometrics/login-challenge',
            { identifier: email.trim() || undefined }
          );
          challengeData = data;
        }

        const assertion = await navigator.credentials.get({
          publicKey: buildPlatformGetOptions(
            challengeData,
            window.location.hostname
          ),
        });

        if (!assertion) {
          throw new Error('Biometric verification cancelled.');
        }

        setBiometricPhase('verifying');

        const credentialId = bufferToBase64url(assertion.rawId);
        const clientDataJSON = bufferToBase64url(
          assertion.response.clientDataJSON
        );
        const signature = bufferToBase64url(assertion.response.signature);

        const { data: verifyData } = await apiClient.post(
          '/api/admin/biometrics/login-verify',
          {
            identifier: challengeData.identifier || email.trim() || undefined,
            credentialId,
            clientDataJSON,
            signature,
            challengeToken: challengeData.challengeToken || undefined,
          }
        );

        if (verifyData?.token) {
          setAdminToken(verifyData.token);
        }
        if (verifyData?.admin) {
          setCachedAdmin(verifyData.admin);
        }
        if (verifyData?.nextBioChallenge) {
          setCachedBioChallenge(verifyData.nextBioChallenge);
        }
        localStorage.setItem(PASSKEY_CREDENTIAL_KEY, credentialId);
        localStorage.setItem('garba_biometric_enrolled', 'true');
        onLoginSuccess(verifyData.admin);
      } catch (err) {
        // Re-fetch fresh single-use challenge in background so the next tap or launch is 0ms instant
        if (localStorage.getItem('garba_biometric_enrolled') === 'true') {
          preloadChallenge(email.trim() || undefined);
        }

        if (silent) {
          return;
        }
        if (err.response?.status === 404) {
          setBiometricModal({
            title: tl.biometricsNotEnabledTitle || 'Biometrics Not Enabled on This Device',
            desc:
              tl.biometricsNotEnabledDesc ||
              'Please log in with your password once and turn on Fingerprint in Admin Settings → Profile & Security.',
          });
        } else {
          setBiometricModal({
            title: tl.biometricTitle || 'Biometric Unlock',
            desc:
              err.response?.data?.message ||
              tl.biometricCancelledDesc ||
              'Biometric verification was cancelled or failed. You can sign in with your password.',
          });
        }
      } finally {
        setBiometricPhase('idle');
      }
    },
    [biometricPhase, email, onLoginSuccess, preloadChallenge, tl.biometricTitle]
  );

  // Instant t=0ms biometric prompt on mount if a single-use challenge is cached locally
  useEffect(() => {
    if (autoPromptedRef.current) return;
    autoPromptedRef.current = true;

    let justLoggedOut = null;
    try {
      justLoggedOut = sessionStorage.getItem('garba_just_logged_out');
      sessionStorage.removeItem('garba_just_logged_out');
    } catch {
      // Ignore storage errors
    }

    const hasApkBio =
      typeof window !== 'undefined' &&
      Boolean(window.AndroidBridge?.isBiometricAvailable?.());

    if (hasApkBio) {
      const apkEnrolled =
        Boolean(window.AndroidBridge?.isBiometricEnabled?.()) &&
        Boolean(window.AndroidBridge?.getTrustedToken?.());
      if (apkEnrolled && !justLoggedOut && !getAdminToken()) {
        handleBiometricUnlock({ silent: true });
      }
      return;
    }

    const isEnrolled =
      typeof window !== 'undefined' &&
      localStorage.getItem('garba_biometric_enrolled') === 'true' &&
      Boolean(window.PublicKeyCredential);

    if (!isEnrolled) return;

    const cachedBio = getCachedBioChallenge();
    if (cachedBio && !justLoggedOut && !getAdminToken()) {
      handleBiometricUnlock({ silent: true, instantChallenge: cachedBio });
      return;
    }

    if (!cachedBio) {
      preloadChallenge().then((data) => {
        if (data && !justLoggedOut && !getAdminToken()) {
          handleBiometricUnlock({ silent: true, instantChallenge: data });
        }
      });
    }
  }, [handleBiometricUnlock, preloadChallenge]);

  const openForgotModal = () => {
    setForgotStep(1);
    setRecoveryIdentifier(email.trim() || 'admin@garbacafe.com');
    setMaskedEmail('');
    setOtpDigits(['', '', '', '', '', '']);
    setOtpCountdown(900);
    setResendCooldown(60);
    setResetToken('');
    setNewPassword('');
    setConfirmPassword('');
    setRecoveryError('');
    setForgotOpen(true);
  };

  const handleSendOtp = async (e) => {
    if (e) e.preventDefault();
    if (recoveryBusy || !recoveryIdentifier.trim()) return;

    setRecoveryBusy(true);
    setRecoveryError('');
    try {
      const { data } = await apiClient.post('/api/admin/recovery/forgot-password', {
        identifier: recoveryIdentifier.trim(),
      });
      setMaskedEmail(data?.maskedEmail || recoveryIdentifier.trim());
      setOtpDigits(['', '', '', '', '', '']);
      setOtpCountdown(900);
      setResendCooldown(60);
      setForgotStep(2);
    } catch (err) {
      setRecoveryError(
        err.response?.data?.message || 'Unable to send reset code. Please try again.'
      );
    } finally {
      setRecoveryBusy(false);
    }
  };

  const verifyOtpCode = async (code) => {
    if (recoveryBusy || !/^\d{6}$/.test(code)) return;
    setRecoveryBusy(true);
    setRecoveryError('');
    try {
      const { data } = await apiClient.post('/api/admin/recovery/verify-otp', {
        identifier: recoveryIdentifier.trim(),
        otp: code,
      });
      setResetToken(data?.resetToken || '');
      setForgotStep(3);
    } catch (err) {
      setRecoveryError(
        err.response?.data?.message || 'Invalid verification code.'
      );
    } finally {
      setRecoveryBusy(false);
    }
  };

  const handleOtpChange = (index, value) => {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      const next = [...otpDigits];
      next[index] = '';
      setOtpDigits(next);
      return;
    }

    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      chars.forEach((c, i) => {
        next[i] = c;
      });
      setOtpDigits(next);
      const focusIdx = Math.min(5, chars.length - 1);
      otpInputsRef.current[focusIdx]?.focus();
      if (chars.length === 6) {
        verifyOtpCode(next.join(''));
      }
      return;
    }

    const next = [...otpDigits];
    next[index] = clean;
    setOtpDigits(next);

    if (index < 5) {
      otpInputsRef.current[index + 1]?.focus();
    } else if (next.every((d) => /^\d$/.test(d))) {
      verifyOtpCode(next.join(''));
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputsRef.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData?.getData('text') || '';
    const digits = pasted.replace(/\D/g, '').slice(0, 6);
    if (!digits) return;
    e.preventDefault();
    const next = ['', '', '', '', '', ''];
    digits.split('').forEach((c, idx) => {
      next[idx] = c;
    });
    setOtpDigits(next);
    const focusIdx = Math.min(5, digits.length - 1);
    otpInputsRef.current[focusIdx]?.focus();
    if (digits.length === 6) {
      verifyOtpCode(digits);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (recoveryBusy) return;
    if (newPassword.length < 8) {
      setRecoveryError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setRecoveryError('Passwords do not match.');
      return;
    }

    setRecoveryBusy(true);
    setRecoveryError('');
    try {
      const { data } = await apiClient.post('/api/admin/recovery/reset-password', {
        identifier: recoveryIdentifier.trim(),
        otp: otpDigits.join(''),
        resetToken,
        newPassword,
      });
      if (data?.token) {
        setAdminToken(data.token);
      }
      if (data?.nextBioChallenge) {
        setCachedBioChallenge(data.nextBioChallenge);
      }
      if (data?.admin) {
        setCachedAdmin(data.admin);
      }
      setForgotOpen(false);
      onLoginSuccess(data.admin);
    } catch (err) {
      setRecoveryError(
        err.response?.data?.message || 'Failed to reset password.'
      );
    } finally {
      setRecoveryBusy(false);
    }
  };

  const formatTimer = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#FAF8F5] text-[#1A120B] dark:bg-[#100C08] dark:text-[#FAF8F5] transition-colors duration-300">
      <div className="min-h-[100dvh] w-full max-w-[430px] mx-auto flex flex-col justify-between relative overflow-hidden bg-[#FAF8F5] text-[#1A120B] dark:bg-[#100C08] dark:text-[#FAF8F5] pb-6 transition-colors duration-300">
        {/* Top Organic Ambient Wave Banner */}
        <div className="relative overflow-hidden bg-gradient-to-b from-[#2E1D10] via-[#3D2512] to-[#1C120A] px-5 pt-4 pb-12 text-[#FAF8F5]">
          {loginBannerUrl && (
            <>
              <img
                src={loginBannerUrl}
                alt="Garba Cafe"
                className="absolute inset-0 h-full w-full object-cover opacity-55"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#1A1008]/75 via-[#24160B]/60 to-[#120A05]/85"
              />
            </>
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(212,175,55,0.22),transparent_68%)]"
          />

          <svg
            aria-hidden="true"
            viewBox="0 0 200 200"
            className="pointer-events-none absolute -right-10 -top-6 h-44 w-44 text-[#D4AF37] opacity-[0.07]"
            fill="currentColor"
          >
            <path d="M100 20C60 20 30 55 30 100s30 80 70 80 70-35 70-80S140 20 100 20zm8 142c-16-24-22-54-6-80 12-19 10-42-2-60 28 8 50 38 50 78 0 32-18 54-42 62z" />
          </svg>
          <svg
            aria-hidden="true"
            viewBox="0 0 200 200"
            className="pointer-events-none absolute -left-10 bottom-2 h-36 w-36 -rotate-45 text-[#D4AF37] opacity-[0.06]"
            fill="currentColor"
          >
            <path d="M100 20C60 20 30 55 30 100s30 80 70 80 70-35 70-80S140 20 100 20zm8 142c-16-24-22-54-6-80 12-19 10-42-2-60 28 8 50 38 50 78 0 32-18 54-42 62z" />
          </svg>

          {/* Top Bar */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/35 bg-[#120D08]/75 px-3 py-1 text-[11px] font-bold text-[#F3DC8A] backdrop-blur-md">
              {tl.badge || '☕ Garba Cafe'}
            </span>

            <div className="flex items-center gap-1.5">
              <div className="flex items-center rounded-full border border-[#D4AF37]/30 bg-[#120D08]/75 p-0.5 backdrop-blur-md">
                {LANG_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLang(opt.code)}
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition ${
                      lang === opt.code
                        ? 'bg-gradient-to-r from-[#D4AF37] to-[#B38F28] text-[#12100E]'
                        : 'text-[#CDB085] hover:text-[#FAF8F5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle theme"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-[#D4AF37]/30 bg-[#120D08]/75 text-[#FDE68A] transition hover:border-[#D4AF37]"
              >
                {theme === 'dark' ? (
                  <Sun className="h-3.5 w-3.5" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>

          {/* Centered Logo Medallion + Title */}
          <div className="relative z-10 mt-6 flex flex-col items-center text-center">
            <div className="w-20 h-20 rounded-full border-2 border-[#D4AF37] shadow-[0_0_25px_rgba(212,175,55,0.45)] bg-[#1A120B] p-2 flex items-center justify-center">
              <BrandLogo logoUrl={logoUrl} size="lg" className="h-full w-full" />
            </div>

            <h1 className="font-serif font-black text-2xl sm:text-3xl text-[#FAF8F5] drop-shadow-md text-center mt-3">
              {tl.title || 'Garba Cafe Admin'}
            </h1>
            <p className="mt-1 text-xs font-medium tracking-wide text-[#E2C799]">
              {tl.subtitle || 'Executive Kitchen & Staff Command Portal'}
            </p>
          </div>

          <svg
            aria-hidden="true"
            viewBox="0 0 1440 120"
            preserveAspectRatio="none"
            className="pointer-events-none absolute -bottom-px left-0 h-8 w-full fill-[#FAF8F5] dark:fill-[#100C08] transition-colors duration-300"
          >
            <path d="M0,48 C360,120 1080,0 1440,64 L1440,120 L0,120 Z" />
          </svg>
        </div>

        {/* Main Auth Form Section */}
        <div className="relative z-10 flex-1 px-6 pt-3">
          {checkingSession ? (
            <div className="py-12 text-center text-xs font-semibold uppercase tracking-widest text-[#8C6818] dark:text-[#D4AF37] animate-pulse">
              {tl.verifying || 'Verifying session...'}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#5C4530] dark:text-[#D4AF37]">
                  {tl.emailLabel || 'Email or Username'}
                </label>
                <div className="bg-white border border-[#D4AF37]/45 focus-within:border-[#D4AF37] focus-within:shadow-[0_0_15px_rgba(212,175,55,0.3)] rounded-2xl px-4 py-3.5 flex items-center gap-3 transition-all dark:bg-[#1A140E]/90 dark:border-[#D4AF37]/35">
                  <Mail className="h-4 w-4 shrink-0 text-[#B38515] dark:text-[#D4AF37]" />
                  <input
                    type="text"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="username"
                    placeholder={tl.emailPlaceholder || 'admin@garbacafe.com'}
                    className="w-full bg-transparent text-sm text-[#1A120B] placeholder-[#9E8B75] outline-none dark:text-[#FAF8F5]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#5C4530] dark:text-[#D4AF37]">
                  {tl.passwordLabel || 'Password'}
                </label>
                <div className="bg-white border border-[#D4AF37]/45 focus-within:border-[#D4AF37] focus-within:shadow-[0_0_15px_rgba(212,175,55,0.3)] rounded-2xl px-4 py-3.5 flex items-center gap-3 transition-all dark:bg-[#1A140E]/90 dark:border-[#D4AF37]/35">
                  <Lock className="h-4 w-4 shrink-0 text-[#B38515] dark:text-[#D4AF37]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="current-password"
                    placeholder={tl.passwordPlaceholder || '••••••••'}
                    className="w-full bg-transparent text-sm text-[#1A120B] placeholder-[#9E8B75] outline-none dark:text-[#FAF8F5]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#5C4530] transition hover:text-[#1A120B] dark:text-[#CDB085] dark:hover:text-[#FDE68A]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={openForgotModal}
                    className="text-xs font-semibold text-[#8C6818] transition hover:text-[#1A120B] dark:text-[#D4AF37]/90 dark:hover:text-[#FDE68A]"
                  >
                    {tl.forgotPassword || 'Forgot password?'}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <p className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {errorMsg}
                </p>
              )}

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#F3D78A] to-[#B38F28] text-[#12100E] font-black text-base shadow-[0_10px_28px_rgba(212,175,55,0.45)] active:scale-[0.98] flex items-center justify-center gap-2 transition-all relative overflow-hidden disabled:opacity-60"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 -translate-x-full animate-[shimmer_2.6s_infinite] bg-gradient-to-r from-transparent via-white/40 to-transparent"
                  />
                  <span className="relative">
                    {submitting
                      ? tl.signingIn || 'Signing in...'
                      : tl.signIn || 'Sign In'}
                  </span>
                  <ArrowRight className="relative h-4 w-4" />
                </button>

                <button
                  type="button"
                  disabled={biometricPhase !== 'idle'}
                  onClick={() => handleBiometricUnlock({ silent: false })}
                  className="w-full py-3.5 rounded-2xl bg-white/95 border-2 border-[#D4AF37]/50 text-[#8C6818] font-bold text-sm flex items-center justify-center gap-2.5 active:scale-[0.98] transition-all hover:bg-[#FAF5EB] mt-3 disabled:opacity-60 dark:bg-[#1A140E]/80 dark:border-[#D4AF37]/45 dark:text-[#FDE68A] dark:hover:bg-[#251A12]"
                >
                  {biometricPhase !== 'idle' ? (
                    <Loader2 className="h-5 w-5 animate-spin text-[#B38515] dark:text-[#D4AF37]" />
                  ) : (
                    <Fingerprint className="h-5 w-5 text-[#B38515] dark:text-[#D4AF37]" />
                  )}
                  <span>
                    {biometricPhase === 'opening'
                      ? tl.openingBiometric || 'Opening Fingerprint...'
                      : biometricPhase === 'verifying'
                      ? tl.verifyingBiometric || 'Verifying Fingerprint...'
                      : tl.biometricBtn || 'Unlock with Fingerprint / Passkey'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Footer */}
        <footer className="relative z-10 mt-6 px-6 text-center space-y-2">
          <button
            type="button"
            onClick={onBackToMenu}
            className="text-xs font-semibold text-[#8C6818] transition hover:text-[#1A120B] dark:text-[#E6C665] dark:hover:text-[#FDE68A]"
          >
            {tl.backToMenu || '← Back to Customer Menu'}
          </button>
          <p className="text-[11px] text-[#6E553D] dark:text-[#8A7660]">
            {tl.copyright || '© 2026 Gerba Ano Coffee • Bule Hora'}
          </p>
        </footer>

        {/* Email-Only 3-Step OTP Forgot Password Modal */}
        {forgotOpen &&
          createPortal(
            <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 p-0 backdrop-blur-md sm:items-center sm:p-4">
              <div className="w-full max-w-[400px] overflow-hidden rounded-t-3xl border border-[#D4AF37]/40 bg-[#16100B] p-5 text-[#FAF8F5] shadow-2xl sm:rounded-3xl">
                <div className="flex items-center justify-between border-b border-[#D4AF37]/20 pb-3">
                  <div className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-[#D4AF37]" />
                    <h3 className="font-serif text-base font-bold text-[#F3DC8A]">
                      {tl.forgotTitle || 'Reset Staff Password'}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setForgotOpen(false)}
                    className="rounded-lg p-1 text-[#CDB085] hover:text-[#FAF8F5]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <AnimatePresence mode="wait">
                  {forgotStep === 1 && (
                    <motion.form
                      key="step-1"
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -12 }}
                      onSubmit={handleSendOtp}
                      className="mt-4 space-y-4"
                    >
                      <p className="text-xs leading-relaxed text-[#CDB085]">
                        {tl.forgotStep1Sub ||
                          'Enter your Admin email or username. We will send a 6-digit verification code to your linked recovery email.'}
                      </p>

                      <div>
                        <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                          {tl.emailLabel || 'Email or Username'}
                        </label>
                        <div className="flex items-center gap-2.5 rounded-2xl border border-[#D4AF37]/35 bg-[#120D08] px-3.5 py-3 focus-within:border-[#D4AF37]">
                          <Mail className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                          <input
                            type="text"
                            required
                            value={recoveryIdentifier}
                            onChange={(e) => setRecoveryIdentifier(e.target.value)}
                            autoCapitalize="none"
                            autoCorrect="off"
                            spellCheck={false}
                            placeholder="admin@garbacafe.com"
                            className="w-full bg-transparent text-sm text-[#FAF8F5] placeholder-[#8A7660] outline-none"
                          />
                        </div>
                      </div>

                      {recoveryError && (
                        <p className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
                          {recoveryError}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={recoveryBusy}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#F3D78A] to-[#B38F28] py-3.5 text-xs font-black text-[#12100E] shadow-md active:scale-95 disabled:opacity-60"
                      >
                        {recoveryBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                        <span>
                          {recoveryBusy
                            ? tl.sendingOtp || 'Sending Code...'
                            : `📩 ${tl.sendOtp || 'Send 6-Digit Code'}`}
                        </span>
                      </button>
                    </motion.form>
                  )}

                  {forgotStep === 2 && (
                    <motion.div
                      key="step-2"
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -12 }}
                      className="mt-4 space-y-4"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#CDB085]">
                          {tl.otpSentTo || 'Code sent to'}{' '}
                          <strong className="text-[#FDE68A]">{maskedEmail}</strong>
                        </span>
                        <span className="rounded-full border border-[#D4AF37]/30 bg-[#120D08] px-2.5 py-0.5 font-mono font-bold text-[#F3DC8A]">
                          {formatTimer(otpCountdown)}
                        </span>
                      </div>

                      {/* 6 Individual OTP Boxes */}
                      <div
                        className="flex items-center justify-between gap-1.5"
                        onPaste={handleOtpPaste}
                      >
                        {otpDigits.map((digit, idx) => (
                          <input
                            key={idx}
                            ref={(el) => {
                              otpInputsRef.current[idx] = el;
                            }}
                            type="text"
                            inputMode="numeric"
                            pattern="\d*"
                            maxLength={6}
                            value={digit}
                            onChange={(e) => handleOtpChange(idx, e.target.value)}
                            onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                            aria-label={`OTP digit ${idx + 1}`}
                            className="w-11 h-14 rounded-2xl bg-[#1A140E] border-2 border-[#D4AF37]/40 text-center font-mono font-black text-xl text-[#FDE68A] focus:border-[#D4AF37] focus:shadow-[0_0_15px_rgba(212,175,55,0.4)] outline-none transition"
                          />
                        ))}
                      </div>

                      {recoveryError && (
                        <p className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
                          {recoveryError}
                        </p>
                      )}

                      <button
                        type="button"
                        disabled={recoveryBusy || otpDigits.join('').length !== 6}
                        onClick={() => verifyOtpCode(otpDigits.join(''))}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#F3D78A] to-[#B38F28] py-3.5 text-xs font-black text-[#12100E] shadow-md active:scale-95 disabled:opacity-60"
                      >
                        {recoveryBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                        <span>{tl.verifyOtp || 'Verify Code'}</span>
                      </button>

                      <div className="text-center">
                        <button
                          type="button"
                          disabled={resendCooldown > 0 || recoveryBusy}
                          onClick={() => handleSendOtp()}
                          className="text-xs font-semibold text-[#D4AF37] transition hover:text-[#FDE68A] disabled:opacity-50"
                        >
                          {resendCooldown > 0
                            ? `${tl.resendIn || 'Request again in'} ${resendCooldown}s`
                            : tl.resendOtp || 'Resend Code'}
                        </button>
                      </div>
                    </motion.div>
                  )}

                  {forgotStep === 3 && (
                    <motion.form
                      key="step-3"
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -12 }}
                      onSubmit={handleResetPassword}
                      className="mt-4 space-y-4"
                    >
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>
                          {tl.codeVerified ||
                            'Code verified! Choose a new password (min 8 chars).'}
                        </span>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-bold uppercase text-[#D4AF37]">
                          {tl.newPassword || 'New Password'}
                        </label>
                        <div className="flex items-center gap-2 rounded-2xl border border-[#D4AF37]/35 bg-[#120D08] px-3.5 py-3 focus-within:border-[#D4AF37]">
                          <Lock className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                          <input
                            type={showNewPw ? 'text' : 'password'}
                            required
                            minLength={8}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full bg-transparent text-sm text-[#FAF8F5] outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowNewPw((v) => !v)}
                            className="text-[#CDB085] hover:text-[#FDE68A]"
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
                        <label className="mb-1 block text-xs font-bold uppercase text-[#D4AF37]">
                          {tl.confirmPassword || 'Confirm Password'}
                        </label>
                        <div className="flex items-center gap-2 rounded-2xl border border-[#D4AF37]/35 bg-[#120D08] px-3.5 py-3 focus-within:border-[#D4AF37]">
                          <Lock className="h-4 w-4 shrink-0 text-[#D4AF37]" />
                          <input
                            type={showConfirmPw ? 'text' : 'password'}
                            required
                            minLength={8}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="••••••••"
                            className="w-full bg-transparent text-sm text-[#FAF8F5] outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPw((v) => !v)}
                            className="text-[#CDB085] hover:text-[#FDE68A]"
                          >
                            {showConfirmPw ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {recoveryError && (
                        <p className="rounded-xl border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-300">
                          {recoveryError}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={recoveryBusy}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#D4AF37] via-[#F3D78A] to-[#B38F28] py-3.5 text-xs font-black text-[#12100E] shadow-md active:scale-95 disabled:opacity-60"
                      >
                        {recoveryBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                        <span>{tl.resetPasswordBtn || 'Reset Password & Sign In →'}</span>
                      </button>
                    </motion.form>
                  )}
                </AnimatePresence>
              </div>
            </div>,
            document.body
          )}

        {/* Biometric Info / Guide Modal */}
        {biometricModal &&
          createPortal(
            <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
              <div className="w-full max-w-sm space-y-4 rounded-3xl border border-[#D4AF37]/40 bg-[#18120D] p-5 text-[#FAF8F5] shadow-2xl">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/15 text-[#FDE68A]">
                      <Fingerprint className="h-4 w-4" />
                    </div>
                    <h3 className="font-serif text-base font-bold text-[#F3DC8A]">
                      {biometricModal.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBiometricModal(null)}
                    className="rounded-lg p-1 text-[#CDB085] hover:text-[#FAF8F5]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-xs leading-relaxed text-[#CDB085]">
                  {biometricModal.desc}
                </p>
                <button
                  type="button"
                  onClick={() => setBiometricModal(null)}
                  className="w-full rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#B38F28] py-2.5 text-xs font-extrabold text-[#12100E]"
                >
                  {tl.close || 'Got It'}
                </button>
              </div>
            </div>,
            document.body
          )}
      </div>
    </div>
  );
}
