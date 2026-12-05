'use client';

import React from 'react';
import { Button } from '@heroui/react';
import {
  ChartColumn,
  Calendar,
  Clock,
  FileCheck,
  Gear,
  House,
  ListCheck,
  Person,
  Xmark,
} from '@gravity-ui/icons';
import type { AdminTab } from './admin-tabs';
import { ADMIN_TABS } from './admin-tabs';
import type { UserProfile, SystemConfig } from '@/lib/database-helpers';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n';
import { Avatar, AvatarFallback, AvatarImage } from '@heroui/react';

interface AdminSidebarProps {
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  profile: UserProfile;
  siteConfig: SystemConfig;
  collapsed: boolean;
  onLogout: () => void;
  onGoUser: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

const TAB_ICONS: Record<AdminTab, React.ComponentType<{ className?: string }>> = {
  dashboard: House,
  users: Person,
  overtime: Clock,
  holidays: Calendar,
  reports: FileCheck,
  'salary-slip': ListCheck,
  activity: ChartColumn,
  settings: Gear,
};

function SidebarContent({
  activeTab,
  onTabChange,
  profile,
  siteConfig,
  collapsed,
  onLogout,
  onGoUser,
  onNavigate,
}: Omit<AdminSidebarProps, 'mobileOpen' | 'onMobileClose'> & { onNavigate?: () => void }) {
  const { t, lang, setLang } = useI18n();

  return (
    <div className={cn('flex h-full flex-col bg-surface', collapsed ? 'w-[68px]' : 'w-64')}>
      {/* Logo + title */}
      <div className={cn('flex items-center gap-3 border-b border-border px-4 py-4', collapsed && 'justify-center px-2')}>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg gradient-brand text-xs font-bold text-accent-foreground shadow-glow">
          {siteConfig.siteLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={siteConfig.siteLogo} alt="" className="h-full w-full object-cover" />
          ) : (
            'OT'
          )}
        </div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-foreground">{t('adminPanel')}</div>
            <div className="truncate text-[10px] text-muted">{siteConfig.siteTitle || 'Overtime Tracker BD'}</div>
          </div>
        )}
        {!collapsed && onNavigate && (
          <Button variant="ghost" isIconOnly size="sm" onPress={onNavigate} aria-label={t('close')} className="lg:hidden">
            <Xmark className="size-4" />
          </Button>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-1 overflow-y-auto p-2" aria-label={t('adminPanel')}>
        {ADMIN_TABS.map((tab) => {
          const Icon = TAB_ICONS[tab.id];
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onTabChange(tab.id);
                onNavigate?.();
              }}
              title={collapsed ? t(tab.key) : undefined}
              className={cn(
                'no-select flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all active:scale-[0.98]',
                collapsed && 'justify-center px-2',
                active
                  ? 'gradient-brand text-accent-foreground shadow-md shadow-accent/25'
                  : 'text-muted hover:bg-surface-secondary hover:text-foreground'
              )}
              aria-current={active ? 'page' : undefined}
            >
              <Icon className="size-5 shrink-0" />
              {!collapsed && <span className="truncate">{t(tab.key)}</span>}
            </button>
          );
        })}
      </nav>

      {/* User footer */}
      <div className={cn('border-t border-border p-3', collapsed && 'px-2')}>
        {!collapsed && (
          <div className="mb-2 flex items-center gap-2 rounded-xl bg-surface-secondary p-2.5">
            <Avatar className="h-8 w-8">
              {profile.photoURL ? <AvatarImage src={profile.photoURL} alt={profile.displayName} /> : <AvatarFallback>{(profile.displayName || 'A').slice(0, 1).toUpperCase()}</AvatarFallback>}
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium text-foreground">{profile.displayName}</div>
              <div className="truncate text-[10px] text-muted">{profile.email}</div>
            </div>
          </div>
        )}
        <div className={cn('flex gap-2', collapsed && 'flex-col items-center')}>
          <Button variant="secondary" size="sm" onPress={onGoUser} className={cn(!collapsed && 'flex-1')} isIconOnly={collapsed} aria-label={t('dashboard')}>
            <House className="size-4" />
            {!collapsed && <span className="text-xs">{t('dashboard')}</span>}
          </Button>
          <Button variant="danger-soft" size="sm" onPress={onLogout} className={cn(!collapsed && 'flex-1')} isIconOnly={collapsed} aria-label={t('logout')}>
            <Xmark className="size-4" />
            {!collapsed && <span className="text-xs">{t('logout')}</span>}
          </Button>
        </div>
        {!collapsed && (
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
            className="mt-2 w-full rounded-lg px-2 py-1 text-[10px] text-muted transition-colors hover:bg-surface-secondary"
          >
            {lang === 'en' ? 'বাংলা' : 'English'}
          </button>
        )}
      </div>
    </div>
  );
}

export function AdminSidebar(props: AdminSidebarProps) {
  const { mobileOpen, onMobileClose } = props;
  return (
    <>
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden lg:block">
        <SidebarContent {...props} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/50 backdrop-blur-sm"
            onClick={onMobileClose}
            aria-hidden
          />
          <div className="absolute inset-y-0 left-0 shadow-2xl" role="dialog" aria-modal="true">
            <SidebarContent {...props} onNavigate={onMobileClose} />
          </div>
        </div>
      )}
    </>
  );
}
