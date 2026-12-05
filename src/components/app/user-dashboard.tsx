'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Button,
  Card,
  CardContent,
  Chip,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownPopover,
  DropdownTrigger,
  Input,
  Label,
  TextArea,
  TextField,
  Tabs,
  toast,
} from '@heroui/react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowRotateRight,
  Bell,
  Calendar as CalendarIcon,
  Clock,
  Copy,
  ArrowDownToLine as Download,
  Ellipsis,
  FileCheck,
  Geo,
  Lock,
  Moon,
  Pencil,
  Plus,
  CircleQuestion,
  Sun,
  TrashBin,
  ArrowUpToLine as Upload,
  Xmark,
} from '@gravity-ui/icons';
import { Chart as ChartJS, ArcElement, Tooltip as ChartTooltip, Legend } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import type {
  UserProfile,
  OvertimeEntry,
  CustomHoliday,
  RateChangeLog,
  SystemConfig,
} from '@/lib/database-helpers';
import {
  addOvertimeEntry,
  updateOvertimeEntry,
  deleteOvertimeEntry,
  subscribeOvertimeEntries,
  getAllOvertimeEntries,
  subscribeCustomHolidays,
  getRateChangeHistory,
  logActivity,
} from '@/lib/database-helpers';
import {
  cn,
  getMonthName,
  getMonthNameOnly,
  formatDate,
  getDayName,
  getDayNames,
  isWeeklyHoliday,
  weeklyHolidayLabel,
  formatTaka,
  calcMonthSummaryWithHoliday,
  calcEntryMoneyWithHoliday,
  getWeekNumber,
  getTodayStr,
  getCycleCalendarDays,
  getCycleFetchMonthKeys,
  filterEntriesForCycle,
  getAbsentDaysForCycle,
  getCycleMonthKey,
  getCycleMonthName,
  shiftCycleMonth,
  getSpecialDayName,
  convertDigits,
  type CycleDay,
} from '@/lib/utils';
import { useI18n } from '@/lib/i18n';
import {
  generateMonthlyReportHTML,
  generateSalarySlipHTML,
  openPrintWindow,
  type ReportData,
} from '@/lib/report-generator';
import {
  saveOfflineAction,
  getOfflineQueue,
  removeOfflineAction as removeActionFromQueue,
  replaceOfflineAction as replaceActionInQueue,
  type OfflineAction,
} from '@/lib/offline-sync';
import { AppModal, ConfirmModal } from '@/components/app/app-modal';
import { useDarkMode } from '@/components/app/hooks';

ChartJS.register(ArcElement, ChartTooltip, Legend);

interface UserDashboardProps {
  user: { uid: string };
  profile: UserProfile;
  siteConfig: SystemConfig;
  isOnline: boolean;
  onLogout: () => void;
  onShowGuide: () => void;
}

export function UserDashboard({ user, profile, siteConfig, isOnline, onLogout, onShowGuide }: UserDashboardProps) {
  const { t, n, lang, setLang } = useI18n();
  const [dark, setDark] = useDarkMode();
  const cycleDay = profile.salaryCycleDay || 1;
  // Stable reference across re-renders so downstream useMemo/useCallback deps do not churn
  const weeklyHolidayDays = useMemo(
    () => (profile.weeklyHolidayDays && profile.weeklyHolidayDays.length > 0 ? profile.weeklyHolidayDays : [0]),
    [profile.weeklyHolidayDays]
  );
  const weeklyHolName = weeklyHolidayLabel(weeklyHolidayDays, lang);
  const hourlyRate = profile.hourlyRate || 0;
  const otRate = profile.otRate || 0;
  const mealBreakHours = profile.mealBreakHours ?? 1;

  const [currentMonth, setCurrentMonth] = useState(() => getCycleMonthKey(new Date(), cycleDay));
  const [firebaseEntries, setFirebaseEntries] = useState<OvertimeEntry[]>([]);
  const [allEntries, setAllEntries] = useState<OvertimeEntry[]>([]);
  const [customHolidays, setCustomHolidays] = useState<CustomHoliday[]>([]);
  const [pendingActions, setPendingActions] = useState<OfflineAction[]>(() => getOfflineQueue());
  const [loading, setLoading] = useState(true);
  const [analysisTab, setAnalysisTab] = useState('chart');
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  // Add/Edit modal state
  const [showAdd, setShowAdd] = useState(false);
  const [editEntry, setEditEntry] = useState<OvertimeEntry | null>(null);
  const [selectedDate, setSelectedDate] = useState(getTodayStr());
  const [otHours, setOtHours] = useState(0);
  const [shiftHours, setShiftHours] = useState(profile.dutyHours || 8);
  const [note, setNote] = useState('');
  const [shiftStart, setShiftStart] = useState(profile.dutyStartTime || '09:00');
  const [shiftEnd, setShiftEnd] = useState('');
  const [saving, setSaving] = useState(false);

  // Copy / Bulk / Import / Rate-history modals
  const [showCopy, setShowCopy] = useState(false);
  const [copyTargetDate, setCopyTargetDate] = useState('');
  const [showBulk, setShowBulk] = useState(false);
  const [bulkStartDate, setBulkStartDate] = useState('');
  const [bulkEndDate, setBulkEndDate] = useState('');
  const [bulkOtHours, setBulkOtHours] = useState(0);
  const [bulkShiftHours, setBulkShiftHours] = useState(profile.dutyHours || 8);
  const [bulkNote, setBulkNote] = useState('');
  const [bulkSkipHolidays, setBulkSkipHolidays] = useState(true);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState('');
  const [rateHistory, setRateHistory] = useState<RateChangeLog[]>([]);
  const [showRateHistory, setShowRateHistory] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{ message: string; onConfirm: () => void } | null>(null);

  const monthLocked = (profile.lockedMonths || []).includes(currentMonth);
  const todayStr = getTodayStr();

  // ---------- Data subscriptions ----------
  useEffect(() => {
    const fetchKeys = getCycleFetchMonthKeys(currentMonth, cycleDay);
    const unsubs = fetchKeys.map((mk) =>
      subscribeOvertimeEntries(user.uid, mk, (subs) => {
        setFirebaseEntries((prev) => {
          const others = prev.filter((e) => !e.date.startsWith(mk));
          return [...others, ...subs].sort((a, b) => a.date.localeCompare(b.date));
        });
        setLoading(false);
      })
    );
    return () => unsubs.forEach((u) => u());
  }, [user.uid, currentMonth, cycleDay]);

  useEffect(() => {
    getAllOvertimeEntries(user.uid)
      .then(setAllEntries)
      .catch(() => {});
    const unsub = subscribeCustomHolidays(setCustomHolidays);
    const interval = setInterval(() => setPendingActions(getOfflineQueue()), 2000);
    return () => {
      unsub();
      clearInterval(interval);
    };
  }, [user.uid]);

  const refreshAllEntries = useCallback(async () => {
    try {
      const all = await getAllOvertimeEntries(user.uid);
      setAllEntries(all);
    } catch {
      /* offline — keep cached */
    }
  }, [user.uid]);

  // Merged entries: Firebase + pending offline actions (cycle filtered)
  const entries = useMemo(() => {
    let result = [...firebaseEntries];
    for (const action of pendingActions) {
      if (action.type === 'add' && action.entryData) {
        if (!result.find((e) => e.date === action.entryData!.date)) {
          result.push({
            id: 'offline-' + action.id,
            date: action.entryData.date,
            overtimeHours: action.entryData.overtimeHours,
            shiftHours: action.entryData.shiftHours,
            note: action.entryData.note,
            createdAt: action.timestamp,
          });
        }
      } else if (action.type === 'update' && action.entryId && action.updateData) {
        const idx = result.findIndex((e) => e.id === action.entryId || e.id === 'offline-' + action.entryId);
        if (idx >= 0) result[idx] = { ...result[idx], ...action.updateData };
      } else if (action.type === 'delete' && action.entryId) {
        result = result.filter((e) => e.id !== action.entryId && e.id !== 'offline-' + action.entryId);
      }
    }
    result = filterEntriesForCycle(result, currentMonth, cycleDay);
    return [...result].sort((a, b) => a.date.localeCompare(b.date));
  }, [firebaseEntries, pendingActions, currentMonth, cycleDay]);

  const summary = useMemo(
    () => calcMonthSummaryWithHoliday(entries, hourlyRate, otRate, customHolidays, weeklyHolidayDays),
    [entries, hourlyRate, otRate, customHolidays, weeklyHolidayDays]
  );

  const absentDays = useMemo(
    () => getAbsentDaysForCycle(entries, currentMonth, cycleDay, weeklyHolidayDays),
    [entries, currentMonth, cycleDay, weeklyHolidayDays]
  );

  const calendarDays: (CycleDay | null)[] = useMemo(
    () => getCycleCalendarDays(currentMonth, cycleDay, lang),
    [currentMonth, cycleDay, lang]
  );

  // ---------- Analysis data ----------
  const weeklyData = useMemo(() => {
    const weeks: Record<number, { ot: number; shift: number; money: number }> = {};
    for (const e of entries) {
      const w = getWeekNumber(e.date);
      if (!weeks[w]) weeks[w] = { ot: 0, shift: 0, money: 0 };
      const m = calcEntryMoneyWithHoliday(e, hourlyRate, otRate, customHolidays, weeklyHolidayDays);
      weeks[w].ot += e.overtimeHours;
      weeks[w].shift += e.shiftHours;
      weeks[w].money += m.total;
    }
    return Object.entries(weeks).map(([w, d]) => ({ week: Number(w), ...d })).sort((a, b) => a.week - b.week);
  }, [entries, hourlyRate, otRate, customHolidays, weeklyHolidayDays]);

  const comparisonData = useMemo(() => {
    const [y, m] = currentMonth.split('-').map(Number);
    const months: { key: string; ot: number; money: number }[] = [];
    for (let i = 2; i >= 0; i--) {
      const d = new Date(y, m - 1 - i, 1);
      const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const me = allEntries.filter((e) => e.date.startsWith(mk));
      let ot = 0, money = 0;
      for (const e of me) {
        ot += e.overtimeHours;
        money += calcEntryMoneyWithHoliday(e, hourlyRate, otRate, customHolidays, weeklyHolidayDays).total;
      }
      months.push({ key: mk, ot, money });
    }
    return months;
  }, [currentMonth, allEntries, hourlyRate, otRate, customHolidays, weeklyHolidayDays]);

  const yearlyData = useMemo(() => {
    const months: { key: string; ot: number; money: number }[] = [];
    for (let m = 1; m <= 12; m++) {
      const mk = `${selectedYear}-${String(m).padStart(2, '0')}`;
      const me = allEntries.filter((e) => e.date.startsWith(mk));
      let ot = 0, money = 0;
      for (const e of me) {
        ot += e.overtimeHours;
        money += calcEntryMoneyWithHoliday(e, hourlyRate, otRate, customHolidays, weeklyHolidayDays).total;
      }
      months.push({ key: mk, ot, money });
    }
    return months;
  }, [selectedYear, allEntries, hourlyRate, otRate, customHolidays, weeklyHolidayDays]);

  // ---------- Shift time helper (Feature #20) ----------
  const handleShiftTimeChange = useCallback(
    (start: string, end: string) => {
      setShiftStart(start);
      setShiftEnd(end);
      if (start && end) {
        const [sh, sm] = start.split(':').map(Number);
        const [eh, em] = end.split(':').map(Number);
        let d = eh * 60 + em - (sh * 60 + sm);
        if (d < 0) d += 24 * 60;
        const totalHours = d / 60;
        const effectiveHours = totalHours > mealBreakHours ? Math.round((totalHours - mealBreakHours) * 10) / 10 : Math.round(totalHours * 10) / 10;
        setShiftHours(effectiveHours);
      }
    },
    [mealBreakHours]
  );

  // ---------- Entry CRUD (online + offline queue) ----------
  const openAdd = (date: string) => {
    const existing = entries.find((e) => e.date === date);
    if (existing) {
      setEditEntry(existing);
      setSelectedDate(existing.date);
      setOtHours(existing.overtimeHours);
      setShiftHours(existing.shiftHours);
      setNote(existing.note || '');
      setShiftStart(existing.shiftStart || profile.dutyStartTime || '09:00');
      setShiftEnd(existing.shiftEnd || '');
    } else {
      setEditEntry(null);
      setSelectedDate(date);
      setOtHours(0);
      setShiftHours(profile.dutyHours || 8);
      setNote('');
      setShiftStart(profile.dutyStartTime || '09:00');
      setShiftEnd('');
    }
    setShowAdd(true);
  };

  const saveEntry = async () => {
    if (!selectedDate) {
      toast.warning(t('toastSelectDate'));
      return;
    }
    setSaving(true);
    try {
      if (editEntry) {
        if (editEntry.id.startsWith('offline-')) {
          const realId = editEntry.id.replace('offline-', '');
          replaceActionInQueue(realId, {
            id: realId,
            uid: user.uid,
            type: 'update',
            monthKey: editEntry.date.substring(0, 7),
            entryId: realId,
            updateData: { overtimeHours: otHours, shiftHours, note },
            timestamp: new Date().toISOString(),
          });
          setPendingActions(getOfflineQueue());
          toast.success(t('toastSavedOffline'));
        } else if (!isOnline) {
          saveOfflineAction({
            id: 'local-' + Date.now().toString(36),
            uid: user.uid,
            type: 'update',
            monthKey: editEntry.date.substring(0, 7),
            entryId: editEntry.id,
            updateData: { overtimeHours: otHours, shiftHours, note },
            timestamp: new Date().toISOString(),
          });
          setPendingActions(getOfflineQueue());
          toast.success(t('toastSavedOffline'));
        } else {
          const mk = editEntry.date.substring(0, 7);
          await updateOvertimeEntry(user.uid, mk, editEntry.id, {
            overtimeHours: otHours, shiftHours, note, shiftStart, shiftEnd,
          });
          await logActivity({
            uid: user.uid,
            userName: profile.displayName,
            action: 'edit_entry',
            details: t('logEntryUpdate', { date: selectedDate, ot: convertDigits(otHours, lang), sh: convertDigits(shiftHours, lang) }),
            timestamp: new Date().toISOString(),
            monthKey: mk,
          });
          toast.success(t('toastEntryUpdated'));
        }
      } else {
        const existsOffline = pendingActions.some((a) => a.type === 'add' && a.entryData?.date === selectedDate);
        if (!isOnline || existsOffline) {
          saveOfflineAction({
            id: 'local-' + Date.now().toString(36),
            uid: user.uid,
            type: 'add',
            monthKey: selectedDate.substring(0, 7),
            entryData: { date: selectedDate, overtimeHours: otHours, shiftHours, note },
            timestamp: new Date().toISOString(),
          });
          setPendingActions(getOfflineQueue());
          toast.success(t('toastSavedOffline'));
        } else {
          await addOvertimeEntry(user.uid, { date: selectedDate, overtimeHours: otHours, shiftHours, note, shiftStart, shiftEnd });
          await logActivity({
            uid: user.uid,
            userName: profile.displayName,
            action: 'add_entry',
            details: t('logNewEntry', { date: selectedDate, ot: convertDigits(otHours, lang), sh: convertDigits(shiftHours, lang) }),
            timestamp: new Date().toISOString(),
            monthKey: selectedDate.substring(0, 7),
          });
          toast.success(t('toastEntryAdded'));
        }
      }
      setShowAdd(false);
      refreshAllEntries();
    } catch {
      toast.danger(t('toastSaveFailed'));
    }
    setSaving(false);
  };

  const handleDeleteEntry = (entry: OvertimeEntry) => {
    setConfirmAction({
      message: t('deleteEntryConfirm'),
      onConfirm: async () => {
        try {
          if (entry.id.startsWith('offline-')) {
            removeActionFromQueue(entry.id.replace('offline-', ''));
            setPendingActions(getOfflineQueue());
            toast.success(t('toastDeletedOffline'));
          } else if (!isOnline) {
            saveOfflineAction({
              id: 'local-' + Date.now().toString(36),
              uid: user.uid,
              type: 'delete',
              monthKey: entry.date.substring(0, 7),
              entryId: entry.id,
              timestamp: new Date().toISOString(),
            });
            setPendingActions(getOfflineQueue());
            toast.success(t('toastDeletedOffline'));
          } else {
            await deleteOvertimeEntry(user.uid, entry.date.substring(0, 7), entry.id);
            await logActivity({
              uid: user.uid,
              userName: profile.displayName,
              action: 'delete_entry',
              details: t('logEntryDeleted', { date: entry.date }),
              timestamp: new Date().toISOString(),
              monthKey: entry.date.substring(0, 7),
            });
            toast.success(t('toastEntryDeleted'));
          }
          setShowAdd(false);
          refreshAllEntries();
        } catch {
          toast.danger(t('toastDeleteFailed'));
        }
        setConfirmAction(null);
      },
    });
  };

  const handleCopyEntry = async () => {
    if (!editEntry || !copyTargetDate) return;
    if (entries.some((e) => e.date === copyTargetDate)) {
      toast.warning(t('toastDateHasEntry'));
      return;
    }
    try {
      if (!isOnline) {
        saveOfflineAction({
          id: 'local-' + Date.now().toString(36),
          uid: user.uid,
          type: 'add',
          monthKey: copyTargetDate.substring(0, 7),
          entryData: {
            date: copyTargetDate,
            overtimeHours: editEntry.overtimeHours,
            shiftHours: editEntry.shiftHours,
            note: editEntry.note,
          },
          timestamp: new Date().toISOString(),
        });
        setPendingActions(getOfflineQueue());
        toast.success(t('toastCopiedOffline'));
      } else {
        await addOvertimeEntry(user.uid, {
          date: copyTargetDate,
          overtimeHours: editEntry.overtimeHours,
          shiftHours: editEntry.shiftHours,
          note: editEntry.note,
          shiftStart: editEntry.shiftStart,
          shiftEnd: editEntry.shiftEnd,
        });
        toast.success(t('toastEntryCopied'));
      }
      setShowCopy(false);
      refreshAllEntries();
    } catch {
      toast.danger(t('toastCopyFailed'));
    }
  };

  const handleBulkAdd = async () => {
    if (!bulkStartDate || !bulkEndDate || bulkStartDate > bulkEndDate) {
      toast.warning(t('toastSelectDate'));
      return;
    }
    setBulkLoading(true);
    let added = 0;
    try {
      const cur = new Date(bulkStartDate);
      const endD = new Date(bulkEndDate);
      while (cur <= endD) {
        const ds = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
        const skip = bulkSkipHolidays && (isWeeklyHoliday(ds, weeklyHolidayDays) || customHolidays.some((h) => h.date === ds));
        if (!skip && !entries.some((e) => e.date === ds) && !(profile.lockedMonths || []).includes(ds.substring(0, 7))) {
          if (!isOnline) {
            saveOfflineAction({
              id: 'local-' + Date.now().toString(36) + '-' + added,
              uid: user.uid,
              type: 'add',
              monthKey: ds.substring(0, 7),
              entryData: { date: ds, overtimeHours: bulkOtHours, shiftHours: bulkShiftHours, note: bulkNote },
              timestamp: new Date().toISOString(),
            });
          } else {
            await addOvertimeEntry(user.uid, { date: ds, overtimeHours: bulkOtHours, shiftHours: bulkShiftHours, note: bulkNote });
          }
          added++;
        }
        cur.setDate(cur.getDate() + 1);
      }
      if (!isOnline) setPendingActions(getOfflineQueue());
      if (added > 0) {
        await logActivity({
          uid: user.uid,
          userName: profile.displayName,
          action: 'add_entry',
          details: t('logBulkEntry', { n: n(added), a: bulkStartDate, b: bulkEndDate }),
          timestamp: new Date().toISOString(),
          monthKey: bulkStartDate.substring(0, 7),
        });
      }
      toast.success(t('toastBulkAdded', { n: n(added) }));
      setShowBulk(false);
      refreshAllEntries();
    } catch {
      toast.danger(t('toastBulkFailed'));
    }
    setBulkLoading(false);
  };

  // ---------- CSV import / export ----------
  const parseCsvLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { inQ = !inQ; }
      else if (ch === ',' && !inQ) { out.push(cur.trim()); cur = ''; }
      else cur += ch;
    }
    out.push(cur.trim());
    return out;
  };

  const handleImport = async () => {
    const lines = importText.trim().split('\n').filter((l) => l.trim() && !l.startsWith(t('csvDate')));
    if (lines.length === 0) {
      toast.warning(t('toastPasteCSV'));
      return;
    }
    let imported = 0;
    let skipped = 0;
    try {
      for (const line of lines) {
        const parts = parseCsvLine(line);
        const date = parts[0]?.trim();
        const ot = parseFloat(parts[1]) || 0;
        const sh = parseFloat(parts[2]) || 0;
        const noteI = parts.slice(3).join(',').replace(/^"|"$/g, '');
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { skipped++; continue; }
        if (entries.some((e) => e.date === date)) { skipped++; continue; }
        if (!isOnline) {
          saveOfflineAction({
            id: 'local-' + Date.now().toString(36) + '-' + imported,
            uid: user.uid,
            type: 'add',
            monthKey: date.substring(0, 7),
            entryData: { date, overtimeHours: ot, shiftHours: sh, note: noteI },
            timestamp: new Date().toISOString(),
          });
        } else {
          await addOvertimeEntry(user.uid, { date, overtimeHours: ot, shiftHours: sh, note: noteI });
        }
        imported++;
      }
      if (!isOnline) setPendingActions(getOfflineQueue());
      toast.success(t('toastImportedSkipped', { n: n(imported), m: n(skipped) }));
      setShowImport(false);
      setImportText('');
      refreshAllEntries();
    } catch {
      toast.danger(t('toastSaveFailed'));
    }
  };

  const exportCSV = () => {
    const header = `${t('csvDate')},${t('csvDay')},${t('csvOTHours')},${t('csvShiftHours')},${t('csvOTMoney')},${t('csvShiftMoney')},${t('csvTotalMoney')},${t('csvNote')}`;
    const rows = entries.map((e) => {
      const m = calcEntryMoneyWithHoliday(e, hourlyRate, otRate, customHolidays, weeklyHolidayDays);
      return `${e.date},${getDayName(e.date, lang)},${e.overtimeHours},${e.shiftHours},${m.otMoney.toFixed(2)},${m.shiftMoney.toFixed(2)},${m.total.toFixed(2)},"${(e.note || '').replace(/"/g, '""')}"`;
    });
    const blob = new Blob(['\ufeff' + header + '\n' + rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `overtime_${currentMonth}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    toast.success(t('toastCSVDownloaded'));
  };

  const exportExcel = async () => {
    try {
      const XLSX = await import('xlsx');
      const rows = entries.map((e) => {
        const m = calcEntryMoneyWithHoliday(e, hourlyRate, otRate, customHolidays, weeklyHolidayDays);
        return {
          [t('csvDate')]: e.date,
          [t('csvDay')]: getDayName(e.date, lang),
          [t('csvOTHours')]: e.overtimeHours,
          [t('csvShiftHours')]: e.shiftHours,
          [t('csvOTMoney')]: m.otMoney.toFixed(2),
          [t('csvShiftMoney')]: m.shiftMoney.toFixed(2),
          [t('csvTotalMoney')]: m.total.toFixed(2),
          [t('csvNote')]: e.note || '',
        };
      });
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Overtime');
      XLSX.writeFile(wb, `overtime_${currentMonth}.xlsx`);
      toast.success(t('toastExcelDownloaded'));
    } catch {
      toast.danger(t('toastExcelFailed'));
    }
  };

  const buildReportData = (): ReportData => ({
    displayName: profile.displayName,
    email: profile.email,
    monthKey: currentMonth,
    hourlyRate,
    otRate,
    entries,
    holidays: customHolidays,
    weeklyHolidayDays,
  });

  const generateReport = () => {
    if (entries.length === 0) {
      toast.warning(t('noEntriesMonth'));
      return;
    }
    openPrintWindow(generateMonthlyReportHTML(buildReportData(), lang));
  };

  const generateSlip = () => {
    if (entries.length === 0) {
      toast.warning(t('noEntriesMonth'));
      return;
    }
    openPrintWindow(generateSalarySlipHTML(buildReportData(), lang));
  };

  const openRateHistory = async () => {
    setShowRateHistory(true);
    try {
      const history = await getRateChangeHistory(user.uid);
      setRateHistory(history);
    } catch {
      toast.danger(t('toastHistoryFailed'));
    }
  };

  // ---------- Derived UI data ----------
  const chartData = useMemo(() => {
    if (entries.length === 0) return null;
    const holidayEntries = entries.filter((e) => isWeeklyHoliday(e.date, weeklyHolidayDays) || customHolidays.some((h) => h.date === e.date));
    const normalEntries = entries.filter((e) => !isWeeklyHoliday(e.date, weeklyHolidayDays) && !customHolidays.some((h) => h.date === e.date));
    return {
      labels: [weeklyHolName + ' (x2)', t('overtime'), t('shift')],
      datasets: [
        {
          data: [
            holidayEntries.reduce((s, e) => s + e.overtimeHours + e.shiftHours, 0),
            normalEntries.reduce((s, e) => s + e.overtimeHours, 0),
            normalEntries.reduce((s, e) => s + e.shiftHours, 0),
          ],
          // Aurora Indigo palette: warning amber (holiday), primary indigo (OT), success green (shift)
          backgroundColor: ['#D97706', dark ? '#6366F1' : '#4F46E5', '#16A34A'],
          borderWidth: 0,
        },
      ],
    };
  }, [entries, weeklyHolidayDays, customHolidays, t, weeklyHolName, dark]);

  const monthLabel = getCycleMonthName(currentMonth, cycleDay, lang);
  const dayNames = getDayNames(lang);
  const announcement = siteConfig.announcementEnabled === 'true' && siteConfig.announcementText ? siteConfig.announcementText : '';
  const yearOptions = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i);

  const statCards = [
    { label: t('totalSalary'), value: formatTaka(summary.totalSalary, lang), cls: 'text-accent' },
    { label: t('totalOvertime'), value: `${n(summary.totalOT.toFixed(1))} ${t('hour')}`, cls: 'text-chart-2' },
    { label: t('totalShift'), value: `${n(summary.totalShift.toFixed(1))} ${t('hour')}`, cls: 'text-success' },
    { label: t('entries'), value: n(entries.length), cls: 'text-foreground' },
  ];

  return (
    <div className="min-h-screen bg-background pb-28">
      {/* ==================== Header ==================== */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface safe-area-top">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg gradient-brand text-sm font-bold text-accent-foreground shadow-glow">
            {siteConfig.siteLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={siteConfig.siteLogo} alt="" className="h-full w-full object-cover" />
            ) : (
              'OT'
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-foreground">{siteConfig.siteTitle || 'Overtime Tracker BD'}</div>
            <div className="truncate text-[10px] text-muted">{profile.displayName}</div>
          </div>
          <span
            className={cn('h-2.5 w-2.5 rounded-full', isOnline ? 'bg-success' : 'bg-warning')}
            title={isOnline ? 'Online' : t('offlineBanner')}
            aria-label={isOnline ? 'online' : 'offline'}
          />
          <Dropdown>
            <DropdownTrigger>
              <span
                role="button"
                tabIndex={0}
                aria-label={t('actions')}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-secondary hover:text-foreground"
              >
                <Ellipsis className="size-4" />
              </span>
            </DropdownTrigger>
            <DropdownPopover placement="bottom end">
            <DropdownMenu>
              <DropdownItem key="guide" onPress={onShowGuide}>
                <span className="flex items-center gap-2"><CircleQuestion className="size-4" /> {t('userGuide')}</span>
              </DropdownItem>
              <DropdownItem key="history" onPress={openRateHistory}>
                <span className="flex items-center gap-2"><Clock className="size-4" /> {t('rateHistory')}</span>
              </DropdownItem>
              <DropdownItem key="lang" onPress={() => setLang(lang === 'en' ? 'bn' : 'en')}>
                <span className="flex items-center gap-2"><Geo className="size-4" /> {lang === 'en' ? 'বাংলা' : 'English'}</span>
              </DropdownItem>
              <DropdownItem key="dark" onPress={() => setDark(!dark)}>
                <span className="flex items-center gap-2">{dark ? <Sun className="size-4" /> : <Moon className="size-4" />} {dark ? t('lightMode') : t('darkMode')}</span>
              </DropdownItem>
              <DropdownItem key="logout" className="text-danger" onPress={onLogout}>
                <span className="flex items-center gap-2"><Xmark className="size-4" /> {t('logout')}</span>
              </DropdownItem>
            </DropdownMenu>
            </DropdownPopover>
          </Dropdown>
        </div>
      </header>

      {/* Announcement banner */}
      {announcement && (
        <div className="mx-auto max-w-7xl px-4 pt-3">
          <div className="flex items-center gap-2 rounded-xl border border-warning/30 bg-warning-soft px-3 py-2 text-xs text-warning-foreground">
            <Bell className="size-4 shrink-0" />
            <span className="min-w-0">{announcement}</span>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-7xl space-y-4 px-4 py-4">
        {/* ==================== Month navigation ==================== */}
        <Card variant="secondary">
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                isIconOnly
                size="sm"
                aria-label={t('prevMonth')}
                onPress={() => setCurrentMonth(shiftCycleMonth(currentMonth, cycleDay, -1))}
              >
                <ArrowLeft className="size-4" />
              </Button>
              <div className="min-w-0 flex-1 text-center">
                {/* FULL month name — never truncated, on every screen size */}
                <div className="month-name-full text-center text-base font-bold text-foreground sm:text-lg" title={monthLabel}>
                  {monthLabel}
                </div>
                {cycleDay > 1 && (
                  <div className="month-name-full text-center text-[10px] text-muted">{t('cycle')} · {getMonthName(currentMonth, lang)}</div>
                )}
              </div>
              <Button
                variant="outline"
                isIconOnly
                size="sm"
                aria-label="today"
                onPress={() => setCurrentMonth(getCycleMonthKey(new Date(), cycleDay))}
              >
                <ArrowRotateRight className="size-4" />
              </Button>
              <Button
                variant="outline"
                isIconOnly
                size="sm"
                aria-label="next"
                onPress={() => setCurrentMonth(shiftCycleMonth(currentMonth, cycleDay, 1))}
              >
                <ArrowRight className="size-4" />
              </Button>
            </div>
            {monthLocked && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs text-warning-foreground">
                <Lock className="size-4 shrink-0" />
                {t('monthLockedBanner')}
              </div>
            )}
          </CardContent>
        </Card>

        {/* ==================== Summary stats ==================== */}
        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          {statCards.map((s) => (
            <Card key={s.label} variant="secondary">
              <CardContent className="p-3 sm:p-4">
                <div className="text-[10px] text-muted sm:text-xs">{s.label}</div>
                <div className={cn('mt-1 truncate text-sm font-bold sm:text-xl', s.cls)}>{s.value}</div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* ==================== Calendar ==================== */}
        <Card variant="secondary">
          <CardContent className="p-2 sm:p-4">
            <div className="mb-2 grid grid-cols-7 gap-1">
              {dayNames.map((d) => (
                <div key={d} className="truncate text-center text-[10px] font-medium text-muted sm:text-xs" title={d}>
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {calendarDays.map((cd, idx) => {
                if (!cd) return <div key={`empty-${idx}`} className="cal-cell" />;
                const entry = entries.find((e) => e.date === cd.date);
                const isHol = isWeeklyHoliday(cd.date, weeklyHolidayDays);
                const holiday = customHolidays.find((h) => h.date === cd.date);
                const isToday = cd.date === todayStr;
                return (
                  <button
                    key={cd.date}
                    type="button"
                    onClick={() => !monthLocked && openAdd(cd.date)}
                    disabled={monthLocked}
                    className={cn(
                      'cal-cell relative flex flex-col items-center justify-center rounded-lg border p-1 text-center',
                      entry
                        ? 'border-accent/40 bg-accent-soft text-accent-foreground'
                        : isHol
                          ? 'border-warning/30 bg-warning-soft/50 text-warning-foreground'
                          : holiday
                            ? 'border-chart-4/40 bg-chart-4/10 text-foreground'
                            : 'border-border bg-surface text-foreground hover:bg-surface-secondary',
                      isToday && 'ring-2 ring-accent'
                    )}
                    aria-label={`${cd.date}${entry ? ' ' + t('edit') : ' ' + t('add')}`}
                  >
                    <span className="text-[11px] font-semibold sm:text-sm">
                      {convertDigits(cd.day, lang)}
                    </span>
                    {cd.monthLabel && (
                      <span className="w-full truncate px-0.5 text-[8px] leading-tight text-muted sm:text-[10px]" title={cd.monthLabel}>
                        {cd.monthLabel}
                      </span>
                    )}
                    {entry && (
                      <span className="text-[8px] font-medium leading-tight sm:text-[10px]">
                        +{convertDigits(entry.overtimeHours, lang)}{t('hour')}
                      </span>
                    )}
                    {holiday && (
                      <span className="absolute left-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-chart-4" title={holiday.name} />
                    )}
                    {isHol && !holiday && (
                      <span className="absolute left-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-warning" title={weeklyHolName} />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-muted">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-accent" /> {t('overtime')}</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-warning" /> {weeklyHolName} (×2)</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-chart-4" /> {t('holiday')}</span>
            </div>
          </CardContent>
        </Card>

        {/* ==================== Quick actions ==================== */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          <Button variant="primary" onPress={() => openAdd(todayStr)} isDisabled={monthLocked} className="gradient-brand shadow-md shadow-accent/25">
            <Plus className="size-4" /> {t('newEntry')}
          </Button>
          <Button variant="secondary" onPress={() => setShowBulk(true)} isDisabled={monthLocked}>
            <CalendarIcon className="size-4" /> {t('bulkEntry')}
          </Button>
          <Button variant="secondary" onPress={() => setShowImport(true)} isDisabled={monthLocked}>
            <Upload className="size-4" /> {t('csvImport')}
          </Button>
          <Button variant="secondary" onPress={exportExcel}>
            <Download className="size-4" /> {t('excelDownload')}
          </Button>
        </div>

        {/* ==================== Analysis tabs ==================== */}
        <Card variant="secondary">
          <CardContent className="p-2 sm:p-4">
            <Tabs selectedKey={analysisTab} onSelectionChange={(k) => setAnalysisTab(String(k))}>
              <Tabs.List aria-label={t('tabChart')} className="w-full">
                <Tabs.Tab id="chart">{t('tabChart')}</Tabs.Tab>
                <Tabs.Tab id="comparison">{t('tabComparison')}</Tabs.Tab>
                <Tabs.Tab id="weekly">{t('tabWeekly')}</Tabs.Tab>
                <Tabs.Tab id="absent">{t('tabAbsent')}</Tabs.Tab>
                <Tabs.Tab id="yearly">{t('tabYearly')}</Tabs.Tab>
              </Tabs.List>
              <Tabs.Panel id="chart">
                <div className="p-2 sm:p-4">
                  {chartData ? (
                    <div className="mx-auto max-w-sm">
                      <Doughnut
                        data={chartData}
                        options={{
                          responsive: true,
                          maintainAspectRatio: true,
                          plugins: {
                            // Aurora Indigo palette: zinc-50 (dark) / zinc-900 (light)
                            legend: { position: 'bottom', labels: { color: dark ? '#FAFAFA' : '#18181B' } },
                          },
                        }}
                      />
                    </div>
                  ) : (
                    <p className="py-8 text-center text-sm text-muted">{t('noEntriesMonth')}</p>
                  )}
                </div>
              </Tabs.Panel>
              <Tabs.Panel id="comparison">
                <div className="space-y-2 p-2 sm:p-4">
                  {comparisonData.map((m) => (
                    <div key={m.key} className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2.5">
                      <span className="month-name-full text-sm font-medium">{getMonthNameOnly(m.key, lang)}</span>
                      <span className="text-xs text-muted">{n(m.ot.toFixed(1))} {t('hour')} · {formatTaka(m.money, lang)}</span>
                    </div>
                  ))}
                </div>
              </Tabs.Panel>
              <Tabs.Panel id="weekly">
                <div className="space-y-2 p-2 sm:p-4">
                  {weeklyData.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted">{t('noEntriesMonth')}</p>
                  ) : (
                    weeklyData.map((w) => (
                      <div key={w.week} className="flex flex-wrap items-center justify-between gap-1 rounded-xl border border-border bg-surface px-3 py-2.5">
                        <span className="text-sm font-medium">{t('week', { n: n(w.week) })}</span>
                        <span className="text-xs text-muted">
                          OT {n(w.ot.toFixed(1))}{t('hour')} · {t('shift')} {n(w.shift.toFixed(1))}{t('hour')} · {formatTaka(w.money, lang)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </Tabs.Panel>
              <Tabs.Panel id="absent">
                <div className="p-2 sm:p-4">
                  <p className="mb-2 text-xs text-muted">
                    {t('absentDaysCount', { n: n(absentDays.length) })} {t('exceptWeekly', { name: weeklyHolName })}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {absentDays.length === 0 ? (
                      <span className="text-sm text-success">{t('workedAllDays')}</span>
                    ) : (
                      absentDays.map((d) => (
                        <Chip key={d} size="sm" color="warning">
                          {formatDate(d, lang)}
                        </Chip>
                      ))
                    )}
                  </div>
                </div>
              </Tabs.Panel>
              <Tabs.Panel id="yearly">
                <div className="p-2 sm:p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <Label className="text-xs">{t('year')}</Label>
                    <select
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                      className="rounded-lg border border-border bg-surface px-2 py-1.5 text-sm text-foreground"
                      aria-label={t('year')}
                    >
                      {yearOptions.map((y) => (
                        <option key={y} value={y}>{convertDigits(y, lang)}</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {yearlyData.map((m) => (
                      <div key={m.key} className="rounded-xl border border-border bg-surface px-3 py-2.5">
                        <div className="month-name-full truncate text-xs font-medium">{getMonthNameOnly(m.key, lang)}</div>
                        <div className="mt-1 text-xs text-muted">{n(m.ot.toFixed(1))} {t('hour')}</div>
                        <div className="text-xs font-semibold text-accent">{formatTaka(m.money, lang)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </Tabs.Panel>
            </Tabs>
          </CardContent>
        </Card>

        {/* ==================== Entries list ==================== */}
        <Card variant="secondary">
          <CardContent className="p-2 sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
              <h3 className="text-sm font-semibold text-foreground">
                {t('monthEntries')} ({n(entries.length)})
              </h3>
              <div className="flex gap-1.5">
                <Button variant="ghost" size="sm" onPress={exportCSV}>
                  <Download className="size-3.5" /> CSV
                </Button>
                <Button variant="ghost" size="sm" onPress={generateReport}>
                  <FileCheck className="size-3.5" /> {t('pdfReport')}
                </Button>
                <Button variant="ghost" size="sm" onPress={generateSlip}>
                  <FileCheck className="size-3.5" /> {t('salarySlip')}
                </Button>
              </div>
            </div>
            {loading ? (
              <p className="py-6 text-center text-sm text-muted">{t('loading')}</p>
            ) : entries.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">
                {t('noEntriesMonth')} — {t('addEntriesHint')}
              </p>
            ) : (
              <div className="space-y-2">
                {entries.map((e) => {
                  const m = calcEntryMoneyWithHoliday(e, hourlyRate, otRate, customHolidays, weeklyHolidayDays);
                  const specialName = getSpecialDayName(e.date, customHolidays, weeklyHolidayDays);
                  const isPending = e.id.startsWith('offline-');
                  return (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => openAdd(e.date)}
                      className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2.5 text-left transition-colors hover:bg-surface-secondary sm:flex-nowrap"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-foreground">
                          {formatDate(e.date, lang)}
                          {specialName && <Chip size="sm" color="warning">{specialName}</Chip>}
                          {isPending && <Chip size="sm" variant="secondary">{t('offlineBanner')}</Chip>}
                        </div>
                        <div className="truncate text-xs text-muted">
                          {t('otHoursLabel')}: {convertDigits(e.overtimeHours, lang)} · {t('shiftHoursLabel')}: {convertDigits(e.shiftHours, lang)}
                          {e.note ? ` · ${e.note}` : ''}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-accent">{formatTaka(m.total, lang)}</span>
                        <span className="text-muted">
                          <Pencil className="size-4" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {siteConfig.siteFooter && (
          <p className="pb-2 text-center text-[10px] text-muted">{siteConfig.siteFooter}</p>
        )}
      </div>

      {/* ==================== Add / Edit entry modal ==================== */}
      <AppModal
        isOpen={showAdd}
        onOpenChange={setShowAdd}
        title={editEntry ? t('editEntry') : t('newEntry')}
        size="lg"
        placement="bottom"
        footer={
          <>
            <Button variant="ghost" onPress={() => setShowAdd(false)}>{t('cancel')}</Button>
            <Button onPress={saveEntry} isPending={saving} isDisabled={saving || monthLocked}>
              {editEntry ? t('saveChanges') : t('add')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-surface-secondary p-3 text-sm">
            <span className="text-muted">{t('dateLabel')}</span>{' '}
            <span className="font-semibold">{selectedDate ? formatDate(selectedDate, lang) : '—'}</span>
            <div className="mt-2 grid grid-cols-1 gap-2">
              {isWeeklyHoliday(selectedDate, weeklyHolidayDays) && (
                <div className="rounded-lg border border-warning/30 bg-warning-soft px-2.5 py-1.5 text-xs text-warning-foreground">
                  {t('sundayBanner', { name: weeklyHolName })}
                </div>
              )}
              {(() => {
                const hol = customHolidays.find((h) => h.date === selectedDate);
                return hol ? (
                  <div className="rounded-lg border border-chart-4/30 bg-chart-4/10 px-2.5 py-1.5 text-xs">
                    {t('holidayBanner', { name: hol.name, rate: convertDigits(hol.rate, lang) })}
                  </div>
                ) : null;
              })()}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <TextField value={String(otHours)} onChange={(v) => setOtHours(parseFloat(v) || 0)} fullWidth>
              <Label>{t('otHoursLabel')}</Label>
              <Input type="number" min={0} step={0.5} />
            </TextField>
            <TextField value={String(shiftHours)} onChange={(v) => setShiftHours(parseFloat(v) || 0)} fullWidth>
              <Label>{t('shiftHoursLabel')}</Label>
              <Input type="number" min={0} step={0.5} />
            </TextField>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <TextField value={shiftStart} onChange={(v) => handleShiftTimeChange(v, shiftEnd)}>
              <Label>{t('shiftStart')}</Label>
              <Input type="time" />
            </TextField>
            <TextField value={shiftEnd} onChange={(v) => handleShiftTimeChange(shiftStart, v)}>
              <Label>{t('shiftEnd')}</Label>
              <Input type="time" />
            </TextField>
          </div>
          {shiftStart && shiftEnd && mealBreakHours > 0 && (
            <p className="text-xs text-muted">
              {t('breakCalc', {
                a: n((() => {
                  const [sh, sm] = shiftStart.split(':').map(Number);
                  const [eh, em] = shiftEnd.split(':').map(Number);
                  let d = eh * 60 + em - (sh * 60 + sm);
                  if (d < 0) d += 24 * 60;
                  return (d / 60).toFixed(1);
                })()),
                b: n(mealBreakHours),
                c: n(shiftHours),
              })}
            </p>
          )}

          <TextField value={note} onChange={setNote}>
            <Label>{t('noteOptional')}</Label>
            <TextArea rows={2} placeholder={t('notePlaceholderShort')} />
          </TextField>

          {editEntry && !monthLocked && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onPress={() => { setCopyTargetDate(''); setShowCopy(true); }}>
                <Copy className="size-3.5" /> {t('copyEntry')}
              </Button>
              <Button variant="danger-soft" size="sm" onPress={() => handleDeleteEntry(editEntry)}>
                <TrashBin className="size-3.5" /> {t('delete')}
              </Button>
            </div>
          )}
        </div>
      </AppModal>

      {/* ==================== Copy entry modal ==================== */}
      <AppModal
        isOpen={showCopy}
        onOpenChange={setShowCopy}
        title={t('copyEntry')}
        size="sm"
        placement="bottom"
        footer={
          <>
            <Button variant="ghost" onPress={() => setShowCopy(false)}>{t('cancel')}</Button>
            <Button onPress={handleCopyEntry}>{t('copy')}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">{t('copySource')}: {editEntry ? formatDate(editEntry.date, lang) : ''}</p>
          <TextField value={copyTargetDate} onChange={setCopyTargetDate} fullWidth>
            <Label>{t('newDate')}</Label>
            <Input type="date" />
          </TextField>
        </div>
      </AppModal>

      {/* ==================== Bulk entry modal ==================== */}
      <AppModal
        isOpen={showBulk}
        onOpenChange={setShowBulk}
        title={t('bulkEntry')}
        placement="bottom"
        footer={
          <>
            <Button variant="ghost" onPress={() => setShowBulk(false)}>{t('cancel')}</Button>
            <Button onPress={handleBulkAdd} isPending={bulkLoading} isDisabled={bulkLoading}>
              {bulkLoading ? t('adding') : t('add')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <TextField value={bulkStartDate} onChange={setBulkStartDate}>
              <Label>{t('startDate')}</Label>
              <Input type="date" />
            </TextField>
            <TextField value={bulkEndDate} onChange={setBulkEndDate}>
              <Label>{t('endDate')}</Label>
              <Input type="date" />
            </TextField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <TextField value={String(bulkOtHours)} onChange={(v) => setBulkOtHours(parseFloat(v) || 0)}>
              <Label>{t('otHoursLabel')}</Label>
              <Input type="number" min={0} step={0.5} />
            </TextField>
            <TextField value={String(bulkShiftHours)} onChange={(v) => setBulkShiftHours(parseFloat(v) || 0)}>
              <Label>{t('shiftHoursLabel')}</Label>
              <Input type="number" min={0} step={0.5} />
            </TextField>
          </div>
          <TextField value={bulkNote} onChange={setBulkNote}>
            <Label>{t('noteOptional')}</Label>
            <Input placeholder={t('notePlaceholderShort')} />
          </TextField>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={bulkSkipHolidays}
              onChange={(e) => setBulkSkipHolidays(e.target.checked)}
              className="size-4 accent-[var(--accent)]"
            />
            {t('skipWeekly', { name: weeklyHolName })}
          </label>
        </div>
      </AppModal>

      {/* ==================== CSV import modal ==================== */}
      <AppModal
        isOpen={showImport}
        onOpenChange={setShowImport}
        title={t('csvImport')}
        placement="bottom"
        footer={
          <>
            <Button variant="ghost" onPress={() => setShowImport(false)}>{t('cancel')}</Button>
            <Button onPress={handleImport}>{t('import')}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-xs text-muted">{t('csvPasteHint')}</p>
          <TextField value={importText} onChange={setImportText} fullWidth>
            <Label className="sr-only">{t('csvImport')}</Label>
            <TextArea rows={6} placeholder={`2025-01-05,2,8,Extra work`} />
          </TextField>
        </div>
      </AppModal>

      {/* ==================== Rate history modal ==================== */}
      <AppModal
        isOpen={showRateHistory}
        onOpenChange={setShowRateHistory}
        title={t('rateChangeHistory')}
        footer={
          <Button variant="ghost" onPress={() => setShowRateHistory(false)}>{t('close')}</Button>
        }
      >
        {rateHistory.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">{t('noRateChanges')}</p>
        ) : (
          <div className="space-y-2">
            {rateHistory.map((r) => (
              <div key={r.id} className="rounded-xl border border-border bg-surface px-3 py-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{r.field === 'hourlyRate' ? t('basicRate') : t('otRate')}</span>
                  <span className="text-xs text-muted">{new Date(r.changedAt).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-GB')}</span>
                </div>
                <div className="mt-1 text-xs text-muted">
                  {formatTaka(r.oldValue, lang)} → <span className="font-semibold text-accent">{formatTaka(r.newValue, lang)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </AppModal>

      {/* ==================== Confirm dialog ==================== */}
      <ConfirmModal
        isOpen={!!confirmAction}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => confirmAction?.onConfirm()}
        title={t('confirmTitle')}
        message={confirmAction?.message || ''}
        confirmLabel={t('confirmDelete')}
        cancelLabel={t('cancel')}
      />
    </div>
  );
}
