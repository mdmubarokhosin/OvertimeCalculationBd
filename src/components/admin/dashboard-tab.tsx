'use client';

import React, { useMemo } from 'react';
import { Card, CardContent, Chip } from '@heroui/react';
import { ArrowRight, ChartColumn, Person, Wallet } from '@gravity-ui/icons';
import type { UserProfile } from '@/lib/database-helpers';
import { cn, formatTaka } from '@/lib/utils';
import { useI18n } from '@/lib/i18n';

interface DashboardTabProps {
  users: UserProfile[];
  loading: boolean;
  onViewUser: (uid: string) => void;
}

export function DashboardTab({ users, loading, onViewUser }: DashboardTabProps) {
  const { t, n, lang } = useI18n();

  const stats = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.isActive !== false).length;
    const admins = users.filter((u) => u.role === 'admin').length;
    const avgBasic = total > 0 ? users.reduce((s, u) => s + (u.hourlyRate || 0), 0) / total : 0;
    const avgOt = total > 0 ? users.reduce((s, u) => s + (u.otRate || 0), 0) / total : 0;
    return { total, active, admins, avgBasic, avgOt };
  }, [users]);

  if (loading) {
    return <p className="py-8 text-center text-sm text-muted">{t('loading')}</p>;
  }

  const statCards = [
    { label: t('totalUsers'), value: n(stats.total), icon: Person, cls: 'text-accent' },
    { label: t('activeUsers'), value: n(stats.active), icon: Person, cls: 'text-success' },
    { label: t('adminAccounts'), value: n(stats.admins), icon: ChartColumn, cls: 'text-chart-2' },
    { label: t('avgBasicRate'), value: formatTaka(stats.avgBasic, lang), icon: Wallet, cls: 'text-warning' },
    { label: t('currentOTRate'), value: formatTaka(stats.avgOt, lang), icon: Wallet, cls: 'text-chart-4' },
    { label: t('activeRate'), value: `${n(stats.total > 0 ? Math.round((stats.active / stats.total) * 100) : 0)}%`, icon: ChartColumn, cls: 'text-foreground' },
  ];

  const top5 = [...users]
    .map((u) => ({ u, potential: (u.hourlyRate || 0) + (u.otRate || 0) }))
    .sort((a, b) => b.potential - a.potential)
    .slice(0, 5);

  const recent = [...users]
    .filter((u) => u.createdAt)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    .slice(0, 5);

  return (
    <div className="space-y-4">
      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 xl:grid-cols-6">
        {statCards.map((s) => (
          <Card key={s.label} variant="secondary">
            <CardContent className="p-3 sm:p-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted sm:text-xs">{s.label}</span>
                <s.icon className="size-4 text-muted" />
              </div>
              <div className={cn('mt-1 truncate text-lg font-bold sm:text-xl', s.cls)}>{s.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Top 5 */}
        <Card variant="secondary">
          <CardContent className="p-4">
            <h3 className="mb-3 text-sm font-semibold text-foreground">{t('top5Title')}</h3>
            {top5.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted">{t('noUsers')}</p>
            ) : (
              <div className="space-y-2">
                {top5.map(({ u }, i) => (
                  <button
                    key={u.uid}
                    type="button"
                    onClick={() => onViewUser(u.uid)}
                    className="flex w-full items-center justify-between rounded-xl border border-border bg-surface px-3 py-2.5 text-left transition-colors hover:bg-surface-secondary"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-foreground">{n(i + 1)}</span>
                      <span className="truncate text-sm font-medium text-foreground">{u.displayName}</span>
                    </span>
                    <span className="flex items-center gap-1 text-xs text-muted">
                      {formatTaka(u.hourlyRate || 0, lang)} + {formatTaka(u.otRate || 0, lang)}
                      <ArrowRight className="size-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent users */}
        <Card variant="secondary">
          <CardContent className="p-4">
            <h3 className="mb-3 text-sm font-semibold text-foreground">{t('recentUsers')}</h3>
            {recent.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted">{t('noUsers')}</p>
            ) : (
              <div className="space-y-2">
                {recent.map((u) => (
                  <div key={u.uid} className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2.5">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">{u.displayName}</div>
                      <div className="truncate text-xs text-muted">{u.email}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Chip size="sm" color={u.role === 'admin' ? 'accent' : 'default'}>{u.role === 'admin' ? t('admin') : t('user')}</Chip>
                      <Chip size="sm" color={u.isActive !== false ? 'success' : 'danger'}>
                        {u.isActive !== false ? t('active') : t('inactive')}
                      </Chip>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="mt-3 text-[10px] text-muted">{t('joined')}</div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
