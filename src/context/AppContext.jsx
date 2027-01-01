import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import apiClient from '../api/client.js';
import { getTranslation } from '../i18n/translations.js';

const AppContext = createContext(null);

const STORAGE_KEYS = {
  theme: 'garba_theme',
  lang: 'garba_lang',
  currency: 'garba_currency',
  favorites: 'garba_favorites',
  tableNumber: 'garba_table_number',
  activeOrderCode: 'garba_active_order_code',
  deviceId: 'garba_device_id',
  visitCount: 'garba_visit_count',
  lastVisit: 'garba_last_visit',
  seenReplies: 'garba_seen_replies',
};

function generateSafeDeviceId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    try {
      return crypto.randomUUID();
    } catch {
      // Fallback for non-HTTPS LAN IPs
    }
  }
  return `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function getOrCreateDeviceId() {
  const existing = readLocal(STORAGE_KEYS.deviceId, '');
  if (existing) return existing;
  const created = generateSafeDeviceId();
  try {
    localStorage.setItem(STORAGE_KEYS.deviceId, created);
  } catch {
    // Ignore storage errors
  }
  return created;
}

function readLocal(key, fallback) {
  try {
    const val = localStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

function readLocalJson(key, fallback) {
  try {
    const val = localStorage.getItem(key);
    return val ? JSON.parse(val) : fallback;
  } catch {
    return fallback;
  }
}

function readSession(key, fallback) {
  try {
    const val = sessionStorage.getItem(key);
    return val !== null ? val : fallback;
  } catch {
    return fallback;
  }
}

function buildCartKey(itemId, selectedAddOns = []) {
  const addonIds = selectedAddOns
    .map((a) => String(a._id || a.name?.en || ''))
    .sort()
    .join(',');
  return `${itemId}::${addonIds}`;
}

export function AppProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    const saved = readLocal(STORAGE_KEYS.theme, null) ?? readLocal('theme', null);
    const initial = saved === 'light' || saved === 'dark' ? saved : 'dark';
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', initial === 'dark');
    }
    return initial;
  });
  const [lang, setLang] = useState(() => readLocal(STORAGE_KEYS.lang, 'en'));
  const [currency, setCurrency] = useState(() => readLocal(STORAGE_KEYS.currency, 'ETB'));
  const [favorites, setFavorites] = useState(() =>
    readLocalJson(STORAGE_KEYS.favorites, [])
  );
  const [tableNumber, setTableNumber] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const urlTable = params.get('table');
    if (urlTable && urlTable.trim()) {
      return urlTable.trim();
    }
    return readSession(STORAGE_KEYS.tableNumber, 'Takeaway');
  });
  const [activeOrderCode, setActiveOrderCode] = useState(() =>
    readSession(STORAGE_KEYS.activeOrderCode, '')
  );
  const [cart, setCart] = useState([]);
  const [deviceId] = useState(() => getOrCreateDeviceId());
  const [isReturningGuest, setIsReturningGuest] = useState(false);
  const [seenRepliesAt, setSeenRepliesAt] = useState(() =>
    Number(readLocal(STORAGE_KEYS.seenReplies, 0)) || 0
  );
  const [installPromptEvent, setInstallPromptEvent] = useState(null);
  const [isAppInstalled, setIsAppInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
      window.navigator?.standalone === true
    );
  });
  const [isInAppBrowser] = useState(() => {
    if (typeof navigator === 'undefined') return false;
    return /Telegram|WhatsApp|FBAN|FBAV|Instagram|Line\/|\bwv\b/i.test(
      navigator.userAgent || ''
    );
  });
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [isCheckingNetwork, setIsCheckingNetwork] = useState(false);
  const checkingNetworkRef = useRef(false);
  const queryClient = useQueryClient();

  const checkConnectivity = useCallback(async () => {
    if (checkingNetworkRef.current) return false;
    checkingNetworkRef.current = true;
    setIsCheckingNetwork(true);

    try {
      await apiClient.get('/api/health', {
        params: { _t: Date.now() },
        timeout: 5000,
        headers: { 'Cache-Control': 'no-cache' },
      });
      setIsOnline(true);
      await queryClient.invalidateQueries();
      await queryClient.refetchQueries({ type: 'active' });
      return true;
    } catch {
      setIsOnline(false);
      return false;
    } finally {
      checkingNetworkRef.current = false;
      setIsCheckingNetwork(false);
    }
  }, [queryClient]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleOnline = () => {
      checkConnectivity();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    const handleNetworkError = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('garba:network-error', handleNetworkError);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('garba:network-error', handleNetworkError);
    };
  }, [checkConnectivity]);

  // PWA Service Worker registration & instant update detection
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return undefined;
    }

    let registrationRef = null;
    let intervalId = null;
    let refreshing = false;

    const handleControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    const handleFocus = () => {
      registrationRef?.update().catch(() => {});
    };

    const registerSw = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js');
        registrationRef = registration;

        if (registration.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(registration.waiting);
          setUpdateAvailable(true);
        }

        registration.addEventListener('updatefound', () => {
          const installingWorker = registration.installing;
          if (!installingWorker) return;

          installingWorker.addEventListener('statechange', () => {
            if (
              installingWorker.state === 'installed' &&
              navigator.serviceWorker.controller
            ) {
              setWaitingWorker(installingWorker);
              setUpdateAvailable(true);
            }
          });
        });

        intervalId = window.setInterval(() => {
          registration.update().catch(() => {});
        }, 20 * 60 * 1000);
      } catch {
        // Ignore SW registration errors in unsupported environments
      }
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    window.addEventListener('focus', handleFocus);

    if (document.readyState === 'complete') {
      registerSw();
    } else {
      window.addEventListener('load', registerSw, { once: true });
    }

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('load', registerSw);
      if (intervalId) window.clearInterval(intervalId);
    };
  }, []);

  const applyUpdate = () => {
    if (waitingWorker) {
      waitingWorker.postMessage({ type: 'SKIP_WAITING' });
    } else {
      window.location.reload();
    }
  };

  // Global PWA install prompt & installed-state listeners
  useEffect(() => {
    const checkStandalone = () =>
      window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
      window.navigator?.standalone === true;

    if (checkStandalone()) {
      setIsAppInstalled(true);
    }

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setInstallPromptEvent(e);
    };
    const onAppInstalled = () => {
      setInstallPromptEvent(null);
      setIsAppInstalled(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const triggerInstallPrompt = async () => {
    if (!installPromptEvent) return { outcome: 'unavailable' };
    installPromptEvent.prompt();
    const choice = await installPromptEvent.userChoice;
    if (choice?.outcome === 'accepted') {
      setInstallPromptEvent(null);
    }
    return choice || { outcome: 'dismissed' };
  };

  // Track returning guest visits across sessions or >2 hours apart
  useEffect(() => {
    try {
      const now = Date.now();
      const prevCount = Number(localStorage.getItem(STORAGE_KEYS.visitCount) || 0);
      const prevLast = Number(localStorage.getItem(STORAGE_KEYS.lastVisit) || 0);
      const alreadyCountedThisSession = sessionStorage.getItem('garba_session_counted');
      const twoHoursMs = 2 * 60 * 60 * 1000;

      if (!alreadyCountedThisSession || (prevLast > 0 && now - prevLast > twoHoursMs)) {
        const nextCount = prevCount + 1;
        localStorage.setItem(STORAGE_KEYS.visitCount, String(nextCount));
        localStorage.setItem(STORAGE_KEYS.lastVisit, String(now));
        sessionStorage.setItem('garba_session_counted', '1');
        if (nextCount >= 2 || (prevLast > 0 && now - prevLast > twoHoursMs)) {
          setIsReturningGuest(true);
        }
      } else if (prevCount >= 2) {
        setIsReturningGuest(true);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const { data: myFeedbackData } = useQuery({
    queryKey: ['my-feedback', deviceId],
    queryFn: async () =>
      (await apiClient.get(`/api/feedback/my?deviceId=${encodeURIComponent(deviceId)}`)).data,
    enabled: Boolean(deviceId),
    staleTime: 30000,
    refetchInterval: 30000,
  });

  const myReviews = myFeedbackData?.reviews || [];

  const unreadRepliesCount = useMemo(() => {
    return myReviews.filter((r) => {
      if (!r.adminReply || !r.repliedAt) return false;
      return new Date(r.repliedAt).getTime() > seenRepliesAt;
    }).length;
  }, [myReviews, seenRepliesAt]);

  const markRepliesSeen = () => {
    const latestReplyMs = myReviews.reduce((max, r) => {
      if (!r.repliedAt) return max;
      const ms = new Date(r.repliedAt).getTime();
      return ms > max ? ms : max;
    }, Date.now());
    setSeenRepliesAt(latestReplyMs);
    try {
      localStorage.setItem(STORAGE_KEYS.seenReplies, String(latestReplyMs));
    } catch {
      // Ignore storage errors
    }
  };

  const refreshMyReviews = () => {
    queryClient.invalidateQueries({ queryKey: ['my-feedback', deviceId] });
  };

  // Sync theme to <html> dark class and localStorage
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.lang, lang);
    } catch {
      // Ignore
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.currency, currency);
    } catch {
      // Ignore
    }
  }, [currency]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favorites));
    } catch {
      // Ignore
    }
  }, [favorites]);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEYS.tableNumber, tableNumber);
    } catch {
      // Ignore
    }
  }, [tableNumber]);

  useEffect(() => {
    try {
      if (activeOrderCode) {
        sessionStorage.setItem(STORAGE_KEYS.activeOrderCode, activeOrderCode);
      } else {
        sessionStorage.removeItem(STORAGE_KEYS.activeOrderCode);
      }
    } catch {
      // Ignore
    }
  }, [activeOrderCode]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const toggleFavorite = (itemId) => {
    setFavorites((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId]
    );
  };

  const addToCart = (item, quantity = 1, selectedAddOns = []) => {
    const addOnTotal = selectedAddOns.reduce((sum, a) => sum + Number(a.priceETB || 0), 0);
    const unitPriceETB = Number((Number(item.priceETB || 0) + addOnTotal).toFixed(2));
    const cartKey = buildCartKey(item._id, selectedAddOns);

    setCart((prev) => {
      const existingIndex = prev.findIndex((entry) => entry.cartKey === cartKey);
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: Math.min(99, updated[existingIndex].quantity + quantity),
        };
        return updated;
      }
      return [
        ...prev,
        {
          cartKey,
          item,
          quantity: Math.max(1, Math.min(99, quantity)),
          selectedAddOns,
          unitPriceETB,
        },
      ];
    });
  };

  const updateQty = (cartKey, quantity) => {
    if (quantity <= 0) {
      removeFromCart(cartKey);
      return;
    }
    setCart((prev) =>
      prev.map((entry) =>
        entry.cartKey === cartKey
          ? { ...entry, quantity: Math.min(99, quantity) }
          : entry
      )
    );
  };

  const removeFromCart = (cartKey) => {
    setCart((prev) => prev.filter((entry) => entry.cartKey !== cartKey));
  };

  const clearCart = () => setCart([]);

  const formatPrice = (priceETB, usdRate = 125) => {
    const amount = Number(priceETB || 0);
    if (currency === 'USD') {
      const rate = Number(usdRate) > 0 ? Number(usdRate) : 125;
      return `$${(amount / rate).toFixed(2)}`;
    }
    return `${Math.round(amount).toLocaleString()} ETB`;
  };

  const getLocalizedText = (localizedObj, fallback = '') => {
    if (!localizedObj) return fallback;
    if (typeof localizedObj === 'string') return localizedObj;
    return (
      localizedObj[lang] ||
      localizedObj.en ||
      localizedObj.om ||
      localizedObj.am ||
      fallback
    );
  };

  const t = useMemo(() => getTranslation(lang), [lang]);

  const cartCount = useMemo(
    () => cart.reduce((sum, entry) => sum + entry.quantity, 0),
    [cart]
  );

  const cartTotalETB = useMemo(
    () =>
      Number(
        cart
          .reduce((sum, entry) => sum + entry.unitPriceETB * entry.quantity, 0)
          .toFixed(2)
      ),
    [cart]
  );

  const value = {
    theme,
    setTheme,
    toggleTheme,
    lang,
    setLang,
    currency,
    setCurrency,
    favorites,
    toggleFavorite,
    tableNumber,
    setTableNumber,
    activeOrderCode,
    setActiveOrderCode,
    cart,
    cartCount,
    cartTotalETB,
    addToCart,
    updateQty,
    removeFromCart,
    clearCart,
    formatPrice,
    getLocalizedText,
    t,
    deviceId,
    isReturningGuest,
    myReviews,
    unreadRepliesCount,
    markRepliesSeen,
    refreshMyReviews,
    installPromptEvent,
    isAppInstalled,
    isInAppBrowser,
    triggerInstallPrompt,
    updateAvailable,
    applyUpdate,
    isOnline,
    isCheckingNetwork,
    checkConnectivity,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return ctx;
}
