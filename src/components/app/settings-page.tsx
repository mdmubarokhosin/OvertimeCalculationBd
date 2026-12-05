'use client';

import React, { useState } from 'react';
import {
  Button,
  Card,
  CardContent,
  Label,
  TextField,
  Input,
  toast,
} from '@heroui/react';
import {
  Alarm,
  BellFill,
  BellSlash,
  Calendar,
  Clock,
  Gear,
  Globe,
  Lock,
  Moon,
  Sun,
  Umbrella,
  VolumeFill,
  VolumeSlashFill,
  Wallet,
} from '@gravity-ui/icons';
import type { UserProfile } from '@/lib/database-helpers';
import { updateUserProfile, addCustomHoliday, deleteCustomHoliday, subscribeCustomHolidays } from '@/lib/database-helpers';
import { cn, debounce, getDayNamesFull, weeklyHolidayLabel, convertDigits } from '@/lib/utils';
import { useI18n } from '@/lib/i18n';
import { IconSwitchRow } from '@/components/app/icon-switch';
import { AppModal, ConfirmModal } from '@/components/app/app-modal';
import { HolidayDateCalendar } from '@/components/app/calendar-picker';
import { useDarkMode } from '@/components/app/hooks';

interface SettingsPageProps {
  user: { uid: string };
  profile: UserProfile;
  onBack: () => void;
}

const AUTO_SYNC_KEY = 'ot-auto-sync';

function readAutoSync(): boolean {
  try {
    return localStorage.getItem(AUTO_SYNC_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function SettingsPage({ user, profile }: SettingsPageProps) {
  const { t, n, lang, setLang } = useI18n();
  const [dark, setDark] = useDarkMode();
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showHolidayModal, setShowHolidayModal] = useState(false);
  const [emailNotif, setEmailNotif] = useState(profile.emailNotif || false);
  const [autoSync, setAutoSync] = useState(readAutoSync());
  const [confirmHolidayDelete, setConfirmHolidayDelete] = useState<{ id: string; name: string; date: string } | null>(null);

  const weeklyHolidayDays = (profile.weeklyHolidayDays && profile.weeklyHolidayDays.length > 0) ? profile.weeklyHolidayDays : [0];
  const weeklyHolName = weeklyHolidayLabel(weeklyHolidayDays, lang);

  const debouncedUpdateRef = React.useRef<Record<string, ReturnType<typeof debounce>>>({});

  const getDebouncedUpdater = (field: string) => {
    if (!debouncedUpdateRef.current[field]) {
      debouncedUpdateRef.current[field] = debounce(async (val: unknown) => {
        try {
          await updateUserProfile(user.uid, { [field]: val } as Partial<UserProfile>);
          toast.success(t('updateSuccess'));
        } catch {
          toast.danger(t('updateFailed'));
        }
      }, 800);
    }
    return debouncedUpdateRef.current[field];
  };

  const handleEmailNotifToggle = async (selected: boolean) => {
    const newVal = selected;
    setEmailNotif(newVal);
    try {
      await updateUserProfile(user.uid, { emailNotif: newVal });
      toast.success(newVal ? t('notifOn') : t('notifOff'));
    } catch {
      setEmailNotif(!newVal);
      toast.danger(t('updateFailed'));
    }
  };

  const handleAutoSyncToggle = (selected: boolean) => {
    setAutoSync(selected);
    try {
      localStorage.setItem(AUTO_SYNC_KEY, String(selected));
      toast.success(selected ? t('swAutoSync') + ': ON' : t('swAutoSync') + ': OFF');
    } catch {
      /* ignore */
    }
  };

  const toggleWeeklyHoliday = async (idx: number) => {
    const current = weeklyHolidayDays.includes(idx);
    let newDays: number[];
    if (current) {
      if (weeklyHolidayDays.length <= 1) return;
      newDays = weeklyHolidayDays.filter((d) => d !== idx);
    } else {
      newDays = [...weeklyHolidayDays, idx].sort();
    }
    try {
      await updateUserProfile(user.uid, { weeklyHolidayDays: newDays });
    } catch {
      toast.danger(t('updateFailed'));
    }
  };

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="sticky top-0 z-30 border-b border-border bg-surface safe-area-top">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-xs font-bold text-accent-foreground">
            <Gear className="size-4" />
          </div>
          <h1 className="flex-1 text-sm font-semibold text-foreground">{t('settings')}</h1>
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'bn' : 'en')}
            className="rounded-full border border-border px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-secondary"
          >
            {lang === 'en' ? 'বাংলা' : 'English'}
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-4 px-4 py-4">
        {/* ====== 1. Quick controls — animated icon switches ====== */}
        <Card variant="secondary">
          <CardContent className="space-y-3 p-4">
            <h3 className="text-sm font-semibold text-foreground">{t('iconSwitchesTitle')}</h3>
            <p className="text-xs text-muted">{t('iconSwitchesDesc')}</p>
            <div className="space-y-2">
              <IconSwitchRow
                icon={dark ? Moon : Sun}
                iconClass={dark ? 'text-warning' : 'text-accent'}
                title={dark ? t('darkMode') : t('lightMode')}
                description={t('themeDesc')}
                isSelected={dark}
                onChange={(v) => setDark(v)}
                offIcon={Moon}
                onIcon={Sun}
              />
              <IconSwitchRow
                icon={VolumeFill}
                iconClass="text-blue-500"
                title={t('swAutoSync')}
                description={t('swAutoSyncDesc')}
                isSelected={autoSync}
                onChange={handleAutoSyncToggle}
                offIcon={VolumeSlashFill}
                onIcon={VolumeFill}
                selectedControlClass="bg-blue-500/80"
              />
              <IconSwitchRow
                icon={BellFill}
                iconClass="text-purple-500"
                title={t('swEmailNotif')}
                description={t('swEmailNotifDesc')}
                isSelected={emailNotif}
                onChange={handleEmailNotifToggle}
                offIcon={BellSlash}
                onIcon={BellFill}
                selectedControlClass="bg-purple-500/80"
              />
            </div>
          </CardContent>
        </Card>

        {/* ====== 2. Duty settings ====== */}
        <Card variant="secondary">
          <CardContent className="space-y-3 p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Clock className="size-4 text-accent" /> {t('dutySettings')}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <TextField defaultValue={profile.dutyStartTime || '09:00'} onChange={(v) => getDebouncedUpdater('dutyStartTime')(v)}>
                <Label className="text-xs">{t('dutyStart')}</Label>
                <Input type="time" />
              </TextField>
              <TextField defaultValue={String(profile.dutyHours || 8)} onChange={(v) => getDebouncedUpdater('dutyHours')(parseInt(v) || 8)}>
                <Label className="text-xs">{t('dutyHours')}</Label>
                <Input type="number" min={1} max={24} className="text-center" />
              </TextField>
            </div>
          </CardContent>
        </Card>

        {/* ====== 3. Weekly holiday ====== */}
        <Card variant="secondary">
          <CardContent className="space-y-3 p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Calendar className="size-4 text-warning" /> {t('weeklyHoliday')}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {getDayNamesFull(lang).map((name, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => toggleWeeklyHoliday(idx)}
                  className={cn(
                    'rounded-xl border px-3 py-2 text-xs font-medium transition-all active:scale-95',
                    weeklyHolidayDays.includes(idx)
                      ? 'border-warning/50 bg-warning-soft text-warning-foreground'
                      : 'border-border bg-surface text-muted hover:bg-surface-secondary'
                  )}
                >
                  {name}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-muted">{t('weeklyHolidayDesc')}</p>
          </CardContent>
        </Card>

        {/* ====== 4. Meal break ====== */}
        <Card variant="secondary">
          <CardContent className="space-y-3 p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Alarm className="size-4 text-chart-2" /> {t('mealBreak')}
            </h3>
            <div className="flex items-center gap-3">
              <TextField defaultValue={String(profile.mealBreakHours ?? 1)} onChange={(v) => getDebouncedUpdater('mealBreakHours')(parseFloat(v) || 0)} className="w-24">
                <Label className="text-xs">{t('hour')}</Label>
                <Input type="number" min={0} max={4} step={0.5} className="text-center" />
              </TextField>
              <p className="flex-1 text-xs text-muted">{t('mealBreakDesc')}</p>
            </div>
            <p className="text-[10px] text-muted">{t('mealBreakExample')}</p>
          </CardContent>
        </Card>

        {/* ====== 5. Rate settings ====== */}
        <Card variant="secondary">
          <CardContent className="space-y-3 p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Wallet className="size-4 text-success" /> {t('rateSettings')}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <TextField defaultValue={String(profile.hourlyRate || 0)} onChange={(v) => getDebouncedUpdater('hourlyRate')(parseFloat(v) || 0)}>
                <Label className="text-xs">{t('basicRateHour')}</Label>
                <Input type="number" min={0} step={0.01} className="text-center" placeholder="৳" />
              </TextField>
              <TextField defaultValue={String(profile.otRate || 0)} onChange={(v) => getDebouncedUpdater('otRate')(parseFloat(v) || 0)}>
                <Label className="text-xs">{t('otRateHour')}</Label>
                <Input type="number" min={0} step={0.01} className="text-center" placeholder="৳" />
              </TextField>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs text-warning-foreground">
              <Calendar className="size-3.5 shrink-0" />
              <span><span className="font-semibold">{weeklyHolName}:</span> {t('weeklyDoubleNote', { name: weeklyHolName })}</span>
            </div>
          </CardContent>
        </Card>

        {/* ====== 6. Salary cycle ====== */}
        <Card variant="secondary">
          <CardContent className="space-y-3 p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Calendar className="size-4 text-chart-2" /> {t('monthStartDate')}
            </h3>
            <p className="text-xs text-muted">{t('monthStartDesc')}</p>
            <select
              defaultValue={profile.salaryCycleDay || 1}
              onChange={(e) => getDebouncedUpdater('salaryCycleDay')(parseInt(e.target.value))}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground"
              aria-label={t('monthStartDate')}
            >
              <option value={1}>{t('cycleNormal')}</option>
              {Array.from({ length: 27 }, (_, i) => i + 2).map((d) => (
                <option key={d} value={d}>{t('cycleFrom', { d: n(d), x: n(d === 2 ? 1 : d - 1) })}</option>
              ))}
            </select>
            {profile.salaryCycleDay && profile.salaryCycleDay > 1 && (
              <div className="rounded-lg border border-chart-2/30 bg-chart-2/10 px-3 py-2 text-xs text-chart-2">
                {t('cycleInfo', { d: n(profile.salaryCycleDay), x: n(profile.salaryCycleDay === 2 ? 1 : profile.salaryCycleDay - 1) })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* ====== 7. Custom holidays ====== */}
        <Card variant="secondary">
          <CardContent className="space-y-3 p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Umbrella className="size-4 text-warning" /> {t('customHoliday')}
            </h3>
            <p className="text-xs text-muted">{t('addSpecialDays')}</p>
            <Button variant="secondary" className="w-full" onPress={() => setShowHolidayModal(true)}>
              <Umbrella className="size-4" /> {t('manageHolidays')}
            </Button>
          </CardContent>
        </Card>

        {/* ====== 8. Language ====== */}
        <Card variant="secondary">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <Globe className="size-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-foreground">{t('language')}</div>
                  <div className="text-xs text-muted">{t('languageDesc')}</div>
                </div>
              </div>
              <div className="flex shrink-0 overflow-hidden rounded-full border border-border">
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={cn('px-3 py-1.5 text-xs font-medium transition-colors', lang === 'en' ? 'bg-accent text-accent-foreground' : 'text-muted hover:bg-surface-secondary')}
                >
                  {t('english')}
                </button>
                <button
                  type="button"
                  onClick={() => setLang('bn')}
                  className={cn('px-3 py-1.5 text-xs font-medium transition-colors', lang === 'bn' ? 'bg-accent text-accent-foreground' : 'text-muted hover:bg-surface-secondary')}
                >
                  {t('bangla')}
                </button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ====== 9. Password ====== */}
        <Card variant="secondary">
          <CardContent className="p-4">
            <Button variant="secondary" className="w-full" onPress={() => setShowPasswordModal(true)}>
              <Lock className="size-4" /> {t('changePasswordBtn')}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* ==================== Password modal (inline) ==================== */}
      <PasswordModal isOpen={showPasswordModal} onClose={() => setShowPasswordModal(false)} />

      {/* ==================== Holiday modal ==================== */}
      <HolidayModal
        isOpen={showHolidayModal}
        onClose={() => setShowHolidayModal(false)}
        isAdmin={profile.role === 'admin'}
        onDelete={(id, h) => setConfirmHolidayDelete(h)}
      />

      <ConfirmModal
        isOpen={!!confirmHolidayDelete}
        onCancel={() => setConfirmHolidayDelete(null)}
        onConfirm={async () => {
          const h = confirmHolidayDelete;
          setConfirmHolidayDelete(null);
          if (!h) return;
          try {
            await deleteCustomHoliday(h.id);
            toast.success(t('toastHolidayDeleted'));
          } catch {
            toast.danger(t('toastHolidayDeleteFailed'));
          }
        }}
        title={t('delete')}
        message={t('deleteHolidayDesc', { name: confirmHolidayDelete?.name ?? '', date: confirmHolidayDelete?.date ?? '' })}
        confirmLabel={t('confirmDelete')}
        cancelLabel={t('cancel')}
      />
    </div>
  );
}

// ==================== Password modal ====================
function PasswordModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passError, setPassError] = useState('');
  const [changing, setChanging] = useState(false);

  // imported lazily to avoid a second firebase/auth import at module top
  const handleChange = async () => {
    setPassError('');
    const { updatePassword, EmailAuthProvider, reauthenticateWithCredential } = await import('firebase/auth');
    const { auth } = await import('@/lib/firebase');
    if (newPassword.length < 6) { setPassError(t('errNewPassShort')); return; }
    if (newPassword !== confirmPassword) { setPassError(t('errPassMismatch')); return; }
    if (!auth.currentUser || !auth.currentUser.email) { setPassError(t('errLoginRequired')); return; }
    setChanging(true);
    try {
      const cred = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
      await reauthenticateWithCredential(auth.currentUser, cred);
      await updatePassword(auth.currentUser, newPassword);
      toast.success(t('toastPassChanged'));
      onClose();
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
    } catch (err: unknown) {
      const code = (err as { code?: string }).code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') setPassError(t('errWrongCurrentPass'));
      else if (code === 'auth/weak-password') setPassError(t('errPassWeak'));
      else setPassError(t('errPassChangeFailed'));
    }
    setChanging(false);
  };

  return (
    <AppModal
      isOpen={isOpen}
      onOpenChange={(o) => !o && onClose()}
      title={t('changePassword')}
      placement="bottom"
      footer={
        <>
          <Button variant="ghost" onPress={onClose}>{t('cancel')}</Button>
          <Button onPress={handleChange} isPending={changing} isDisabled={changing}>{t('change')}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {passError && <div className="rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{passError}</div>}
        <TextField value={currentPassword} onChange={setCurrentPassword} fullWidth isRequired>
          <Label>{t('currentPassword')}</Label>
          <Input type="password" autoComplete="current-password" />
        </TextField>
        <TextField value={newPassword} onChange={setNewPassword} fullWidth isRequired>
          <Label>{t('newPassword')}</Label>
          <Input type="password" autoComplete="new-password" />
        </TextField>
        <TextField value={confirmPassword} onChange={setConfirmPassword} fullWidth isRequired>
          <Label>{t('confirmNewPassword')}</Label>
          <Input type="password" autoComplete="new-password" />
        </TextField>
        <p className="text-xs text-muted">{t('atLeast6')}</p>
      </div>
    </AppModal>
  );
}

// ==================== Holiday modal ====================
function HolidayModal({
  isOpen,
  onClose,
  isAdmin,
  onDelete,
}: {
  isOpen: boolean;
  onClose: () => void;
  isAdmin: boolean;
  onDelete: (id: string, holiday: { id: string; name: string; date: string }) => void;
}) {
  const { t, n, lang } = useI18n();
  const [holidays, setHolidays] = React.useState<{ id: string; date: string; name: string; rate: number }[]>([]);
  const [date, setDate] = React.useState('');
  const [name, setName] = React.useState('');
  const [rate, setRate] = React.useState(2);
  const [error, setError] = React.useState('');
  const [adding, setAdding] = React.useState(false);

  React.useEffect(() => {
    if (!isOpen) return;
    const unsub = subscribeCustomHolidays((list) => {
      setHolidays([...list].sort((a, b) => a.date.localeCompare(b.date)));
    });
    return () => unsub();
  }, [isOpen]);

  const handleAdd = async () => {
    setError('');
    if (!date || !name.trim()) {
      setError(t('errDateNameRequired'));
      return;
    }
    setAdding(true);
    try {
      await addCustomHoliday({ date, name: name.trim(), rate });
      toast.success(t('toastHolidayAdded'));
      setName('');
      setDate('');
    } catch {
      toast.danger(t('toastHolidayAddFailed'));
    }
    setAdding(false);
  };

  const rateOptions = [
    { value: '2', label: t('x2double') },
    { value: '1.5', label: t('x15') },
    { value: '3', label: t('x3triple') },
    { value: '1', label: '×1' },
  ];

  return (
    <AppModal isOpen={isOpen} onOpenChange={(o) => !o && onClose()} title={t('customHoliday')} placement="bottom">
      <div className="space-y-4">
        {error && <div className="rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{error}</div>}
        {isAdmin && (
          <div className="rounded-xl border border-accent/30 bg-accent-soft p-2.5 text-xs text-accent-foreground">
            {t('admin')} — {t('addNewHoliday')}
          </div>
        )}
        <div>
          <Label className="mb-1.5 block">{t('date')}</Label>
          <HolidayDateCalendar
            value={date}
            onChange={setDate}
            locale={lang === 'bn' ? 'bn-BD' : 'en-US'}
            ariaLabel={t('date')}
            markedDates={holidays.map((h) => h.date)}
          />
        </div>
        <TextField value={name} onChange={setName} fullWidth>
          <Label>{t('holidayName')}</Label>
          <Input placeholder={t('holidayNamePlaceholder')} />
        </TextField>
        <div>
          <Label className="mb-1 block">{t('rateMultiplier')}</Label>
          <div className="flex flex-wrap gap-1.5">
            {rateOptions.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => setRate(parseFloat(o.value))}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all active:scale-95 ${
                  rate === parseFloat(o.value)
                    ? 'border-accent/50 bg-accent-soft text-accent-foreground'
                    : 'border-border bg-surface text-muted'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
        <Button className="w-full" onPress={handleAdd} isPending={adding} isDisabled={adding}>
          {t('addNewHoliday')}
        </Button>

        <div className="space-y-2">
          {holidays.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted">{t('noCustomHolidays')}</p>
          ) : (
            holidays.map((h) => (
              <div key={h.id} className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-foreground">{h.name}</div>
                  <div className="text-xs text-muted">{h.date} · ×{convertDigits(h.rate, lang)}</div>
                </div>
                <Button variant="danger-soft" isIconOnly size="sm" onPress={() => onDelete(h.id, h)} aria-label={t('delete')}>
                  ×
                </Button>
              </div>
            ))
          )}
        </div>
        <p className="text-[10px] text-muted">
          {n(holidays.length)} {t('holiday')} — {t('x2double')}/{t('x15')}/{t('x3triple')}
        </p>
      </div>
    </AppModal>
  );
}
