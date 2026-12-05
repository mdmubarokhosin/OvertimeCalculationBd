'use client';

import React, { useMemo, useState } from 'react';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  Card,
  CardContent,
  Chip,
  Input,
  Label,
  TextField,
  toast,
} from '@heroui/react';
import {
  Magnifier,
  PersonPlus,
  Pencil,
  Wallet,
  TrashBin,
  ShieldCheck,
  Person,
  LockFill,
  Signal,
  Envelope,
  Database,
} from '@gravity-ui/icons';
import type { UserProfile, PaymentStatus } from '@/lib/database-helpers';
import {
  updateUserProfile,
  deleteUserProfile,
  toggleMonthLock,
  setPaymentStatus,
  logActivity,
  adminSendPasswordReset,
  adminClearUserData,
} from '@/lib/database-helpers';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { cn, formatTaka, getMonthName, convertDigits } from '@/lib/utils';
import { useI18n } from '@/lib/i18n';
import { AppModal, ConfirmModal } from '@/components/app/app-modal';

interface UsersTabProps {
  users: UserProfile[];
  loading: boolean;
  currentAdminUid: string;
  currentAdminName: string;
}

type EditState = {
  displayName: string;
  dutyStartTime: string;
  dutyHours: number;
  salaryCycleDay: number;
  weeklyHolidayDays: number[];
};

const DAY_IDX = [0, 1, 2, 3, 4, 5, 6];

export function UsersTab({ users, loading, currentAdminUid, currentAdminName }: UsersTabProps) {
  const { t, n, lang } = useI18n();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showAdd, setShowAdd] = useState(false);
  const [editUser, setEditUser] = useState<UserProfile | null>(null);
  const [rateUser, setRateUser] = useState<UserProfile | null>(null);
  const [locksUser, setLocksUser] = useState<UserProfile | null>(null);
  const [paymentUser, setPaymentUser] = useState<UserProfile | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<UserProfile | null>(null);
  const [confirmClearData, setConfirmClearData] = useState<UserProfile | null>(null);

  // Add user form
  const [addEmail, setAddEmail] = useState('');
  const [addPassword, setAddPassword] = useState('');
  const [addName, setAddName] = useState('');
  const [adding, setAdding] = useState(false);

  // Edit form
  const [editState, setEditState] = useState<EditState | null>(null);

  // Rate form
  const [basicRate, setBasicRate] = useState('0');
  const [otRateVal, setOtRateVal] = useState('0');
  const [savingRate, setSavingRate] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => {
        if (q && !(u.displayName?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q))) return false;
        if (roleFilter !== 'all' && u.role !== roleFilter) return false;
        if (statusFilter === 'active' && u.isActive === false) return false;
        if (statusFilter === 'inactive' && u.isActive !== false) return false;
        return true;
      })
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }, [users, search, roleFilter, statusFilter]);

  const log = async (action: Parameters<typeof logActivity>[0]['action'], details: string, uid?: string) => {
    try {
      await logActivity({
        uid: uid || currentAdminUid,
        userName: currentAdminName,
        action,
        details,
        timestamp: new Date().toISOString(),
      });
    } catch {
      /* logging must never block admin actions */
    }
  };

  const handleAdd = async () => {
    if (!addEmail.trim() || !addPassword || !addName.trim()) {
      toast.warning(t('errEmailRequired'));
      return;
    }
    setAdding(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, addEmail.trim(), addPassword);
      await updateUserProfile(cred.user.uid, {
        email: addEmail.trim(),
        displayName: addName.trim(),
        role: 'user',
        createdAt: new Date().toISOString(),
        isActive: true,
        dutyStartTime: '09:00',
        dutyHours: 8,
        hourlyRate: 0,
        otRate: 0,
      });
      await log('admin_add_entry', `Admin created user: ${addName.trim()}`);
      toast.success(t('toastUserUpdated'));
      setShowAdd(false);
      setAddEmail(''); setAddPassword(''); setAddName('');
    } catch (err: unknown) {
      const code = (err as { code?: string }).code || '';
      if (code === 'auth/email-already-in-use') toast.danger(t('errEmailInUse'));
      else if (code === 'auth/weak-password') toast.danger(t('errWeakPassword'));
      else toast.danger(t('errGeneric'));
    }
    setAdding(false);
  };

  const handleSaveEdit = async () => {
    if (!editUser || !editState) return;
    try {
      await updateUserProfile(editUser.uid, {
        displayName: editState.displayName.trim() || editUser.displayName,
        dutyStartTime: editState.dutyStartTime,
        dutyHours: editState.dutyHours,
        salaryCycleDay: editState.salaryCycleDay,
        weeklyHolidayDays: editState.weeklyHolidayDays,
      });
      await log('profile_update', `Admin edited user: ${editState.displayName}`, editUser.uid);
      toast.success(t('toastUserUpdated'));
      setEditUser(null);
      setEditState(null);
    } catch {
      toast.danger(t('toastUserUpdateFailed'));
    }
  };

  const handleSaveRate = async () => {
    if (!rateUser) return;
    setSavingRate(true);
    const newBasic = parseFloat(basicRate) || 0;
    const newOt = parseFloat(otRateVal) || 0;
    try {
      await updateUserProfile(rateUser.uid, { hourlyRate: newBasic, otRate: newOt });
      await log(
        'rate_change' as never,
        `Rate set for ${rateUser.displayName}: Basic ${formatTaka(newBasic, 'en')}, OT ${formatTaka(newOt, 'en')}`,
        rateUser.uid
      );
      toast.success(t('toastRateUpdated'));
      setRateUser(null);
    } catch {
      toast.danger(t('toastRateUpdateFailed'));
    }
    setSavingRate(false);
  };

  const toggleRole = async (u: UserProfile) => {
    if (u.uid === currentAdminUid) {
      toast.danger(t('errCannotChangeOwnRole'));
      return;
    }
    const newRole = u.role === 'admin' ? 'user' : 'admin';
    try {
      await updateUserProfile(u.uid, { role: newRole });
      await log('profile_update', `Role changed to ${newRole}: ${u.displayName}`, u.uid);
      toast.success(t('toastRoleChanged'));
    } catch {
      toast.danger(t('toastRoleChangeFailed'));
    }
  };

  const toggleActive = async (u: UserProfile) => {
    const newVal = u.isActive === false;
    try {
      await updateUserProfile(u.uid, { isActive: newVal });
      await log('profile_update', newVal ? `Activated: ${u.displayName}` : `Deactivated: ${u.displayName}`, u.uid);
      toast.success(newVal ? t('toastUserActivated') : t('toastUserDeactivated'));
    } catch {
      toast.danger(t('toastUserUpdateFailed'));
    }
  };

  const handleResetEmail = async (u: UserProfile) => {
    try {
      await adminSendPasswordReset(u.email);
      toast.success(t('toastResetSent', { email: u.email }));
    } catch {
      toast.danger(t('toastResetFailed'));
    }
  };

  const handleClearData = async () => {
    const u = confirmClearData;
    setConfirmClearData(null);
    if (!u) return;
    try {
      await adminClearUserData(u.uid);
      await log('delete_entry', `Cleared all overtime data: ${u.displayName}`, u.uid);
      toast.success(t('toastUserDataCleared'));
    } catch {
      toast.danger(t('toastDeleteFailed'));
    }
  };

  const handleDelete = async () => {
    const u = confirmDelete;
    setConfirmDelete(null);
    if (!u) return;
    if (u.uid === currentAdminUid) {
      toast.danger(t('errCannotDeleteSelf'));
      return;
    }
    try {
      await deleteUserProfile(u.uid);
      await log('delete_entry', `Deleted user permanently: ${u.displayName}`, u.uid);
      toast.success(t('toastUserDeleted'));
    } catch {
      toast.danger(t('toastUserDeleteFailed'));
    }
  };

  const openEdit = (u: UserProfile) => {
    setEditUser(u);
    setEditState({
      displayName: u.displayName || '',
      dutyStartTime: u.dutyStartTime || '09:00',
      dutyHours: u.dutyHours || 8,
      salaryCycleDay: u.salaryCycleDay || 1,
      weeklyHolidayDays: u.weeklyHolidayDays && u.weeklyHolidayDays.length > 0 ? u.weeklyHolidayDays : [0],
    });
  };

  const openRate = (u: UserProfile) => {
    setRateUser(u);
    setBasicRate(String(u.hourlyRate || 0));
    setOtRateVal(String(u.otRate || 0));
  };

  const dayNamesFull = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card variant="secondary">
        <CardContent className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:p-4">
          <TextField value={search} onChange={setSearch} fullWidth className="sm:max-w-xs">
            <Label className="sr-only">{t('searchNameEmail')}</Label>
            <div className="relative">
              <Magnifier className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input placeholder={t('searchNameEmail')} className="pl-9" />
            </div>
          </TextField>
          <div className="flex gap-2">
            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label={t('role')} className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground">
              <option value="all">{t('allRoles')}</option>
              <option value="admin">{t('admin')}</option>
              <option value="user">{t('user')}</option>
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label={t('status')} className="rounded-xl border border-border bg-surface px-3 py-2 text-sm text-foreground">
              <option value="all">{t('allStatuses')}</option>
              <option value="active">{t('active')}</option>
              <option value="inactive">{t('inactive')}</option>
            </select>
          </div>
          <div className="flex flex-1 items-center justify-end gap-2">
            <span className="text-xs text-muted">{t('usersTotalFiltered', { a: n(users.length), b: n(filtered.length) })}</span>
            <Button onPress={() => setShowAdd(true)} size="sm">
              <PersonPlus className="size-4" /> {t('add')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* User cards */}
      {loading ? (
        <p className="py-8 text-center text-sm text-muted">{t('loading')}</p>
      ) : filtered.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{t('noUsersFound')}</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((u) => (
            <Card key={u.uid} variant="secondary">
              <CardContent className="space-y-3 p-4">
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10">
                    {u.photoURL ? <AvatarImage src={u.photoURL} alt={u.displayName} /> : <AvatarFallback>{(u.displayName || 'U').slice(0, 1).toUpperCase()}</AvatarFallback>}
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-foreground">{u.displayName}</div>
                    <div className="truncate text-xs text-muted">{u.email}</div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Chip size="sm" color={u.role === 'admin' ? 'accent' : 'default'}>{u.role === 'admin' ? t('admin') : t('user')}</Chip>
                    <Chip size="sm" color={u.isActive !== false ? 'success' : 'danger'}>
                      {u.isActive !== false ? t('active') : t('inactive')}
                    </Chip>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-lg border border-border bg-surface px-2.5 py-1.5">
                    <span className="text-muted">{t('csvBasicRate')}: </span>
                    <span className="font-semibold text-foreground">{formatTaka(u.hourlyRate || 0, lang)}</span>
                  </div>
                  <div className="rounded-lg border border-border bg-surface px-2.5 py-1.5">
                    <span className="text-muted">{t('csvOTRate')}: </span>
                    <span className="font-semibold text-foreground">{formatTaka(u.otRate || 0, lang)}</span>
                  </div>
                  <div className="rounded-lg border border-border bg-surface px-2.5 py-1.5">
                    <span className="text-muted">{t('dutyHours')}: </span>
                    <span className="font-semibold text-foreground">{n(u.dutyHours || 8)}</span>
                  </div>
                  <div className="rounded-lg border border-border bg-surface px-2.5 py-1.5">
                    <span className="text-muted">{t('cycle')}: </span>
                    <span className="font-semibold text-foreground">
                      {u.salaryCycleDay && u.salaryCycleDay > 1 ? t('cycleDayN', { d: n(u.salaryCycleDay) }) : t('cycleNormalShort')}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-1.5">
                  <Button variant="outline" size="sm" onPress={() => openRate(u)}>
                    <Wallet className="size-3.5" /> {t('setRate')}
                  </Button>
                  <Button variant="outline" size="sm" onPress={() => openEdit(u)}>
                    <Pencil className="size-3.5" /> {t('edit')}
                  </Button>
                  <Button variant="outline" size="sm" onPress={() => setLocksUser(u)}>
                    <LockFill className="size-3.5" /> {t('monthLocks')}
                  </Button>
                  <Button variant="outline" size="sm" onPress={() => setPaymentUser(u)}>
                    <Signal className="size-3.5" /> {t('payment')}
                  </Button>
                  <Button variant="ghost" size="sm" onPress={() => toggleRole(u)}>
                    {u.role === 'admin' ? <Person className="size-3.5" /> : <ShieldCheck className="size-3.5" />}
                    {u.role === 'admin' ? t('makeUser') : t('makeAdmin')}
                  </Button>
                  <Button variant="ghost" size="sm" onPress={() => toggleActive(u)}>
                    {u.isActive !== false ? t('deactivate') : t('activate')}
                  </Button>
                  <Button variant="ghost" size="sm" onPress={() => handleResetEmail(u)}>
                    <Envelope className="size-3.5" /> {t('sendResetEmail')}
                  </Button>
                  <Button variant="ghost" size="sm" onPress={() => setConfirmClearData(u)}>
                    <Database className="size-3.5" /> {t('clearUserData')}
                  </Button>
                  {u.uid !== currentAdminUid && (
                    <Button variant="danger-soft" size="sm" onPress={() => setConfirmDelete(u)}>
                      <TrashBin className="size-3.5" /> {t('deleteUser')}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* ==================== Add user modal ==================== */}
      <AppModal
        isOpen={showAdd}
        onOpenChange={setShowAdd}
        title={t('editUser')}
        placement="bottom"
        footer={
          <>
            <Button variant="ghost" onPress={() => setShowAdd(false)}>{t('cancel')}</Button>
            <Button onPress={handleAdd} isPending={adding} isDisabled={adding}>{t('add')}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <TextField value={addName} onChange={setAddName} fullWidth isRequired>
            <Label>{t('name')}</Label>
            <Input placeholder={t('enterName')} />
          </TextField>
          <TextField value={addEmail} onChange={setAddEmail} fullWidth isRequired>
            <Label>{t('email')}</Label>
            <Input type="email" placeholder="example@email.com" />
          </TextField>
          <TextField value={addPassword} onChange={setAddPassword} fullWidth isRequired>
            <Label>{t('password')}</Label>
            <Input type="password" autoComplete="new-password" />
          </TextField>
          <p className="text-xs text-muted">{t('atLeast6')}</p>
        </div>
      </AppModal>

      {/* ==================== Edit user modal ==================== */}
      <AppModal
        isOpen={!!editUser && !!editState}
        onOpenChange={(o) => !o && setEditUser(null)}
        title={t('editUserTitle')}
        placement="bottom"
        footer={
          <>
            <Button variant="ghost" onPress={() => setEditUser(null)}>{t('cancel')}</Button>
            <Button onPress={handleSaveEdit}>{t('saveChanges')}</Button>
          </>
        }
      >
        {editState && (
          <div className="space-y-4">
            <p className="text-xs text-muted">{editUser?.email} ({t('emailNotEditable')})</p>
            <TextField value={editState.displayName} onChange={(v) => setEditState({ ...editState, displayName: v })} fullWidth>
              <Label>{t('name')}</Label>
              <Input />
            </TextField>
            <div className="grid grid-cols-2 gap-3">
              <TextField value={editState.dutyStartTime} onChange={(v) => setEditState({ ...editState, dutyStartTime: v })}>
                <Label>{t('dutyStartLabel')}</Label>
                <Input type="time" />
              </TextField>
              <TextField value={String(editState.dutyHours)} onChange={(v) => setEditState({ ...editState, dutyHours: parseInt(v) || 8 })}>
                <Label>{t('dutyHoursLabel')}</Label>
                <Input type="number" min={1} max={24} />
              </TextField>
            </div>
            <div>
              <Label className="mb-1 block">{t('cycleDay')}</Label>
              <select
                value={editState.salaryCycleDay}
                onChange={(e) => setEditState({ ...editState, salaryCycleDay: parseInt(e.target.value) })}
                className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground"
                aria-label={t('cycleDay')}
              >
                <option value={1}>{t('cycleNormalShort')}</option>
                {Array.from({ length: 27 }, (_, i) => i + 2).map((d) => (
                  <option key={d} value={d}>{t('cycleDayN', { d: n(d) })}</option>
                ))}
              </select>
            </div>
            <div>
              <Label className="mb-1 block">{t('weeklyHoliday')}</Label>
              <div className="flex flex-wrap gap-1.5">
                {DAY_IDX.map((idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      const cur = editState.weeklyHolidayDays.includes(idx);
                      let newDays: number[];
                      if (cur) {
                        if (editState.weeklyHolidayDays.length <= 1) return;
                        newDays = editState.weeklyHolidayDays.filter((d) => d !== idx);
                      } else {
                        newDays = [...editState.weeklyHolidayDays, idx].sort();
                      }
                      setEditState({ ...editState, weeklyHolidayDays: newDays });
                    }}
                    className={cn(
                      'rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all active:scale-95',
                      editState.weeklyHolidayDays.includes(idx)
                        ? 'border-warning/50 bg-warning-soft text-warning-foreground'
                        : 'border-border bg-surface text-muted'
                    )}
                  >
                    {dayNamesFull[idx]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </AppModal>

      {/* ==================== Set rate modal ==================== */}
      <AppModal
        isOpen={!!rateUser}
        onOpenChange={(o) => !o && setRateUser(null)}
        title={t('setRateTitle')}
        placement="bottom"
        footer={
          <>
            <Button variant="ghost" onPress={() => setRateUser(null)}>{t('cancel')}</Button>
            <Button onPress={handleSaveRate} isPending={savingRate} isDisabled={savingRate}>{t('saveRate')}</Button>
          </>
        }
      >
        {rateUser && (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-surface-secondary p-3 text-sm">
              <div className="font-semibold text-foreground">{rateUser.displayName}</div>
              <div className="text-xs text-muted">
                {t('currentBasicRate')}: {formatTaka(rateUser.hourlyRate || 0, lang)} · {t('currentOTRate')}: {formatTaka(rateUser.otRate || 0, lang)}
              </div>
            </div>
            <TextField value={basicRate} onChange={setBasicRate} fullWidth>
              <Label>{t('basicRatePerHour')}</Label>
              <Input type="number" min={0} step={0.01} />
            </TextField>
            <p className="text-xs text-muted">{t('basicRateCalcHint')}</p>
            <TextField value={otRateVal} onChange={setOtRateVal} fullWidth>
              <Label>{t('otRatePerHour')}</Label>
              <Input type="number" min={0} step={0.01} />
            </TextField>
            <p className="text-xs text-muted">{t('otRateCalcHint')}</p>
          </div>
        )}
      </AppModal>

      {/* ==================== Month locks modal ==================== */}
      {locksUser && <MonthLocksModal user={locksUser} onClose={() => setLocksUser(null)} />}

      {/* ==================== Payment modal ==================== */}
      {paymentUser && <PaymentModal user={paymentUser} onClose={() => setPaymentUser(null)} />}

      <ConfirmModal
        isOpen={!!confirmDelete}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={handleDelete}
        title={t('deleteUserTitle')}
        message={`${confirmDelete?.displayName} — ${t('deleteUserDesc')}`}
        confirmLabel={t('yesDeleteUser')}
        cancelLabel={t('cancel')}
      />
      <ConfirmModal
        isOpen={!!confirmClearData}
        onCancel={() => setConfirmClearData(null)}
        onConfirm={handleClearData}
        title={t('clearUserData')}
        message={`${confirmClearData?.displayName} — ${t('clearUserDataDesc')}`}
        confirmLabel={t('confirmDelete')}
        cancelLabel={t('cancel')}
      />
    </div>
  );
}

// ==================== Month locks modal ====================
function MonthLocksModal({ user, onClose }: { user: UserProfile; onClose: () => void }) {
  const { t, lang } = useI18n();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Record<string, { month: string; total: number }>>({});
  const [busy, setBusy] = useState('');

  React.useEffect(() => {
    (async () => {
      try {
        const { getAdminOvertimeData } = await import('@/lib/database-helpers');
        const monthData = await getAdminOvertimeData(user.uid);
        const result: Record<string, { month: string; total: number }> = {};
        for (const [mk, entries] of Object.entries(monthData)) {
          result[mk] = { month: mk, total: entries.reduce((s, e) => s + e.overtimeHours, 0) };
        }
        setData(result);
      } catch {
        /* ignore */
      }
      setLoading(false);
    })();
  }, [user.uid]);

  const lockedMonths = user.lockedMonths || [];

  const toggleLock = async (mk: string) => {
    setBusy(mk);
    try {
      await toggleMonthLock(user.uid, mk);
      toast.success(lockedMonths.includes(mk) ? t('toastMonthUnlocked') : t('toastMonthLocked'));
    } catch {
      toast.danger(t('toastLockChangeFailed'));
    }
    setBusy('');
  };

  const months = Object.values(data).sort((a, b) => b.month.localeCompare(a.month));
  const allMonths = new Set<string>([...months.map((m) => m.month), ...lockedMonths]);

  return (
    <AppModal
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={`${t('monthLocks')} — ${user.displayName}`}
      placement="bottom"
      footer={<Button variant="ghost" onPress={onClose}>{t('close')}</Button>}
    >
      {loading ? (
        <p className="py-6 text-center text-sm text-muted">{t('loading')}</p>
      ) : allMonths.size === 0 ? (
        <p className="py-6 text-center text-sm text-muted">{t('noOTData')}</p>
      ) : (
        <div className="space-y-2">
          {[...allMonths].sort((a, b) => b.localeCompare(a)).map((mk) => {
            const locked = lockedMonths.includes(mk);
            const entry = data[mk];
            return (
              <div key={mk} className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-foreground">{getMonthName(mk, lang)}</div>
                  <div className="text-xs text-muted">
                    {entry ? `${t('totalOvertime')}: ${convertDigits(entry.total.toFixed(1), lang)} ${t('hour')}` : t('noOTData')}
                  </div>
                </div>
                <Button
                  variant={locked ? 'danger-soft' : 'secondary'}
                  size="sm"
                  onPress={() => toggleLock(mk)}
                  isDisabled={busy === mk}
                >
                  {locked ? t('unlockMonth') : t('lockAction')}
                </Button>
              </div>
            );
          })}
          {months.length === 0 && lockedMonths.length > 0 && (
            <p className="text-xs text-muted">{t('noLockedMonths')}</p>
          )}
        </div>
      )}
    </AppModal>
  );
}

// ==================== Payment status modal ====================
function PaymentModal({ user, onClose }: { user: UserProfile; onClose: () => void }) {
  const { t, n, lang } = useI18n();
  const [loading, setLoading] = useState(true);
  const [statuses, setStatuses] = useState<Record<string, PaymentStatus>>({});
  const [months, setMonths] = useState<string[]>([]);

  React.useEffect(() => {
    (async () => {
      try {
        const [{ getAdminOvertimeData }, { getPaymentStatuses }] = await Promise.all([
          import('@/lib/database-helpers'),
          import('@/lib/database-helpers'),
        ]);
        const [monthData, allPayments] = await Promise.all([
          getAdminOvertimeData(user.uid),
          getPaymentStatuses(),
        ]);
        setStatuses(allPayments[user.uid] || {});
        setMonths(Object.keys(monthData).sort((a, b) => b.localeCompare(a)));
      } catch {
        /* ignore */
      }
      setLoading(false);
    })();
  }, [user.uid]);

  const setP = async (mk: string, status: 'paid' | 'unpaid') => {
    try {
      await setPaymentStatus(user.uid, mk, {
        monthKey: mk,
        status,
        paidAt: status === 'paid' ? new Date().toISOString() : undefined,
      });
      setStatuses((prev) => ({ ...prev, [mk]: { monthKey: mk, status } }));
      toast.success(t('toastPaymentUpdated'));
    } catch {
      toast.danger(t('toastPaymentFailed'));
    }
  };

  return (
    <AppModal
      isOpen
      onOpenChange={(o) => !o && onClose()}
      title={`${t('payment')} — ${user.displayName}`}
      placement="bottom"
      footer={
        <Button
          variant="secondary"
          onPress={async () => {
            try {
              for (const mk of months) {
                if (statuses[mk]?.status !== 'paid') {
                  await setPaymentStatus(user.uid, mk, { monthKey: mk, status: 'paid', paidAt: new Date().toISOString() });
                }
              }
              setStatuses((prev) => {
                const next = { ...prev };
                for (const mk of months) next[mk] = { monthKey: mk, status: 'paid', paidAt: new Date().toISOString() };
                return next;
              });
              toast.success(t('toastAllPaidDone'));
            } catch {
              toast.danger(t('toastPaymentFailed'));
            }
          }}
          isDisabled={months.length === 0}
        >
          {t('markAllPaid')}
        </Button>
      }
    >
      {loading ? (
        <p className="py-6 text-center text-sm text-muted">{t('loading')}</p>
      ) : months.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">{t('noOTData')}</p>
      ) : (
        <div className="space-y-2">
          {months.map((mk) => {
            const st = statuses[mk]?.status === 'paid';
            return (
              <div key={mk} className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2.5">
                <span className="text-sm font-medium text-foreground">{getMonthName(mk, lang)}</span>
                <div className="flex items-center gap-1.5">
                  <Chip size="sm" color={st ? 'success' : 'warning'}>{st ? t('paid') : t('unpaid')}</Chip>
                  <Button variant={st ? 'danger-soft' : 'secondary'} size="sm" onPress={() => setP(mk, st ? 'unpaid' : 'paid')}>
                    {st ? t('unpaid') : t('paid')}
                  </Button>
                </div>
              </div>
            );
          })}
          <p className="text-[10px] text-muted">{n(months.length)} {t('month')}</p>
        </div>
      )}
    </AppModal>
  );
}
