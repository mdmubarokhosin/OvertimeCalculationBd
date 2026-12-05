'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Button, Card, CardContent, Chip, toast } from '@heroui/react';
import { FileCheck, Persons } from '@gravity-ui/icons';
import type { UserProfile, OvertimeEntry } from '@/lib/database-helpers';
import { getAdminOvertimeData, subscribeCustomHolidays, type CustomHoliday } from '@/lib/database-helpers';
import {
  formatTaka,
  calcMonthSummaryWithHoliday,
  getCycleMonthKey,
  getCycleMonthName,
  shiftCycleMonth,
} from '@/lib/utils';
import { useI18n } from '@/lib/i18n';
import { generateSalarySlipHTML, openPrintWindow } from '@/lib/report-generator';

interface SalarySlipTabProps {
  users: UserProfile[];
}

export function SalarySlipTab({ users }: SalarySlipTabProps) {
  const { t, n, lang } = useI18n();
  const [selectedUid, setSelectedUid] = useState('');
  const [currentMonth, setCurrentMonth] = useState(() => getCycleMonthKey(new Date(), 1));
  const [entries, setEntries] = useState<OvertimeEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [holidays, setHolidays] = useState<CustomHoliday[]>([]);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [bulkProgress, setBulkProgress] = useState(0);

  useEffect(() => {
    const unsub = subscribeCustomHolidays(setHolidays);
    return () => unsub();
  }, []);

  const user = users.find((u) => u.uid === selectedUid) || null;
  const cycleDay = user?.salaryCycleDay || 1;
  // Stable reference across re-renders so downstream useMemo deps do not churn.
  // (Destructured to a plain identifier so the React Compiler can preserve the memo.)
  const rawWeeklyHolidays = user?.weeklyHolidayDays;
  const weeklyHolidayDays = useMemo(
    () => (rawWeeklyHolidays && rawWeeklyHolidays.length > 0 ? rawWeeklyHolidays : [0]),
    [rawWeeklyHolidays]
  );

  useEffect(() => {
    if (!selectedUid) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional sync reset while the slip data is pending
    setLoading(true);
    getAdminOvertimeData(selectedUid)
      .then((monthData) => {
        const all = [...(monthData[currentMonth] || [])];
        const nextMk = shiftCycleMonth(currentMonth, cycleDay, 1);
        if (nextMk !== currentMonth) {
          for (const e of monthData[nextMk] || []) all.push(e);
        }
        const [y, m] = currentMonth.split('-').map(Number);
        const range = (!cycleDay || cycleDay <= 1)
          ? { start: `${y}-${String(m).padStart(2, '0')}-01`, end: `${y}-${String(m).padStart(2, '0')}-31` }
          : {
              start: `${y}-${String(m).padStart(2, '0')}-${String(cycleDay).padStart(2, '0')}`,
              end: (() => {
                const endD = new Date(y, m, cycleDay - 1);
                return `${endD.getFullYear()}-${String(endD.getMonth() + 1).padStart(2, '0')}-${String(endD.getDate()).padStart(2, '0')}`;
              })(),
            };
        const filtered = all.filter((e) => e.date >= range.start && e.date <= range.end);
        setEntries([...filtered].sort((a, b) => a.date.localeCompare(b.date)));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [selectedUid, currentMonth, cycleDay]);

  const summary = useMemo(
    () => calcMonthSummaryWithHoliday(entries, user?.hourlyRate || 0, user?.otRate || 0, holidays, weeklyHolidayDays),
    [entries, user, holidays, weeklyHolidayDays]
  );

  const generateFor = (u: UserProfile, monthEntries: OvertimeEntry[]) => {
    const html = generateSalarySlipHTML(
      {
        displayName: u.displayName,
        email: u.email,
        monthKey: currentMonth,
        hourlyRate: u.hourlyRate || 0,
        otRate: u.otRate || 0,
        entries: monthEntries,
        holidays,
        weeklyHolidayDays: (u.weeklyHolidayDays && u.weeklyHolidayDays.length > 0) ? u.weeklyHolidayDays : [0],
      },
      lang
    );
    openPrintWindow(html);
  };

  const handleSlip = () => {
    if (!user || entries.length === 0) {
      toast.warning(t('toastNoUserMonthData'));
      return;
    }
    generateFor(user, entries);
    toast.success(t('toastSlipGenerated'));
  };

  const handleBulk = async () => {
    const active = users.filter((u) => u.isActive !== false);
    if (active.length === 0) {
      toast.warning(t('noActiveUsers'));
      return;
    }
    setBulkLoading(true);
    setBulkProgress(0);
    let done = 0;
    for (const u of active) {
      try {
        const monthData = await getAdminOvertimeData(u.uid);
        const all = [...(monthData[currentMonth] || [])];
        const cd = u.salaryCycleDay || 1;
        const nextMk = shiftCycleMonth(currentMonth, cd, 1);
        if (nextMk !== currentMonth) {
          for (const e of monthData[nextMk] || []) all.push(e);
        }
        const [y, m] = currentMonth.split('-').map(Number);
        const range = (!cd || cd <= 1)
          ? { start: `${y}-${String(m).padStart(2, '0')}-01`, end: `${y}-${String(m).padStart(2, '0')}-31` }
          : {
              start: `${y}-${String(m).padStart(2, '0')}-${String(cd).padStart(2, '0')}`,
              end: (() => {
                const endD = new Date(y, m, cd - 1);
                return `${endD.getFullYear()}-${String(endD.getMonth() + 1).padStart(2, '0')}-${String(endD.getDate()).padStart(2, '0')}`;
              })(),
            };
        const filtered = all.filter((e) => e.date >= range.start && e.date <= range.end);
        if (filtered.length > 0) {
          generateFor(u, filtered);
          done++;
          await new Promise((r) => setTimeout(r, 400)); // let popup blockers breathe
        }
      } catch {
        /* skip user */
      }
      setBulkProgress(done);
    }
    setBulkLoading(false);
    if (done > 0) toast.success(t('toastSlipsGenerated', { n: n(done) }));
    else toast.warning(t('toastNoSlipData'));
  };

  return (
    <div className="space-y-4">
      <Card variant="secondary">
        <CardContent className="space-y-3 p-3 sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              value={selectedUid}
              onChange={(e) => setSelectedUid(e.target.value)}
              aria-label={t('slipsByUser')}
              className="w-full flex-1 rounded-xl border border-border bg-surface px-3 py-2.5 text-sm text-foreground"
            >
              <option value="">{t('slipsByUser')}</option>
              {[...users].sort((a, b) => a.displayName.localeCompare(b.displayName)).map((u) => (
                <option key={u.uid} value={u.uid}>{u.displayName} ({u.email})</option>
              ))}
            </select>
            <div className="flex items-center gap-2">
              <Button variant="outline" isIconOnly size="sm" onPress={() => setCurrentMonth(shiftCycleMonth(currentMonth, cycleDay, -1))} aria-label={t('prevMonth')}>
                ‹
              </Button>
              <div className="month-name-full min-w-[130px] flex-1 text-center text-sm font-semibold text-foreground">
                {getCycleMonthName(currentMonth, cycleDay, lang)}
              </div>
              <Button variant="outline" isIconOnly size="sm" onPress={() => setCurrentMonth(shiftCycleMonth(currentMonth, cycleDay, 1))} aria-label="next">
                ›
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button onPress={handleSlip} isDisabled={!user || entries.length === 0}>
              <FileCheck className="size-4" /> {t('viewSlip')}
            </Button>
            <Button variant="secondary" onPress={handleBulk} isPending={bulkLoading} isDisabled={bulkLoading}>
              <Persons className="size-4" /> {bulkLoading ? `${t('generating')} (${n(bulkProgress)})` : t('generateAllSlips', { n: n(users.filter((u) => u.isActive !== false).length) })}
            </Button>
            {user && entries.length > 0 && (
              <Chip size="sm" color="success">{t('slipNetPay')}: {formatTaka(summary.totalSalary, lang)}</Chip>
            )}
          </div>
          <p className="text-xs text-muted">{t('popupWarnDesc')}</p>
        </CardContent>
      </Card>

      {!selectedUid ? (
        <p className="py-8 text-center text-sm text-muted">{t('slipsByUserDesc')}</p>
      ) : loading ? (
        <p className="py-8 text-center text-sm text-muted">{t('generating')}</p>
      ) : entries.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{t('noOTData')}</p>
      ) : (
        <Card variant="secondary">
          <CardContent className="p-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-surface px-3 py-2.5">
                <div className="text-[10px] text-muted">{t('slipWorkDays')}</div>
                <div className="text-lg font-bold text-foreground">{n(entries.length)}</div>
              </div>
              <div className="rounded-xl border border-border bg-surface px-3 py-2.5">
                <div className="text-[10px] text-muted">{t('slipTotalShift')}</div>
                <div className="text-lg font-bold text-foreground">{n(summary.totalShift.toFixed(1))}</div>
              </div>
              <div className="rounded-xl border border-border bg-surface px-3 py-2.5">
                <div className="text-[10px] text-muted">{t('slipTotalOT')}</div>
                <div className="text-lg font-bold text-foreground">{n(summary.totalOT.toFixed(1))}</div>
              </div>
              <div className="rounded-xl border border-border bg-surface px-3 py-2.5">
                <div className="text-[10px] text-muted">{t('slipNetPay')}</div>
                <div className="text-lg font-bold text-accent">{formatTaka(summary.totalSalary, lang)}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
