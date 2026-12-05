'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Button, Card, CardContent, Chip, toast } from '@heroui/react';
import { FileCheck, ListCheck } from '@gravity-ui/icons';
import type { UserProfile, PaymentStatus, OvertimeEntry } from '@/lib/database-helpers';
import {
  getAdminOvertimeData,
  getPaymentStatuses,
  setPaymentStatus,
  subscribeCustomHolidays,
  logActivity,
  type CustomHoliday,
} from '@/lib/database-helpers';
import {
  formatTaka,
  calcMonthSummaryWithHoliday,
  calcEntryMoneyWithHoliday,
  getCycleMonthKey,
  getCycleMonthName,
  shiftCycleMonth,
  weeklyHolidayLabel,
  convertDigits,
} from '@/lib/utils';
import { useI18n } from '@/lib/i18n';
import {
  generateMonthlyReportHTML,
  openPrintWindow,
} from '@/lib/report-generator';

interface ReportsTabProps {
  users: UserProfile[];
  currentAdminUid: string;
  currentAdminName: string;
}

export function ReportsTab({ users, currentAdminUid, currentAdminName }: ReportsTabProps) {
  const { t, n, lang } = useI18n();
  const [selectedUid, setSelectedUid] = useState('');
  const [currentMonth, setCurrentMonth] = useState(() => getCycleMonthKey(new Date(), 1));
  const [entries, setEntries] = useState<OvertimeEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [payments, setPayments] = useState<Record<string, PaymentStatus>>({});
  const [holidays, setHolidays] = useState<CustomHoliday[]>([]);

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
    const unsub = subscribeCustomHolidays(setHolidays);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!selectedUid) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional sync reset while the report data is pending
    setLoading(true);
    Promise.all([getAdminOvertimeData(selectedUid), getPaymentStatuses()])
      .then(([monthData, allPayments]) => {
        const mk = currentMonth;
        // cycle filter: fetch this month and next, filter by range
        const all = [...(monthData[mk] || [])];
        const nextMk = shiftCycleMonth(mk, cycleDay, 1);
        if (nextMk !== mk) {
          for (const e of monthData[nextMk] || []) all.push(e);
        }
        const range = (function getRange(mk2: string, cd: number) {
          const [y, m] = mk2.split('-').map(Number);
          if (!cd || cd <= 1) return { start: `${y}-${String(m).padStart(2, '0')}-01`, end: `${y}-${String(m).padStart(2, '0')}-31` };
          const start = `${y}-${String(m).padStart(2, '0')}-${String(cd).padStart(2, '0')}`;
          const endD = new Date(y, m, cd - 1);
          const end = `${endD.getFullYear()}-${String(endD.getMonth() + 1).padStart(2, '0')}-${String(endD.getDate()).padStart(2, '0')}`;
          return { start, end };
        })(mk, cycleDay);
        const filtered = all.filter((e) => e.date >= range.start && e.date <= range.end);
        setEntries([...filtered].sort((a, b) => a.date.localeCompare(b.date)));
        setPayments(allPayments[selectedUid] || {});
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [selectedUid, currentMonth, cycleDay]);

  const summary = useMemo(
    () => calcMonthSummaryWithHoliday(entries, user?.hourlyRate || 0, user?.otRate || 0, holidays, weeklyHolidayDays),
    [entries, user, holidays, weeklyHolidayDays]
  );

  const handleReport = () => {
    if (!user || entries.length === 0) {
      toast.warning(t('toastNoUserData'));
      return;
    }
    const html = generateMonthlyReportHTML(
      {
        displayName: user.displayName,
        email: user.email,
        monthKey: currentMonth,
        hourlyRate: user.hourlyRate || 0,
        otRate: user.otRate || 0,
        entries,
        holidays,
        weeklyHolidayDays,
      },
      lang
    );
    openPrintWindow(html);
    toast.success(t('toastReportLoaded'));
  };

  const markPaid = async (status: 'paid' | 'unpaid') => {
    if (!user) return;
    try {
      await setPaymentStatus(user.uid, currentMonth, {
        monthKey: currentMonth,
        status,
        paidAt: status === 'paid' ? new Date().toISOString() : undefined,
      });
      setPayments((prev) => ({ ...prev, [currentMonth]: { monthKey: currentMonth, status } }));
      await logActivity({
        uid: currentAdminUid,
        userName: currentAdminName,
        action: 'payment_status',
        details: t('logPaymentStatus', { name: user.displayName, month: currentMonth, status }),
        timestamp: new Date().toISOString(),
        monthKey: currentMonth,
      });
      toast.success(t('toastPaymentUpdated'));
    } catch {
      toast.danger(t('toastPaymentFailed'));
    }
  };

  const st = payments[currentMonth]?.status === 'paid';

  return (
    <div className="space-y-4">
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
          {user && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Chip size="sm" variant="secondary">{t('reportBasicRate')}{formatTaka(user.hourlyRate || 0, lang)}</Chip>
              <Chip size="sm" variant="secondary">{t('reportOTRate')}{formatTaka(user.otRate || 0, lang)}</Chip>
              <Chip size="sm" variant="secondary">{t('weeklyHoliday')}: {weeklyHolidayLabel(weeklyHolidayDays, lang)}</Chip>
            </div>
          )}
        </CardContent>
      </Card>

      {!user ? (
        <p className="py-8 text-center text-sm text-muted">{t('reportsHint')}</p>
      ) : loading ? (
        <p className="py-8 text-center text-sm text-muted">{t('loading')}</p>
      ) : (
        <Card variant="secondary">
          <CardContent className="space-y-4 p-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="rounded-xl border border-border bg-surface px-3 py-2.5">
                <div className="text-[10px] text-muted">{t('reportTotalEntries')}</div>
                <div className="text-lg font-bold text-foreground">{n(entries.length)}</div>
              </div>
              <div className="rounded-xl border border-border bg-surface px-3 py-2.5">
                <div className="text-[10px] text-muted">{t('reportTotalOTH')}</div>
                <div className="text-lg font-bold text-foreground">{n(summary.totalOT.toFixed(1))}</div>
              </div>
              <div className="rounded-xl border border-border bg-surface px-3 py-2.5">
                <div className="text-[10px] text-muted">{t('reportTotalShiftH')}</div>
                <div className="text-lg font-bold text-foreground">{n(summary.totalShift.toFixed(1))}</div>
              </div>
              <div className="rounded-xl border border-border bg-surface px-3 py-2.5">
                <div className="text-[10px] text-muted">{t('totalSalary')}</div>
                <div className="text-lg font-bold text-accent">{formatTaka(summary.totalSalary, lang)}</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button onPress={handleReport} isDisabled={entries.length === 0}>
                <FileCheck className="size-4" /> {t('pdfReport')}
              </Button>
              <Button variant={st ? 'danger-soft' : 'secondary'} onPress={() => markPaid(st ? 'unpaid' : 'paid')}>
                <ListCheck className="size-4" /> {st ? t('unpaid') : t('paid')}
              </Button>
            </div>

            {entries.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted">{t('noOTData')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted">
                      <th className="py-2 pr-2">{t('csvDate')}</th>
                      <th className="py-2 pr-2">{t('reportShiftH')}</th>
                      <th className="py-2 pr-2">{t('reportOTH')}</th>
                      <th className="py-2 pr-2">{t('csvOTMoney')}</th>
                      <th className="py-2 pr-2">{t('csvShiftMoney')}</th>
                      <th className="py-2">{t('csvTotalMoney')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((e) => {
                      const m = calcEntryMoneyWithHoliday(e, user.hourlyRate || 0, user.otRate || 0, holidays, weeklyHolidayDays);
                      return (
                        <tr key={e.date} className="border-b border-border/50">
                          <td className="py-2 pr-2 font-medium">{e.date}</td>
                          <td className="py-2 pr-2">{convertDigits(e.shiftHours, lang)}</td>
                          <td className="py-2 pr-2">{convertDigits(e.overtimeHours, lang)}</td>
                          <td className="py-2 pr-2">{formatTaka(m.otMoney, lang)}</td>
                          <td className="py-2 pr-2">{formatTaka(m.shiftMoney, lang)}</td>
                          <td className="py-2 font-semibold">{formatTaka(m.total, lang)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
