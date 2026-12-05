'use client';

import React, { useRef, useState } from 'react';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Button,
  Card,
  CardContent,
  Chip,
  Label,
  TextField,
  Input,
  toast,
} from '@heroui/react';
import { Camera, CircleQuestion, Gear, Key, Pencil, TrashBin } from '@gravity-ui/icons';
import { updatePassword, EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth';
import type { UserProfile, SystemConfig } from '@/lib/database-helpers';
import { updateUserProfile, logActivity } from '@/lib/database-helpers';
import { auth } from '@/lib/firebase';
import { resizeImage, formatTaka, weeklyHolidayLabel } from '@/lib/utils';
import { useI18n } from '@/lib/i18n';
import { uploadToGithub, uniqueFileName } from '@/lib/github';
import { AppModal, ConfirmModal } from '@/components/app/app-modal';

interface ProfileSectionProps {
  user: { uid: string; email?: string | null };
  profile: UserProfile;
  siteConfig: SystemConfig;
  onShowGuide: () => void;
  onShowSettings: () => void;
}

export function ProfileSection({ user, profile, siteConfig, onShowGuide, onShowSettings }: ProfileSectionProps) {
  const { t, n, lang } = useI18n();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [showName, setShowName] = useState(false);
  const [newName, setNewName] = useState(profile.displayName || '');
  const [showPassword, setShowPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passError, setPassError] = useState('');
  const [changing, setChanging] = useState(false);
  const [confirmRemovePhoto, setConfirmRemovePhoto] = useState(false);

  const weeklyHolidayDays = (profile.weeklyHolidayDays && profile.weeklyHolidayDays.length > 0) ? profile.weeklyHolidayDays : [0];

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.danger(t('errPhotoSize'));
      return;
    }
    if (!siteConfig.githubToken || !siteConfig.githubOwner || !siteConfig.githubRepo) {
      toast.warning(t('errGithubNotConfigured'));
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await resizeImage(file, 400);
      // Convert the resized data-URL back to a Blob for upload.
      const blob = await (await fetch(dataUrl)).blob();
      const filename = uniqueFileName('avatar-' + user.uid.slice(0, 8), 'jpg');
      const result = await uploadToGithub(blob, filename, siteConfig);
      await updateUserProfile(user.uid, { photoURL: result.url });
      await logActivity({
        uid: user.uid,
        userName: profile.displayName,
        action: 'profile_update',
        details: 'Profile photo updated',
        timestamp: new Date().toISOString(),
      });
      toast.success(t('toastPhotoUploaded'));
    } catch {
      toast.danger(t('toastPhotoFailed'));
    }
    setUploading(false);
  };

  const handleRemovePhoto = async () => {
    try {
      await updateUserProfile(user.uid, { photoURL: '' });
      toast.success(t('toastPhotoDeleted'));
    } catch {
      toast.danger(t('updateFailed'));
    }
    setConfirmRemovePhoto(false);
  };

  const handleNameSave = async () => {
    if (!newName.trim()) return;
    try {
      await updateUserProfile(user.uid, { displayName: newName.trim() });
      await logActivity({
        uid: user.uid,
        userName: newName.trim(),
        action: 'profile_update',
        details: 'Display name updated',
        timestamp: new Date().toISOString(),
      });
      toast.success(t('toastNameUpdated'));
      setShowName(false);
    } catch {
      toast.danger(t('toastNameUpdateFailed'));
    }
  };

  const handlePasswordChange = async () => {
    setPassError('');
    if (newPassword.length < 6) {
      setPassError(t('errNewPassShort'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassError(t('errPassMismatch'));
      return;
    }
    if (!auth.currentUser || !auth.currentUser.email) {
      setPassError(t('errLoginRequired'));
      return;
    }
    setChanging(true);
    try {
      const cred = EmailAuthProvider.credential(auth.currentUser.email, currentPassword);
      await reauthenticateWithCredential(auth.currentUser, cred);
      await updatePassword(auth.currentUser, newPassword);
      toast.success(t('toastPassChanged'));
      setShowPassword(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      const code = (err as { code?: string }).code || '';
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') setPassError(t('errWrongCurrentPass'));
      else if (code === 'auth/weak-password') setPassError(t('errPassWeak'));
      else setPassError(t('errPassChangeFailed'));
    }
    setChanging(false);
  };

  const infoRows: { label: string; value: string }[] = [
    { label: t('email'), value: profile.email || user.email || '—' },
    { label: t('role'), value: profile.role === 'admin' ? t('admin') : t('user') },
    { label: t('dutyStart'), value: profile.dutyStartTime || '09:00' },
    { label: t('dutyHours'), value: `${n(profile.dutyHours || 8)} ${t('hour')}` },
    { label: t('basicRate'), value: formatTaka(profile.hourlyRate || 0, lang) },
    { label: t('otRate'), value: formatTaka(profile.otRate || 0, lang) },
    { label: t('weeklyHoliday'), value: weeklyHolidayLabel(weeklyHolidayDays, lang) },
    { label: t('cycle'), value: profile.salaryCycleDay && profile.salaryCycleDay > 1 ? t('cycleDayN', { d: n(profile.salaryCycleDay) }) : t('cycleNormal') },
    { label: t('accountCreated'), value: profile.createdAt ? new Date(profile.createdAt).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB') : '—' },
  ];

  return (
    <div className="min-h-screen bg-background pb-28">
      <header className="sticky top-0 z-30 border-b border-border bg-surface safe-area-top">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-xs font-bold text-accent-foreground">
            {siteConfig.siteLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={siteConfig.siteLogo} alt="" className="h-full w-full object-cover" />
            ) : (
              'OT'
            )}
          </div>
          <h1 className="flex-1 truncate text-sm font-semibold text-foreground">{t('profile')}</h1>
          <Button variant="ghost" isIconOnly size="sm" onPress={onShowSettings} aria-label={t('settings')}>
            <Gear className="size-4" />
          </Button>
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-4 px-4 py-4">
        {/* ==================== Avatar card ==================== */}
        <Card variant="secondary">
          <CardContent className="flex flex-col items-center gap-4 p-6 sm:flex-row">
            <div className="relative">
              <Avatar
                className="h-24 w-24 text-2xl"
                color="accent"
              >
                {profile.photoURL ? <AvatarImage src={profile.photoURL} alt={profile.displayName} /> : <AvatarFallback>{(profile.displayName || 'U').slice(0, 1).toUpperCase()}</AvatarFallback>}
              </Avatar>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-md transition-transform active:scale-90"
                aria-label={t('uploadLogo')}
              >
                <Camera className="size-4" />
              </button>
              <input ref={fileRef} type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" disabled={uploading} />
            </div>
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <div className="flex items-center justify-center gap-2 sm:justify-start">
                <h2 className="truncate text-lg font-bold text-foreground">{profile.displayName}</h2>
                <button type="button" onClick={() => { setNewName(profile.displayName || ''); setShowName(true); }} className="text-muted transition-colors hover:text-accent" aria-label={t('changeName')}>
                  <Pencil className="size-3.5" />
                </button>
              </div>
              <p className="truncate text-sm text-muted">{profile.email || user.email}</p>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                <Chip size="sm" color={profile.role === 'admin' ? 'accent' : 'success'}>{profile.role === 'admin' ? t('admin') : t('user')}</Chip>
                <Chip size="sm" color={profile.isActive === false ? 'danger' : 'default'}>{profile.isActive === false ? t('inactive') : t('active')}</Chip>
                {uploading && <Chip size="sm" color="warning">{t('uploadingPhoto')}</Chip>}
              </div>
              <p className="mt-2 text-[10px] text-muted">{t('addPhotoHint')}</p>
            </div>
            <div className="flex flex-col gap-2">
              {profile.photoURL && (
                <Button variant="danger-soft" size="sm" onPress={() => setConfirmRemovePhoto(true)}>
                  <TrashBin className="size-3.5" /> {t('removePhoto')}
                </Button>
              )}
              <Button variant="outline" size="sm" onPress={onShowGuide}>
                <CircleQuestion className="size-3.5" /> {t('userGuide')}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* ==================== Account info ==================== */}
        <Card variant="secondary">
          <CardContent className="p-4">
            <h3 className="mb-3 text-sm font-semibold text-foreground">{t('accountInfo')}</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {infoRows.map((r) => (
                <div key={r.label} className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2 text-sm">
                  <span className="text-muted">{r.label}</span>
                  <span className="max-w-[55%] truncate font-medium text-foreground" title={r.value}>{r.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* ==================== Password ==================== */}
        <Card variant="secondary">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent-foreground">
                  <Key className="size-4" />
                </div>
                <div>
                  <div className="text-sm font-medium text-foreground">{t('password')}</div>
                  <div className="text-xs text-muted">{t('changePasswordBtn')}</div>
                </div>
              </div>
              <Button variant="secondary" size="sm" onPress={() => setShowPassword(true)}>
                {t('change')}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ==================== Name modal ==================== */}
      <AppModal
        isOpen={showName}
        onOpenChange={setShowName}
        title={t('changeName')}
        size="sm"
        placement="bottom"
        footer={
          <>
            <Button variant="ghost" onPress={() => setShowName(false)}>{t('cancel')}</Button>
            <Button onPress={handleNameSave} isDisabled={!newName.trim()}>{t('save')}</Button>
          </>
        }
      >
        <TextField value={newName} onChange={setNewName} fullWidth isRequired>
          <Label>{t('name')}</Label>
          <Input placeholder={t('enterName')} />
        </TextField>
      </AppModal>

      {/* ==================== Password modal ==================== */}
      <AppModal
        isOpen={showPassword}
        onOpenChange={setShowPassword}
        title={t('changePassword')}
        placement="bottom"
        footer={
          <>
            <Button variant="ghost" onPress={() => setShowPassword(false)}>{t('cancel')}</Button>
            <Button onPress={handlePasswordChange} isPending={changing} isDisabled={changing}>{t('change')}</Button>
          </>
        }
      >
        <div className="space-y-4">
          {passError && (
            <div className="rounded-xl border border-danger/20 bg-danger-soft p-3 text-sm text-danger">{passError}</div>
          )}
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

      <ConfirmModal
        isOpen={confirmRemovePhoto}
        onCancel={() => setConfirmRemovePhoto(false)}
        onConfirm={handleRemovePhoto}
        title={t('removePhoto')}
        message={t('removePhoto') + '?'}
        confirmLabel={t('confirmDelete')}
        cancelLabel={t('cancel')}
      />
    </div>
  );
}
