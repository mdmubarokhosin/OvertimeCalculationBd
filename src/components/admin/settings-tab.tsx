'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Button,
  Card,
  CardContent,
  Chip,
  Disclosure,
  Input,
  Label,
  TextField,
  TextArea,
  toast,
} from '@heroui/react';
import {
  BellFill,
  BellSlash,
  Check,
  CloudArrowUpIn,
  Database,
  Gear,
  Globe,
  LogoGithub,
  Moon,
  Picture,
  Power,
  Sun,
  TrashBin,
  ArrowUpToLine as Upload,
} from '@gravity-ui/icons';
import type { SystemConfig, OvertimeEntry } from '@/lib/database-helpers';
import {
  updateSystemConfig,
  subscribeAppConfig,
  getAllUsers,
  getAdminOvertimeData,
  getPaymentStatuses,
  getCustomHolidays,
  getAppConfig,
  adminClearActivityLogs,
  adminClearRateHistory,
  restoreBackup,
  type BackupPayload,
} from '@/lib/database-helpers';
import { cn, resizeImage } from '@/lib/utils';
import { useI18n } from '@/lib/i18n';
import { uploadToGithub, uniqueFileName, testGithubConnection, normalizePath } from '@/lib/github';
import { IconSwitchRow } from '@/components/app/icon-switch';
import { ConfirmModal } from '@/components/app/app-modal';
import { useDarkMode } from '@/components/app/hooks';

interface SettingsTabProps {
  siteConfig: SystemConfig;
}

export function SettingsTab({ siteConfig }: SettingsTabProps) {
  const { t } = useI18n();
  const [dark, setDark] = useDarkMode();
  const fileRef = useRef<HTMLInputElement>(null);
  const restoreRef = useRef<HTMLInputElement>(null);

  // Site settings
  const [cfg, setCfg] = useState<SystemConfig>(siteConfig);
  const [savingSite, setSavingSite] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  // GitHub settings
  const [ghToken, setGhToken] = useState('');
  const [ghOwner, setGhOwner] = useState('');
  const [ghRepo, setGhRepo] = useState('');
  const [ghBranch, setGhBranch] = useState('main');
  const [ghPath, setGhPath] = useState('uploads');
  const [showToken, setShowToken] = useState(false);
  const [savingGithub, setSavingGithub] = useState(false);
  const [testingGithub, setTestingGithub] = useState(false);
  const [ghTestResult, setGhTestResult] = useState('');

  // Announcement
  const [announcementText, setAnnouncementText] = useState('');
  const [announcementOn, setAnnouncementOn] = useState(false);
  const [savingAnnouncement, setSavingAnnouncement] = useState(false);

  // Maintenance
  const [maintenanceOn, setMaintenanceOn] = useState(false);

  // Backup
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<BackupPayload | null>(null);
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);
  const [confirmClearRates, setConfirmClearRates] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional mirror of the live site config into editable local form state
    setCfg(siteConfig);
  }, [siteConfig]);

  // Keep token/owner/repo/branch/path in sync with the live config
  useEffect(() => {
    const unsub = subscribeAppConfig((c) => {
      setCfg((prev) => ({ ...prev, ...c }));
      setGhOwner((prevOwner) => prevOwner || c.githubOwner || '');
      setGhRepo((prevRepo) => prevRepo || c.githubRepo || '');
      setGhBranch((prevBranch) => (prevBranch === 'main' && c.githubBranch ? c.githubBranch : prevBranch));
      setGhPath((prevPath) => (prevPath === 'uploads' && c.githubPath ? c.githubPath : prevPath));
      setAnnouncementText(c.announcementText || '');
      setAnnouncementOn(c.announcementEnabled === 'true');
      setMaintenanceOn(c.maintenanceMode === 'true');
    });
    return () => unsub();
  }, []);

  // ==================== Site settings ====================
  const handleSaveSite = async () => {
    setSavingSite(true);
    try {
      await updateSystemConfig({
        siteTitle: (cfg.siteTitle || '').trim(),
        siteDescription: (cfg.siteDescription || '').trim(),
        siteFooter: (cfg.siteFooter || '').trim(),
        siteLogo: cfg.siteLogo || '',
      });
      toast.success(t('toastSiteSaved'));
    } catch {
      toast.danger(t('toastSiteSaveFailed'));
    }
    setSavingSite(false);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.danger(t('errLogoSize'));
      return;
    }
    if (!ghToken || !ghOwner.trim() || !ghRepo.trim()) {
      toast.warning(t('errGithubNotConfigured'));
      return;
    }
    setUploadingLogo(true);
    try {
      const dataUrl = await resizeImage(file, 256);
      const blob = await (await fetch(dataUrl)).blob();
      const filename = uniqueFileName('logo', blob.type.includes('png') ? 'png' : 'jpg');
      const result = await uploadToGithub(blob, filename, {
        githubToken: ghToken.trim(),
        githubOwner: ghOwner.trim(),
        githubRepo: ghRepo.trim(),
        githubBranch: ghBranch.trim() || 'main',
        githubPath: normalizePath(ghPath),
      });
      setCfg((prev) => ({ ...prev, siteLogo: result.url }));
      await updateSystemConfig({ siteLogo: result.url });
      toast.success(t('toastLogoUploaded'));
    } catch {
      toast.danger(t('toastGithubUploadFailed'));
    }
    setUploadingLogo(false);
  };

  // ==================== GitHub settings ====================
  const handleSaveGithub = async () => {
    setSavingGithub(true);
    try {
      await updateSystemConfig({
        githubToken: ghToken.trim(),
        githubOwner: ghOwner.trim(),
        githubRepo: ghRepo.trim(),
        githubBranch: ghBranch.trim() || 'main',
        githubPath: normalizePath(ghPath),
      });
      toast.success(t('toastGithubSaved'));
    } catch {
      toast.danger(t('toastGithubSaveFailed'));
    }
    setSavingGithub(false);
  };

  const handleTestGithub = async () => {
    setTestingGithub(true);
    setGhTestResult('');
    const result = await testGithubConnection({
      githubToken: ghToken.trim(),
      githubOwner: ghOwner.trim(),
      githubRepo: ghRepo.trim(),
      githubBranch: ghBranch.trim() || 'main',
      githubPath: normalizePath(ghPath),
    });
    setGhTestResult((result.ok ? '✓ ' : '✗ ') + result.message);
    if (result.ok) toast.success(t('githubTestOk'));
    else toast.danger(t('githubTestFail'));
    setTestingGithub(false);
  };

  // ==================== Announcement ====================
  const handleSaveAnnouncement = async () => {
    setSavingAnnouncement(true);
    try {
      await updateSystemConfig({
        announcementText: announcementText.trim(),
        announcementEnabled: String(announcementOn),
      });
      toast.success(t('announcementSaved'));
    } catch {
      toast.danger(t('announcementSaveFailed'));
    }
    setSavingAnnouncement(false);
  };

  const handleAnnouncementToggle = async (selected: boolean) => {
    setAnnouncementOn(selected);
    try {
      await updateSystemConfig({ announcementEnabled: String(selected) });
      toast.success(selected ? t('announcementShown') : t('announcementHidden'));
    } catch {
      setAnnouncementOn(!selected);
      toast.danger(t('announcementSaveFailed'));
    }
  };

  // ==================== Maintenance ====================
  const handleMaintenanceToggle = async (selected: boolean) => {
    setMaintenanceOn(selected);
    try {
      await updateSystemConfig({ maintenanceMode: String(selected) });
      toast.success(selected ? t('maintenanceOn') : t('maintenanceOff'));
    } catch {
      setMaintenanceOn(!selected);
      toast.danger(t('maintenanceSaveFailed'));
    }
  };

  // ==================== Backup / restore ====================
  const handleBackup = async () => {
    setBackingUp(true);
    try {
      const users = await getAllUsers();
      const overtime: Record<string, Record<string, OvertimeEntry[]>> = {};
      for (const u of users) {
        overtime[u.uid] = await getAdminOvertimeData(u.uid);
      }
      const payments = await getPaymentStatuses();
      const holidays = await getCustomHolidays();
      const config = await getAppConfig();
      const backup: BackupPayload = {
        exportedAt: new Date().toISOString(),
        app: 'Overtime Tracker BD',
        version: 2,
        users,
        overtime,
        payments,
        holidays,
        config,
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `overtime_backup_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      toast.success(t('toastBackupDownloaded'));
    } catch {
      toast.danger(t('toastBackupFailed'));
    }
    setBackingUp(false);
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const payload = JSON.parse(text) as BackupPayload;
      if (!payload || (!payload.users && !payload.overtime && !payload.holidays)) {
        toast.danger(t('toastInvalidBackup'));
        return;
      }
      setPendingRestore(payload);
    } catch {
      toast.danger(t('toastInvalidBackup'));
    }
  };

  const handleRestoreConfirm = async () => {
    const payload = pendingRestore;
    setPendingRestore(null);
    if (!payload) return;
    setRestoring(true);
    try {
      await restoreBackup(payload);
      toast.success(t('toastRestoreOk'));
    } catch {
      toast.danger(t('toastRestoreFailed'));
    }
    setRestoring(false);
  };

  const githubConfigured = !!(cfg.githubToken && cfg.githubOwner && cfg.githubRepo);

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      {/* ==================== Quick controls — animated icon switches ==================== */}
      <Card variant="secondary">
        <CardContent className="space-y-3 p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Gear className="size-4 text-accent" /> {t('iconSwitchesTitle')}
          </h3>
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
              icon={Power}
              iconClass="text-green-500"
              title={t('swMaintenance')}
              description={t('maintenanceDesc')}
              isSelected={maintenanceOn}
              onChange={handleMaintenanceToggle}
              offIcon={Power}
              onIcon={Check}
              selectedControlClass="bg-green-500/80"
            />
            <IconSwitchRow
              icon={BellFill}
              iconClass="text-purple-500"
              title={t('swAnnouncement')}
              description={t('announcementDesc')}
              isSelected={announcementOn}
              onChange={handleAnnouncementToggle}
              offIcon={BellSlash}
              onIcon={BellFill}
              selectedControlClass="bg-purple-500/80"
            />
          </div>
        </CardContent>
      </Card>

      {/* ==================== Announcement editor ==================== */}
      <Card variant="secondary">
        <CardContent className="space-y-3 p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <BellFill className="size-4 text-purple-500" /> {t('announcementTitle')}
          </h3>
          <p className="text-xs text-muted">{t('announcementDesc')}</p>
          <TextField value={announcementText} onChange={setAnnouncementText} fullWidth>
            <Label>{t('announcementTextLabel')}</Label>
            <TextArea rows={2} placeholder={t('maintenanceBanner')} />
          </TextField>
          <div className="flex items-center justify-between gap-2">
            <Chip size="sm" color={announcementOn ? 'success' : 'default'}>
              {announcementOn ? t('announcementShown') : t('announcementHidden')}
            </Chip>
            <Button onPress={handleSaveAnnouncement} isPending={savingAnnouncement} isDisabled={savingAnnouncement}>
              {t('save')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* ==================== Site settings ==================== */}
      <Card variant="secondary">
        <CardContent className="space-y-4 p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Globe className="size-4 text-accent" /> {t('websiteSettings')}
          </h3>

          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl bg-accent font-bold text-accent-foreground">
              {cfg.siteLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={cfg.siteLogo} alt="Logo" className="h-full w-full object-cover" />
              ) : (
                'OT'
              )}
            </div>
            <div className="flex-1">
              <Label className="mb-1.5 block">{t('websiteLogo')}</Label>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onPress={() => fileRef.current?.click()} isDisabled={uploadingLogo}>
                  {uploadingLogo ? <Upload className="size-4 animate-pulse" /> : <Picture className="size-4" />}
                  {uploadingLogo ? t('uploadingPhoto') : t('uploadLogo')}
                </Button>
                <input ref={fileRef} type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" disabled={uploadingLogo} />
                {cfg.siteLogo && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-danger"
                    onPress={async () => {
                      setCfg((prev) => ({ ...prev, siteLogo: '' }));
                      await updateSystemConfig({ siteLogo: '' });
                      toast.success(t('toastLogoRemoved'));
                    }}
                  >
                    {t('removeLogo')}
                  </Button>
                )}
              </div>
              <p className="mt-1 text-[10px] text-muted">{githubConfigured ? t('githubConfigured') : t('githubNotConfigured')}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField value={cfg.siteTitle || ''} onChange={(v) => setCfg((prev) => ({ ...prev, siteTitle: v }))}>
              <Label>{t('siteTitle')}</Label>
              <Input placeholder="Overtime Tracker BD" />
            </TextField>
            <TextField value={cfg.siteDescription || ''} onChange={(v) => setCfg((prev) => ({ ...prev, siteDescription: v }))}>
              <Label>{t('siteDesc')}</Label>
              <Input placeholder="Overtime calculation system" />
            </TextField>
          </div>
          <TextField value={cfg.siteFooter || ''} onChange={(v) => setCfg((prev) => ({ ...prev, siteFooter: v }))} fullWidth>
            <Label>{t('footerText')}</Label>
            <Input placeholder="Track your overtime accurately" />
          </TextField>
          <Button onPress={handleSaveSite} isPending={savingSite} isDisabled={savingSite}>
            <Gear className="size-4" /> {t('saveSiteSettings')}
          </Button>
        </CardContent>
      </Card>

      {/* ==================== GitHub settings — collapsible (Disclosure) ==================== */}
      <Disclosure className="overflow-hidden rounded-2xl bg-surface-secondary">
        <Disclosure.Heading>
          <Disclosure.Trigger className="flex w-full items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-surface-tertiary">
            <LogoGithub className="size-4 shrink-0 text-foreground" />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">{t('githubTitle')}</span>
              <span className="mt-0.5 block text-xs text-muted">{t('githubDesc')}</span>
            </span>
            <Chip size="sm" color={githubConfigured ? 'success' : 'default'}>
              {githubConfigured ? t('githubConfigured') : t('githubNotConfigured')}
            </Chip>
            <Disclosure.Indicator className="text-muted" />
          </Disclosure.Trigger>
        </Disclosure.Heading>
        <Disclosure.Content>
          <div className="space-y-4 border-t border-border px-4 py-4">
            <TextField value={ghToken} onChange={setGhToken} fullWidth>
              <Label>{t('githubToken')}</Label>
              <div className="relative">
                <Input type={showToken ? 'text' : 'password'} placeholder="github_pat_... / ghp_..." autoComplete="off" className="pr-14" />
                <button type="button" onClick={() => setShowToken((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted hover:text-foreground">
                  {showToken ? 'Hide' : 'Show'}
                </button>
              </div>
            </TextField>
            <p className="text-xs text-muted">{t('githubTokenHint')}</p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField value={ghOwner} onChange={setGhOwner}>
                <Label>{t('githubOwner')}</Label>
                <Input placeholder="mdmubarokhosin" autoComplete="off" />
              </TextField>
              <TextField value={ghRepo} onChange={setGhRepo}>
                <Label>{t('githubRepo')}</Label>
                <Input placeholder="overtime-images" autoComplete="off" />
              </TextField>
              <TextField value={ghBranch} onChange={setGhBranch}>
                <Label>{t('githubBranch')}</Label>
                <Input placeholder="main" />
              </TextField>
              <TextField value={ghPath} onChange={setGhPath}>
                <Label>{t('githubPath')}</Label>
                <Input placeholder="uploads" />
              </TextField>
            </div>
            <p className="text-xs text-muted">{t('githubPathHint')}</p>

            <div className="flex flex-wrap items-center gap-2">
              <Button onPress={handleSaveGithub} isPending={savingGithub} isDisabled={savingGithub}>
                {t('githubSave')}
              </Button>
              <Button variant="outline" onPress={handleTestGithub} isPending={testingGithub} isDisabled={testingGithub || !ghToken}>
                {testingGithub ? t('githubTesting') : t('githubTest')}
              </Button>
            </div>
            {ghTestResult && (
              <div className={cn('rounded-xl border p-3 text-sm', ghTestResult.startsWith('✓') ? 'border-success/30 bg-success-soft text-success-foreground' : 'border-danger/30 bg-danger-soft text-danger')}>
                {ghTestResult}
              </div>
            )}
          </div>
        </Disclosure.Content>
      </Disclosure>

      {/* ==================== Backup / restore ==================== */}
      <Card variant="secondary">
        <CardContent className="space-y-4 p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Database className="size-4 text-chart-2" /> {t('backupTitle')} / {t('restoreTitle')}
          </h3>
          <p className="text-xs text-muted">{t('backupDesc')}</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onPress={handleBackup} isPending={backingUp} isDisabled={backingUp}>
              <CloudArrowUpIn className="size-4" /> {backingUp ? t('backupInProgress') : t('downloadBackup')}
            </Button>
            <Button variant="outline" onPress={() => restoreRef.current?.click()} isDisabled={restoring}>
              <Upload className="size-4" /> {restoring ? t('restoring') : t('restoreChooseFile')}
            </Button>
            <input ref={restoreRef} type="file" accept="application/json" onChange={handleRestoreFile} className="hidden" disabled={restoring} />
          </div>
          <p className="text-xs text-muted">{t('restoreDesc')}</p>
        </CardContent>
      </Card>

      {/* ==================== Danger zone ==================== */}
      <Card variant="secondary" className="border-danger/30">
        <CardContent className="space-y-3 p-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-danger">{t('dangerZone')}</h3>
          <div className="flex flex-wrap gap-2">
            <Button variant="danger-soft" size="sm" onPress={() => setConfirmClearLogs(true)}>
              <TrashBin className="size-3.5" /> {t('deleteAll')} — {t('tabActivity')}
            </Button>
            <Button variant="danger-soft" size="sm" onPress={() => setConfirmClearRates(true)}>
              <TrashBin className="size-3.5" /> {t('rateHistory')}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Restore confirmation */}
      <ConfirmModal
        isOpen={!!pendingRestore}
        onCancel={() => setPendingRestore(null)}
        onConfirm={handleRestoreConfirm}
        title={t('restoreConfirmTitle')}
        message={t('restoreConfirmDesc')}
        confirmLabel={t('restoreBtn')}
        cancelLabel={t('cancel')}
      />
      <ConfirmModal
        isOpen={confirmClearLogs}
        onCancel={() => setConfirmClearLogs(false)}
        onConfirm={async () => {
          setConfirmClearLogs(false);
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
        isOpen={confirmClearRates}
        onCancel={() => setConfirmClearRates(false)}
        onConfirm={async () => {
          setConfirmClearRates(false);
          try {
            await adminClearRateHistory();
            toast.success(t('toastLogsCleared'));
          } catch {
            toast.danger(t('toastLogsClearFailed'));
          }
        }}
        title={t('clearAllTitle')}
        message={t('rateChangeHistory')}
        confirmLabel={t('yesClearAll')}
        cancelLabel={t('cancel')}
      />
    </div>
  );
}
