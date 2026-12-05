'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  CardContent,
  Chip,
  Input,
  Label,
  TextField,
  TextArea,
  toast,
} from '@heroui/react';
import { LockFill, LockOpen, Pencil, Plus, TrashBin } from '@gravity-ui/icons';
import type { UserProfile, OvertimeEntry } from '@/lib/database-helpers';
import {
  adminAddOvertimeEntry,
  adminDeleteOvertimeEntry,
  updateOvertimeEntry,
  toggleMonthLock,
  subscribeOvertimeEntries,
  logActivity,
} from '@/lib/database-helpers';
import {
  cn,
  formatDate,
  formatTaka,
  calcEntryMoneyWithHoliday,
  calcMonthSummaryWithHoliday,
  getCycleMonthKey,
  getMonthName,
  shiftCycleMonth,
  getCycleMonthName,
  convertDigits,
  getDayNames,
} from '@/lib/utils';
import { useI18n } from '@/lib/i18n';
import { AppModal, ConfirmModal } from '@/components/app/app-modal';

interface OvertimeTabProps {
  users: UserProfile[];
  currentAdminUid: string;
  currentAdminName: string;
}

export function OvertimeTab({ users, currentAdminUid, currentAdminName }: OvertimeTabProps) {
  const { t, n, lang } = useI18n();
  const [selectedUid, setSelectedUid] = useState('');
  const [currentMonth, setCurrentMonth] = useState(() => getCycleMonthKey(new Date(), new Date().getDate() >= 25 ? 25 : 1));
  const [entries, setEntries] = useState<OvertimeEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [editEntry, setEditEntry] = useState<OvertimeEntry | null>(null);
  const [entryDate, setEntryDate] = useState('');
  const [otHours, setOtHours] = useState('0');
  const [shiftHours, setShiftHours] = useState('8');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<OvertimeEntry | null>(null);

  const selectedUser = users.find((u) => u.uid === selectedUid) || null;
  const cycleDay = profile?.salaryCycleDay || 1;
  // Stable reference across re-renders so downstream useMemo deps do not churn.
  // (Destructured to a plain identifier so the React Compiler can preserve the memo.)
  const rawWeeklyHolidays = profile?.weeklyHolidayDays;
  const weeklyHolidayDays = useMemo(
    () => (rawWeeklyHolidays && rawWeeklyHolidays.length > 0 ? rawWeeklyHolidays : [0]),
    [rawWeeklyHolidays]
  );
  const hourlyRate = profile?.hourlyRate || 0;
  const otRate = profile?.otRate || 0;
  const locked = (profile?.lockedMonths || []).includes(currentMonth);

  // Load profile data when user changes
  useEffect(() => {
    if (!selectedUid) return;
    const p = users.find((u) => u.uid === selectedUid);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional sync reset when the selected user changes
    setProfile(p || null);
    if (p) setCurrentMonth(getCycleMonthKey(new Date(), p.salaryCycleDay || 1));
  }, [selectedUid, users]);

  // Subscribe to entries for the selected user + month
  useEffect(() => {
    if (!selectedUid) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional sync reset while the new month's subscription is pending
    setLoading(true);
    const mk = currentMonth;
    const unsub = subscribeOvertimeEntries(selectedUid, mk, (subs) => {
      setEntries([...subs].sort((a, b) => a.date.localeCompare(b.date)));
      setLoading(false);
    });
    return () => unsub();
  }, [selectedUid, currentMonth]);

  const summary = useMemo(
    () => calcMonthSummaryWithHoliday(entries, hourlyRate, otRate, [], weeklyHolidayDays),
    [entries, hourlyRate, otRate, weeklyHolidayDays]
  );

  const log = async (action: Parameters<typeof logActivity>[0]['action'], details: string) => {
    try {
      await logActivity({
        uid: currentAdminUid,
        userName: currentAdminName,
        action,
        details,
        timestamp: new Date().toISOString(),
        monthKey: currentMonth,
      });
    } catch {
      /* ignore */
    }
  };

  const openAdd = (date?: string) => {
    const existing = date ? entries.find((e) => e.date === date) : null;
    if (existing) {
      setEditEntry(existing);
      setEntryDate(existing.date);
      setOtHours(String(existing.overtimeHours));
      setShiftHours(String(existing.shiftHours));
      setNote(existing.note || '');
    } else {
      setEditEntry(null);
      setEntryDate(date || '');
      setOtHours('0');
      setShiftHours(String(profile?.dutyHours || 8));
      setNote('');
    }
    setShowAdd(true);
  };

  const handleSave = async () => {
    if (!selectedUid || !entryDate) {
      toast.warning(t('toastSelectDate'));
      return;
    }
    setSaving(true);
    const ot = parseFloat(otHours) || 0;
    const sh = parseFloat(shiftHours) || 0;
    try {
      if (editEntry) {
        await updateOvertimeEntry(selectedUid, editEntry.date.substring(0, 7), editEntry.id, { overtimeHours: ot, shiftHours: sh, note });
        await log('admin_edit_entry', t('logAdminEditEntry', { name: selectedUser?.displayName || '', date: entryDate }));
        toast.success(t('toastEntryUpdated'));
      } else {
        await adminAddOvertimeEntry(selectedUid, { date: entryDate, overtimeHours: ot, shiftHours: sh, note });
        await log('admin_add_entry', t('logAdminAddEntry', { name: selectedUser?.displayName || '', date: entryDate }));
        toast.success(t('toastEntryAdded'));
      }
      setShowAdd(false);
    } catch {
      toast.danger(t('toastSaveFailed'));
    }
    setSaving(false);
  };

  const handleDelete = async () => {
    const e = confirmDelete;
    setConfirmDelete(null);
    if (!e || !selectedUid) return;
    try {
      await adminDeleteOvertimeEntry(selectedUid, e.date.substring(0, 7), e.id);
      await log('delete_entry', t('logAdminDeleteEntry', { name: selectedUser?.displayName || '', date: e.date }));
      toast.success(t('toastEntryDeleted'));
    } catch {
      toast.danger(t('toastDeleteFailed'));
    }
  };

  const handleLockToggle = async () => {
    if (!selectedUid) return;
    try {
      await toggleMonthLock(selectedUid, currentMonth);
      toast.success(locked ? t('toastMonthUnlocked') : t('toastMonthLocked'));
    } catch {
      toast.danger(t('toastLockChangeFailed'));
    }
  };

  const dayNames = getDayNames(lang);

  return (
    <div className="space-y-4">
      {/* User + month selection */}
      <Card variant="secondary">
        <CardContent className="space-y-3 p-3 sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              value={selectedUid}
              onChange={(e) => setSelectedUid(e.target.value)}
              aria-label={t('searchUser')}
              className="w-full flex-1 rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground"
            >
              <option value="">{t('searchUser')}</option>
              {[...users].sort((a, b) => a.displayName.localeCompare(b.displayName)).map((u) => (
                <option key={u.uid} value={u.uid}>{u.displayName} ({u.email})</option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                isIconOnly
                size="sm"
                onPress={() => setCurrentMonth(shiftCycleMonth(currentMonth, cycleDay, -1))}
                aria-label={t('prevMonth')}
              >
                ‹
              </Button>
              <div className="month-name-full min-w-[130px] flex-1 text-center text-sm font-semibold text-foreground">
                {selectedUid ? getCycleMonthName(currentMonth, cycleDay, lang) : getMonthName(currentMonth, lang)}
              </div>
              <Button
                variant="outline"
                isIconOnly
                size="sm"
                onPress={() => setCurrentMonth(shiftCycleMonth(currentMonth, cycleDay, 1))}
                aria-label="next"
              >
                ›
              </Button>
            </div>
          </div>

          {selectedUser && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2 text-xs">
                <Chip size="sm" variant="secondary">{t('totalOvertime')}: {n(summary.totalOT.toFixed(1))} {t('hour')}</Chip>
                <Chip size="sm" variant="secondary">{t('entries')}: {n(entries.length)}</Chip>
                <Chip size="sm" color="success">{t('totalSalary')}: {formatTaka(summary.totalSalary, lang)}</Chip>
                {locked && <Chip size="sm" color="danger">{t('locked')}</Chip>}
              </div>
              <div className="flex gap-2">
                <Button variant={locked ? 'danger-soft' : 'secondary'} size="sm" onPress={handleLockToggle}>
                  {locked ? <LockOpen className="size-3.5" /> : <LockFill className="size-3.5" />}
                  {locked ? t('unlockAction') : t('lockAction')}
                </Button>
                <Button size="sm" onPress={() => openAdd()} isDisabled={locked}>
                  <Plus className="size-3.5" /> {t('newEntryAdmin')}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Entries */}
      {!selectedUid ? (
        <p className="py-8 text-center text-sm text-muted">{t('forUser')}</p>
      ) : loading ? (
        <p className="py-8 text-center text-sm text-muted">{t('loading')}</p>
      ) : entries.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{t('noOTData')}</p>
      ) : (
        <div className="space-y-2">
          {entries.map((e) => {
            const m = calcEntryMoneyWithHoliday(e, hourlyRate, otRate, [], weeklyHolidayDays);
            const dateParts = e.date.split('-');
            const dow = new Date(parseInt(dateParts[0]), parseInt(dateParts[1]) - 1, parseInt(dateParts[2])).getDay();
            const isHol = weeklyHolidayDays.includes(dow);
            return (
              <div key={e.id} className={cn('flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-surface px-3 py-2.5', isHol ? 'border-warning/40' : 'border-border')}>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                    {formatDate(e.date, lang)}
                    {isHol && <Chip size="sm" color="warning">×2</Chip>}
                    {e.note && <span className="truncate text-xs text-muted">· {e.note}</span>}
                  </div>
                  <div className="text-xs text-muted">
                    {t('otHoursLabel')}: {convertDigits(e.overtimeHours, lang)} · {t('shiftHoursLabel')}: {convertDigits(e.shiftHours, lang)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-accent">{formatTaka(m.total, lang)}</span>
                  <Button variant="ghost" isIconOnly size="sm" onPress={() => openAdd(e.date)} aria-label={t('edit')}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button variant="ghost" isIconOnly size="sm" onPress={() => setConfirmDelete(e)} aria-label={t('delete')} className="text-danger">
                    <TrashBin className="size-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== Add/Edit entry modal ==================== */}
      <AppModal
        isOpen={showAdd}
        onOpenChange={setShowAdd}
        title={editEntry ? t('editEntryTitle') : t('newEntryAdmin')}
        placement="bottom"
        footer={
          <>
            <Button variant="ghost" onPress={() => setShowAdd(false)}>{t('cancel')}</Button>
            <Button onPress={handleSave} isPending={saving} isDisabled={saving}>{t('save')}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <TextField value={entryDate} onChange={setEntryDate} fullWidth isRequired>
            <Label>{t('dateLabel')}</Label>
            <Input type="date" />
          </TextField>
          <div className="grid grid-cols-2 gap-3">
            <TextField value={otHours} onChange={setOtHours}>
              <Label>{t('otHoursLabel')}</Label>
              <Input type="number" min={0} step={0.5} />
            </TextField>
            <TextField value={shiftHours} onChange={setShiftHours}>
              <Label>{t('shiftHoursLabel')}</Label>
              <Input type="number" min={0} step={0.5} />
            </TextField>
          </div>
          <TextField value={note} onChange={setNote} fullWidth>
            <Label>{t('noteOptional')}</Label>
            <TextArea rows={2} placeholder={t('notePlaceholderShort')} />
          </TextField>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-muted">
            {dayNames.map((d) => <div key={d}>{d}</div>)}
          </div>
        </div>
      </AppModal>

      <ConfirmModal
        isOpen={!!confirmDelete}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        title={t('deleteEntryTitle')}
        message={`${confirmDelete ? formatDate(confirmDelete.date, lang) : ''} — ${t('deleteEntryDesc')}`}
        confirmLabel={t('yesDeleteEntry')}
        cancelLabel={t('cancel')}
      />
    </div>
  );
}
