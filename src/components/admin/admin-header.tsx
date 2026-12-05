'use client';

import React from 'react';
import { Button } from '@heroui/react';
import { Bars, Moon, Sun } from '@gravity-ui/icons';
import { useI18n } from '@/lib/i18n';
import { useDarkMode } from '@/components/app/hooks';
import type { AdminTabDef } from './admin-tabs';

interface AdminHeaderProps {
  tab: AdminTabDef;
  onMobileMenuOpen: () => void;
  userCount: number;
}

export function AdminHeader({ tab, onMobileMenuOpen, userCount }: AdminHeaderProps) {
  const { t, n } = useI18n();
  const [dark, setDark] = useDarkMode();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur safe-area-top">
      {/* Redesign: thin brand gradient line across the top of the header */}
      <div className="h-0.5 w-full gradient-brand opacity-70" aria-hidden />
      <div className="flex items-center gap-3 px-4 py-3">
        <Button variant="ghost" isIconOnly size="sm" onPress={onMobileMenuOpen} className="lg:hidden" aria-label={t('menuOpen')}>
          <Bars className="size-4" />
        </Button>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-bold text-foreground sm:text-lg">{t(tab.key)}</h1>
          <p className="truncate text-xs text-muted">
            {t(tab.descKey)}
            {tab.id === 'users' && userCount > 0 ? ` · ${n(userCount)}` : ''}
          </p>
        </div>
        <Button
          variant="ghost"
          isIconOnly
          size="sm"
          onPress={() => setDark(!dark)}
          aria-label={dark ? t('lightMode') : t('darkMode')}
        >
          {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </Button>
      </div>
    </header>
  );
}
