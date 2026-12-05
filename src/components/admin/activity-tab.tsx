'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Button, Card, CardContent, Chip, Input, Label, TextField, toast } from '@heroui/react';
import { Magnifier, TrashBin, Xmark } from '@gravity-ui/icons';
import type { ActivityLog } from '@/lib/database-helpers';
import { subscribeActivityLogs, adminClearActivityLogs, adminDeleteActivityLog } from '@/lib/database-helpers';
import { convertDigits } from '@/lib/utils';
import { useI18n } from '@/lib/i18n';
import { ConfirmModal } from '@/components/app/app-modal';

const ACTION_LABEL_KEYS: Record<string, string> = {
  add_entry: 'actAddEntry',
  edit_entry: 'actEditEntry',
  delete_entry: 'actDeleteEntry',
  admin_edit_entry: 'actAdminEdit',
  admin_add_entry: 'actAdminAdd',
  admin_rate_set: 'actRateSet',
  payment_status: 'actPayment',
  login: 'actLogin',
  profile_update: 'actProfile',
  rate_change: 'actRateChange',
};

export function ActivityTab() {
  const { t, n, lang } = useI18n();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('all');
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<ActivityLog | null>(null);

  useEffect(() => {
    const unsub = subscribeActivityLogs((list) => {
      setLogs(list);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (actionFilter !== 'all' && l.action !== actionFilter) return false;
      if (q && !(l.userName?.toLowerCase().includes(q) || l.details?.toLowerCase().includes(q))) return false;
      return true;
    });
  }, [logs, search, actionFilter]);

  const actionOptions = ['all', ...Object.keys(ACTION_LABEL_KEYS)];

  return (
    <div className="space-y-4">
      <Card variant="secondary">
        <CardContent className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:p-4">
          <TextField value={search} onChange={setSearch} fullWidth className="sm:max-w-xs">
            <Label className="sr-only">{t('searchUserDetails')}</Label>
            <div className="relative">
              <Magnifier className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input placeholder={t('searchUserDetails')} className="pl-9" />
            </div>
          </TextField>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            aria-label={t('actionFilter')}
            className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground"
          >
            {actionOptions.map((a) => (
              <option key={a} value={a}>{a === 'all' ? t('allActions') : t(ACTION_LABEL_KEYS[a])}</option>
            ))}
          </select>
          <div className="flex flex-1 items-center justify-end gap-2">
            <span className="text-xs text-muted">{n(filtered.length)} {t('entries')}</span>
            <Button variant="danger-soft" size="sm" onPress={() => setConfirmClear(true)} isDisabled={logs.length === 0}>
              <TrashBin className="size-3.5" /> {t('deleteAll')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <p className="py-8 text-center text-sm text-muted">{t('loading')}</p>
      ) : filtered.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{t('noLogsFound')}</p>
      ) : (
        <div className="space-y-2">
          {filtered.map((l) => (
            <Card key={l.id} variant="secondary">
              <CardContent className="flex items-start justify-between gap-2 p-3.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Chip size="sm" variant="secondary">{ACTION_LABEL_KEYS[l.action] ? t(ACTION_LABEL_KEYS[l.action]) : l.action}</Chip>
                    <span className="text-sm font-medium text-foreground">{l.userName}</span>
                  </div>
                  <div className="mt-1 break-words text-xs text-muted">{l.details}</div>
                  <div className="mt-0.5 text-[10px] text-muted">
                    {new Date(l.timestamp).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB')}
                  </div>
                </div>
                <Button variant="ghost" isIconOnly size="sm" onPress={() => setConfirmDelete(l)} aria-label={t('delete')} className="text-danger shrink-0">
                  <Xmark className="size-4" />
                </Button>
              </CardContent>
            </Card>
          ))}
          <p className="text-center text-[10px] text-muted">{convertDigits(filtered.length, lang)} / {convertDigits(logs.length, lang)}</p>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmClear}
        onCancel={() => setConfirmClear(false)}
        onConfirm={async () => {
          setConfirmClear(false);
          try {
            await adminClearActivityLogs();
            toast.success(t('toastLogsCleared'));
          } catch {
            toast.danger(t('toastLogsClearFailed'));
          }
        }}
        title={t('clearAllTitle')}
        message={t('clearAllDesc')}
        confirmLabel={t('yesClearAll')}
        cancelLabel={t('cancel')}
      />

      <ConfirmModal
        isOpen={!!confirmDelete}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          const l = confirmDelete;
          setConfirmDelete(null);
          if (!l) return;
          try {
            await adminDeleteActivityLog(l.id);
            toast.success(t('toastLogsCleared'));
          } catch {
            toast.danger(t('toastLogsClearFailed'));
          }
        }}
        title={t('delete')}
        message={confirmDelete?.details || ''}
        confirmLabel={t('confirmDelete')}
        cancelLabel={t('cancel')}
      />
    </div>
  );
}
