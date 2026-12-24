import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { auth, authFetch, logOut } from '../lib/firebase';
import type { PageRoute, TypingResultPayload, UserBundle, UserSettings } from '../types';

const DEFAULT_SETTINGS: UserSettings = {
  theme: 'dark',
  accentColor: 'teal',
  fontFamily: 'JetBrains Mono',
  fontSize: 24,
  soundEnabled: false,
  soundProfile: 'mechanical',
  soundVolume: 0.35,
  cursorStyle: 'bar',
  language: 'english',
  defaultDuration: 30,
};

interface AppContextValue {
  route: PageRoute;
  navigate: (next: PageRoute) => void;
  firebaseUser: FirebaseUser | null;
  authLoading: boolean;
  bundle: UserBundle | null;
  settings: UserSettings;
  updateLocalSettings: (patch: Partial<UserSettings>) => Promise<string | null>;
  refreshProfile: () => Promise<void>;
  signOutUser: () => Promise<void>;
  authModalOpen: boolean;
  authModalMode: 'login' | 'signup';
  openAuthModal: (mode?: 'login' | 'signup') => void;
  closeAuthModal: () => void;
  lastResult: TypingResultPayload | null;
  setLastResult: (res: TypingResultPayload | null) => void;
  pendingCustomText: string | null;
  setPendingCustomText: (txt: string | null) => void;
  pendingMode: string | null;
  setPendingMode: (m: string | null) => void;
  toast: { message: string; type: 'info' | 'success' | 'error' } | null;
  showToast: (message: string, type?: 'info' | 'success' | 'error') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const ROUTE_TO_PATH: Record<PageRoute, string> = {
  home: '/',
  test: '/test',
  results: '/results',
  practice: '/practice',
  multiplayer: '/multiplayer',
  leaderboard: '/leaderboard',
  daily: '/daily',
  coach: '/coach',
  pricing: '/pricing',
  dashboard: '/dashboard',
  customize: '/customize',
  profile: '/profile',
  admin: '/admin',
};

function pathToRoute(pathname: string): PageRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const entry = Object.entries(ROUTE_TO_PATH).find(([, p]) => p === clean);
  return (entry?.[0] as PageRoute) || 'home';
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<PageRoute>(() => {
    if (typeof window === 'undefined') return 'home';
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return 'test';
    return pathToRoute(window.location.pathname);
  });
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [bundle, setBundle] = useState<UserBundle | null>(null);
  const [settings, setSettings] = useState<UserSettings>(() => {
    if (typeof window === 'undefined') return DEFAULT_SETTINGS;
    try {
      const saved = window.localStorage.getItem('tw_prefs');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<UserSettings>;
        const accentColor = !parsed.accentColor || parsed.accentColor === 'amber' ? 'teal' : parsed.accentColor;
        return { ...DEFAULT_SETTINGS, ...parsed, accentColor };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_SETTINGS;
  });

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('login');
  const [lastResult, setLastResult] = useState<TypingResultPayload | null>(null);
  const [pendingCustomText, setPendingCustomText] = useState<string | null>(null);
  const [pendingMode, setPendingMode] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'info' | 'success' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'info' | 'success' | 'error' = 'info') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3600);
  }, []);

  // Apply theme and accent color to documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.setAttribute('data-accent', settings.accentColor);
    try {
      window.localStorage.setItem('tw_prefs', JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  const navigate = useCallback((next: PageRoute) => {
    setRoute(next);
    const targetPath = ROUTE_TO_PATH[next] ?? '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(pathToRoute(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) {
      setBundle(null);
      return;
    }
    try {
      const res = await authFetch('/api/profile');
      if (res.ok) {
        const data = (await res.json()) as UserBundle;
        setBundle(data);
        if (data.settings) {
          setSettings((prev) => ({
            ...prev,
            theme: (data.settings.theme as 'dark' | 'light') || prev.theme,
            accentColor: !data.settings.accentColor || data.settings.accentColor === 'amber' ? 'teal' : data.settings.accentColor,
            fontFamily: data.settings.fontFamily || prev.fontFamily,
            fontSize: data.settings.fontSize || prev.fontSize,
            soundEnabled: Boolean(data.settings.soundEnabled),
            soundProfile: data.settings.soundProfile || prev.soundProfile,
            soundVolume: data.settings.soundVolume ?? prev.soundVolume,
            cursorStyle: data.settings.cursorStyle || prev.cursorStyle,
            language: data.settings.language || prev.language,
            defaultDuration: data.settings.defaultDuration || prev.defaultDuration,
          }));
        }
      }
    } catch (err) {
      console.error('Could not load user profile:', err);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFirebaseUser(u);
      setAuthLoading(false);
      if (u) {
        await refreshProfile();
      } else {
        setBundle(null);
      }
    });
    return () => unsub();
  }, [refreshProfile]);

  const updateLocalSettings = useCallback(
    async (patch: Partial<UserSettings>): Promise<string | null> => {
      const isPro = Boolean(bundle?.subscription?.isPro);
      // Optimistically apply client preference only for allowed choices
      if (!auth.currentUser) {
        setSettings((prev) => ({ ...prev, ...patch }));
        return null;
      }
      if (!isPro && ((patch.accentColor && patch.accentColor !== 'teal') || (patch.fontFamily && patch.fontFamily !== 'JetBrains Mono'))) {
        return 'TypingWorld Pro is required for custom palettes and fonts.';
      }
      setSettings((prev) => ({ ...prev, ...patch }));
      try {
        const res = await authFetch('/api/settings', {
          method: 'PUT',
          body: JSON.stringify(patch),
        });
        if (!res.ok) {
          const err = (await res.json()) as { error?: string };
          return err.error || 'Could not save setting.';
        }
        return null;
      } catch {
        return 'Network error while saving settings.';
      }
    },
    [bundle],
  );

  const openAuthModal = useCallback((mode: 'login' | 'signup' = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => setAuthModalOpen(false), []);

  const signOutUser = useCallback(async () => {
    await logOut();
    setBundle(null);
    showToast('Signed out of TypingWorld.', 'info');
    if (route === 'admin' || route === 'dashboard' || route === 'profile') {
      navigate('home');
    }
  }, [navigate, route, showToast]);

  return (
    <AppContext.Provider
      value={{
        route,
        navigate,
        firebaseUser,
        authLoading,
        bundle,
        settings,
        updateLocalSettings,
        refreshProfile,
        signOutUser,
        authModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        lastResult,
        setLastResult,
        pendingCustomText,
        setPendingCustomText,
        pendingMode,
        setPendingMode,
        toast,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
