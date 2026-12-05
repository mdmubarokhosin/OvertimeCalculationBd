'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from '@/lib/auth-context';
import {
  subscribeUserProfile,
  subscribeAppConfig,
  type UserProfile,
  type SystemConfig,
} from '@/lib/database-helpers';
import { cn } from '@/lib/utils';
import { LanguageProvider, useI18n } from '@/lib/i18n';
import { auth } from '@/lib/firebase';
import { clearOfflineQueue, getPendingCount, syncOfflineQueue } from '@/lib/offline-sync';
import { LoginPage } from '@/components/app/login-page';
import { UserDashboard } from '@/components/app/user-dashboard';
import { ProfileSection } from '@/components/app/profile-section';
import { SettingsPage } from '@/components/app/settings-page';
import { UserGuidePage } from '@/components/app/user-guide';
import { AdminPanel } from '@/components/admin/admin-panel';
import { useDarkMode } from '@/components/app/hooks';
import { Spinner } from '@heroui/react';
import {
  Gear,
  House,
  Person,
  ShieldCheck,
  Xmark,
} from '@gravity-ui/icons';

type SiteConfig = SystemConfig;

const DEFAULT_SITE_CONFIG: SiteConfig = {
  siteTitle: 'Overtime Tracker BD',
  siteDescription: 'Overtime calculation system',
  siteFooter: 'Track your overtime accurately',
  siteLogo: '',
};

const AUTO_SYNC_KEY = 'ot-auto-sync';

// ==================== MAIN APP ====================
function AppContent() {
  const { user, loading, signOut } = useAuth();
  const { t, n } = useI18n();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [activeView, setActiveView] = useState<'user' | 'admin' | 'profile' | 'settings' | 'guide'>('user');
  // Mounted for its OS-preference listener side effect (keeps <html>.dark in
  // sync when the user has not chosen a theme explicitly).
  useDarkMode();
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [pendingCount, setPendingCount] = useState(0);

  // Refresh pending count periodically
  useEffect(() => {
    const update = () => setPendingCount(getPendingCount());
    update();
    const interval = setInterval(update, 2000);
    return () => clearInterval(interval);
  }, [isOnline]);

  // Subscribe to system config (site settings, GitHub, announcement, maintenance)
  useEffect(() => {
    const unsub = subscribeAppConfig((cfg) => {
      setSiteConfig({ ...DEFAULT_SITE_CONFIG, ...cfg } as SiteConfig);
    });
    return unsub;
  }, []);

  // Online/Offline listener + auto sync (respects the Auto sync setting).
  // The initial value comes from the useState initializer above.
  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      if (!auth.currentUser) return;
      let autoSync = true;
      try {
        autoSync = localStorage.getItem(AUTO_SYNC_KEY) !== 'false';
      } catch {
        /* default true */
      }
      const count = getPendingCount();
      if (autoSync && count > 0) {
        try {
          const result = await syncOfflineQueue();
          if (result.success > 0) {
            const { toast } = await import('@heroui/react');
            toast.success(t('syncSuccess', { n: n(result.success) }));
          }
          if (result.failed > 0) {
            const { toast } = await import('@heroui/react');
            toast.danger(t('syncFailed', { n: n(result.failed) }));
          }
        } catch {
          const { toast } = await import('@heroui/react');
          toast.danger(t('syncError'));
        }
      }
    };

    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Subscribe to profile in real-time
  useEffect(() => {
    if (user) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional sync reset: loading must be true while the new user's profile subscription is pending
      setProfileLoading(true);
      const unsubscribe = subscribeUserProfile(user.uid, (p) => {
        setProfile(p);
        setProfileLoading(false);
      });
      return () => unsubscribe();
    }
    setProfile(null);
    setProfileLoading(false);
    return undefined;
  }, [user]);

  const handleLogout = useCallback(async () => {
    // Clear the offline queue BEFORE signing out so the next user on this
    // device cannot inherit or re-sync the previous user's pending actions.
    try { clearOfflineQueue(); } catch { /* ignore */ }
    try { await signOut(); } catch { /* ignore */ }
    setActiveView('user');
  }, [signOut]);

  if (loading || (user && profileLoading)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <Spinner size="lg" />
          <p className="mt-4 text-sm text-muted">{t('loading')}</p>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return <LoginPage siteConfig={siteConfig} />;
  }

  // Inactive users are blocked immediately — admin can disable any account.
  if (profile.isActive === false) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 text-center shadow-xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-danger-soft">
            <Xmark className="size-6 text-danger" />
          </div>
          <h2 className="mb-2 text-lg font-bold text-foreground">{t('accountDeactivatedTitle')}</h2>
          <p className="mb-4 text-sm text-muted">{t('accountDeactivated')}</p>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full rounded-xl gradient-brand py-2.5 text-sm font-medium text-accent-foreground transition-all active:scale-95 hover:opacity-90"
          >
            {t('logout')}
          </button>
        </div>
      </div>
    );
  }

  // Maintenance mode: non-admin users see a maintenance screen.
  if (siteConfig.maintenanceMode === 'true' && profile.role !== 'admin') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 text-center shadow-xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-warning-soft">
            <Gear className="size-6 text-warning" />
          </div>
          <h2 className="mb-2 text-lg font-bold text-foreground">{t('maintenanceTitle')}</h2>
          <p className="mb-4 text-sm text-muted">{t('maintenanceBanner')}</p>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full rounded-xl gradient-brand py-2.5 text-sm font-medium text-accent-foreground transition-all active:scale-95 hover:opacity-90"
          >
            {t('logout')}
          </button>
        </div>
      </div>
    );
  }

  const navItems: { view: 'user' | 'admin' | 'profile' | 'settings' | 'guide' | 'logout'; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { view: 'user', label: t('dashboard'), icon: House },
    { view: 'profile', label: t('profile'), icon: Person },
    ...(profile.role === 'admin' ? [{ view: 'admin' as const, label: t('adminPanel'), icon: ShieldCheck }] : []),
    { view: 'settings', label: t('settings'), icon: Gear },
    { view: 'logout', label: t('logout'), icon: Xmark },
  ];

  const showGuide = () => setActiveView('guide');
  const showSettings = () => setActiveView('settings');

  const page = (() => {
    if (activeView === 'profile') {
      return <ProfileSection user={user} profile={profile} siteConfig={siteConfig} onShowGuide={showGuide} onShowSettings={showSettings} />;
    }
    if (activeView === 'guide') {
      return <UserGuidePage onBack={() => setActiveView('profile')} />;
    }
    if (activeView === 'admin' && profile.role === 'admin') {
      return <AdminPanel user={user} profile={profile} siteConfig={siteConfig} onLogout={handleLogout} onGoUser={() => setActiveView('user')} />;
    }
    if (activeView === 'settings') {
      return <SettingsPage user={user} profile={profile} onBack={() => setActiveView('user')} />;
    }
    return (
      <UserDashboard
        user={user}
        profile={profile}
        siteConfig={siteConfig}
        isOnline={isOnline}
        onLogout={handleLogout}
        onShowGuide={showGuide}
      />
    );
  })();

  return (
    <div className="min-h-screen bg-background">
      {/* Sync / offline indicator */}
      {!isOnline && (
        <div className="fixed inset-x-0 top-0 z-[200] bg-warning py-1.5 text-center text-xs font-medium text-warning-foreground">
          {t('offlineBanner')}
          {pendingCount > 0 && <span className="ml-1 opacity-90">{t('pendingCount', { n: n(pendingCount) })}</span>}
        </div>
      )}

      {page}

      {/* Floating bottom navigation — bottom bar on phones, centered pill on
          tablets / laptops / desktops (fully responsive) */}
      {activeView !== 'guide' && (
        <nav
          className={cn(
            'fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-surface/95 backdrop-blur safe-area-bottom',
            'sm:bottom-4 sm:left-1/2 sm:right-auto sm:translate-x-[-50%] sm:rounded-full sm:border sm:shadow-lg'
          )}
          aria-label="main navigation"
        >
          <div className="mx-auto flex max-w-lg sm:px-2 sm:py-1">
            {navItems.map((item) => {
              const isActive = item.view !== 'logout' && activeView === item.view;
              const isDanger = item.view === 'logout';
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => {
                    if (item.view === 'logout') handleLogout();
                    else setActiveView(item.view);
                  }}
                  className={cn(
                    'no-select flex flex-1 flex-col items-center gap-0.5 py-2.5 transition-colors active:scale-95 sm:px-3 sm:py-2',
                    isDanger
                      ? 'text-muted hover:text-danger'
                      : isActive
                        ? 'text-accent'
                        : 'text-muted hover:text-foreground'
                  )}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <item.icon className="size-5" />
                  <span className="text-[10px] font-medium sm:text-xs">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}

// ==================== ERROR BOUNDARY ====================
// Catches render-time errors anywhere in the tree so a single failure
// doesn't white-screen the whole app. Users see a friendly reload prompt.
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    if (typeof console !== 'undefined' && process.env.NODE_ENV !== 'production') {
      console.error('[ErrorBoundary]', error, info);
    }
  }
  render() {
    if (this.state.hasError) {
      const isBn = typeof document !== 'undefined' && document.documentElement.getAttribute('lang') === 'bn';
      return (
        <div className="flex min-h-screen items-center justify-center bg-background p-4">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-6 text-center shadow-xl">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-danger-soft">
              <Xmark className="size-6 text-danger" />
            </div>
            <h2 className="mb-2 text-lg font-bold text-foreground">{isBn ? 'কিছু সমস্যা হয়েছে' : 'Something went wrong'}</h2>
            <p className="mb-4 text-sm text-muted">
              {isBn
                ? 'অ্যাপে একটি অপ্রত্যাশিত ত্রুটি ঘটেছে। পেজ রিলোড করে আবার চেষ্টা করুন।'
                : 'An unexpected error occurred in the app. Reload the page and try again.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full rounded-xl gradient-brand py-2.5 text-sm font-medium text-accent-foreground transition-all active:scale-95 hover:opacity-90"
            >
              {isBn ? 'পেজ রিলোড করুন' : 'Reload page'}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function Home() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <ErrorBoundary>
          <AppContent />
        </ErrorBoundary>
      </AuthProvider>
    </LanguageProvider>
  );
}
