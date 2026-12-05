import type { OvertimeEntry } from './database-helpers';

/** Lightweight class name merger — clsx + tailwind-merge replacement */
export function cn(...inputs: (string | boolean | undefined | null)[]): string {
  return inputs
    .flat()
    .filter((v): v is string => typeof v === 'string' && v.length > 0)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ==================== DATE HELPERS ====================

/** Supported UI languages */
export type Lang = 'en' | 'bn';

// ---- Global current language (kept in sync by the LanguageProvider) ----
// Formatting helpers (formatTaka, formatDate, getMonthName, ...) read this so
// components do not need to pass `lang` to every call.
let currentLang: Lang = 'en';
export function setCurrentLang(l: Lang): void { currentLang = l; }
export function getLang(): Lang { return currentLang; }

export function getMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

// Month names — FULL names only, never truncated in the UI
const bengaliMonths = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
const englishMonths = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const bengaliDays = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'];
const englishDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function monthsFor(lang: Lang): string[] {
  return lang === 'bn' ? bengaliMonths : englishMonths;
}
function daysFor(lang: Lang): string[] {
  return lang === 'bn' ? bengaliDays : englishDays;
}

export function getMonthName(monthKey: string, lang: Lang = getLang()): string {
  const [year, month] = monthKey.split('-');
  const y = lang === 'bn' ? convertDigits(year, 'bn') : year;
  return `${monthsFor(lang)[parseInt(month) - 1]} ${y}`;
}

/** Month name only (no year) — used for chart labels */
export function getMonthNameOnly(monthKey: string, lang: Lang = getLang()): string {
  const [, month] = monthKey.split('-');
  return monthsFor(lang)[parseInt(month) - 1];
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

/** তারিখ নম্বর সহ পূর্ণ ফরম্যাট — "রবি ১৫" / "Sun 15" */
export function formatDate(dateStr: string, lang: Lang = getLang()): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  const dayNum = lang === 'bn' ? toBengaliNum(parseInt(parts[2])) : String(parts[2]);
  return `${daysFor(lang)[d.getDay()]} ${dayNum}`;
}

/** শুধু দিনের নাম */
export function getDayName(dateStr: string, lang: Lang = getLang()): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return '';
  const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  return daysFor(lang)[d.getDay()];
}

export function isWeeklyHoliday(dateStr: string, weeklyHolidayDays?: number[]): boolean {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return false;
  const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  const days = weeklyHolidayDays && weeklyHolidayDays.length > 0 ? weeklyHolidayDays : [0];
  return days.includes(d.getDay());
}

/** @deprecated Use isWeeklyHoliday */
export function isSunday(dateStr: string): boolean {
  return isWeeklyHoliday(dateStr);
}

/** Calendar header day names (lang-aware) */
export function getDayNames(lang: Lang = getLang()): string[] {
  return daysFor(lang);
}

// ==================== MONEY HELPERS ====================

/** এক পয়সা পর্যন্ত সঠিক হিসাব — কোনো রাউন্ডিং নেই। সংখ্যা ভাষা অনুযায়ী রুপান্তর হয় */
export function formatTaka(amount: number, lang: Lang = getLang()): string {
  if (amount === 0) return lang === 'bn' ? '৳০' : '৳0';
  const fixed = amount.toFixed(2);
  const cleaned = fixed.replace(/\.?0+$/, '');
  const parts = cleaned.split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return lang === 'bn' ? `৳${convertDigits(parts.join('.'), 'bn')}` : `৳${parts.join('.')}`;
}

/** Convert Western digits in a string to Bengali (bn) — identity for 'en' */
export function convertDigits(s: string | number, lang: Lang = getLang()): string {
  const str = String(s);
  if (lang !== 'bn') return str;
  return str.replace(/[0-9]/g, (d) => bengaliDigits[parseInt(d, 10)] ?? d);
}

// ==================== OVERTIME CALCULATION ====================

/**
 * একটি এন্ট্রির টাকা হিসাব
 *
 * হিসাব নিয়ম:
 *   সাধারণ দিন: শিফট = ঘণ্টা × বেসিক রেট, OT = ঘণ্টা × OT রেট
 *   রবিবার:    শিফট = ঘণ্টা × 2 × বেসিক রেট (ডবল)
 *              OT    = ঘণ্টা × 2 × বেসিক রেট (ডবল, OT রেট নয়)
 *   এক পয়সা পর্যন্ত সঠিক, কোনো রাউন্ডিং নেই
 */
export interface EntryMoney {
  shiftMoney: number;
  otMoney: number;
  total: number;
}

export function calcEntryMoney(entry: OvertimeEntry, hourlyRate: number, otRate: number, weeklyHolidayDays?: number[]): EntryMoney {
  const sunday = isWeeklyHoliday(entry.date, weeklyHolidayDays);
  const shiftMoney = sunday
    ? entry.shiftHours * 2 * hourlyRate
    : entry.shiftHours * hourlyRate;
  const otMoney = sunday
    ? entry.overtimeHours * 2 * hourlyRate
    : entry.overtimeHours * otRate;
  return { shiftMoney, otMoney, total: shiftMoney + otMoney };
}

/**
 * একাধিক এন্ট্রি থেকে মাসিক সারসংক্ষেপ হিসাব
 */
export interface MonthSummary {
  totalOT: number;
  totalShift: number;
  avgOT: string;
  sundayShiftHours: number;
  sundayOTHours: number;
  sundayTotalHours: number;
  nonSundayShiftHours: number;
  nonSundayOTHours: number;
  shiftMoney: number;        // সাধারণ দিনের শিফট টাকা
  otMoney: number;           // সাধারণ দিনের OT টাকা
  sundayMoney: number;       // রবিবারের মোট টাকা (শিফট + OT × 2 × বেসিক)
  totalSalary: number;       // মোট বেতন
}

export function calcMonthSummary(entries: OvertimeEntry[], hourlyRate: number, otRate: number, weeklyHolidayDays?: number[]): MonthSummary {
  const totalOT = entries.reduce((sum, e) => sum + e.overtimeHours, 0);
  const totalShift = entries.reduce((sum, e) => sum + e.shiftHours, 0);
  const avgOT = entries.length > 0 ? (totalOT / entries.length).toFixed(1) : '0';

  const sundayEntries = entries.filter(e => isWeeklyHoliday(e.date, weeklyHolidayDays));
  const nonSundayEntries = entries.filter(e => !isWeeklyHoliday(e.date, weeklyHolidayDays));

  const sundayShiftHours = sundayEntries.reduce((sum, e) => sum + e.shiftHours, 0);
  const sundayOTHours = sundayEntries.reduce((sum, e) => sum + e.overtimeHours, 0);
  const sundayTotalHours = sundayShiftHours + sundayOTHours;

  const nonSundayShiftHours = nonSundayEntries.reduce((sum, e) => sum + e.shiftHours, 0);
  const nonSundayOTHours = nonSundayEntries.reduce((sum, e) => sum + e.overtimeHours, 0);

  const shiftMoney = nonSundayShiftHours * hourlyRate;
  const otMoney = nonSundayOTHours * otRate;
  const sundayMoney = sundayTotalHours * 2 * hourlyRate;
  const totalSalary = shiftMoney + otMoney + sundayMoney;

  return {
    totalOT, totalShift, avgOT,
    sundayShiftHours, sundayOTHours, sundayTotalHours,
    nonSundayShiftHours, nonSundayOTHours,
    shiftMoney, otMoney, sundayMoney, totalSalary,
  };
}

// ==================== DEBOUNCE ====================

export function debounce<T extends (...args: unknown[]) => void>(fn: T, delay: number): T {
  let timer: ReturnType<typeof setTimeout>;
  return ((...args: unknown[]) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  }) as T;
}

// ==================== IMAGE HELPERS ====================

/** Resize an image file to max dimension and return base64 data URL */
export function resizeImage(file: File, maxSize: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > height) {
          if (width > maxSize) { height = (height * maxSize) / width; width = maxSize; }
        } else {
          if (height > maxSize) { width = (width * maxSize) / height; height = maxSize; }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('Canvas context failed')); return; }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ==================== SALARY CYCLE HELPERS ====================

// Bengali digit map — Unicode points U+09E6 (০) through U+09EF (৯)
// Previously this array was offset by 8 (U+09EE..U+09F7), which produced
// wrong glyphs like ৰ (U+09F0), ৳ (U+09F3), ৴ (U+09F4) instead of ২, ৫, ৬.
const bengaliDigits = ['\u09e6','\u09e7','\u09e8','\u09e9','\u09ea','\u09eb','\u09ec','\u09ed','\u09ee','\u09ef'];
export function toBengaliNum(n: number): string {
  return String(n).split('').map(c => bengaliDigits[parseInt(c)] ?? c).join('');
}

/** Get the cycle-adjusted month key for a date.
 *  cycleDay=1 returns normal \"YYYY-MM\".
 *  cycleDay=25, date=Jan 15 \u2192 cycle started Dec 25 \u2192 returns \"2024-12\" */
export function getCycleMonthKey(date: Date, cycleDay: number): string {
  if (!cycleDay || cycleDay <= 1) return getMonthKey(date);
  if (date.getDate() >= cycleDay) return getMonthKey(date);
  const d = new Date(date.getFullYear(), date.getMonth() - 1, 1);
  return getMonthKey(d);
}

/** Shift a cycle month key by `direction` cycles (-1 = previous, +1 = next).
 *  Anchored on the cycle start day so cycleDay > 1 users step exactly one
 *  salary cycle per call (the previous implementation built a Date at day 1,
 *  which made forward navigation stuck and backward navigation skip a cycle). */
export function shiftCycleMonth(monthKey: string, cycleDay: number, direction: number): string {
  const [year, month] = monthKey.split('-').map(Number);
  const day = (!cycleDay || cycleDay <= 1) ? 1 : cycleDay;
  return getCycleMonthKey(new Date(year, month - 1 + direction, day), cycleDay);
}

/** Local "YYYY-MM-DD" string for right now.
 *  toISOString() is UTC — for Bangladesh (UTC+6) it returns the previous
 *  date between 00:00 and 05:59 local time, so "today" markers and the
 *  add-entry prefill picked the wrong day. This uses local date parts. */
export function getTodayStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** Get the date range {start, end} for a cycle month */
export function getCycleRange(monthKey: string, cycleDay: number): { start: string; end: string } {
  const [year, month] = monthKey.split('-').map(Number);
  if (!cycleDay || cycleDay <= 1) {
    const daysInMonth = getDaysInMonth(year, month);
    return {
      start: `${year}-${String(month).padStart(2,'0')}-01`,
      end: `${year}-${String(month).padStart(2,'0')}-${String(daysInMonth).padStart(2,'0')}`,
    };
  }
  const start = `${year}-${String(month).padStart(2,'0')}-${String(cycleDay).padStart(2,'0')}`;
  const endD = new Date(year, month, cycleDay - 1); // day cycleDay-1 of NEXT month
  const end = `${endD.getFullYear()}-${String(endD.getMonth()+1).padStart(2,'0')}-${String(endD.getDate()).padStart(2,'0')}`;
  return { start, end };
}

/** Get display name for a cycle month.
 *  When the cycle spans two years (e.g. Dec 25 2024 – Jan 24 2025), both years
 *  are shown so users are not misled into thinking the cycle is entirely in the
 *  end year.
 */
export function getCycleMonthName(monthKey: string, cycleDay: number, lang: Lang = getLang()): string {
  if (!cycleDay || cycleDay <= 1) return getMonthName(monthKey, lang);
  const [year, month] = monthKey.split('-').map(Number);
  const endD = new Date(year, month, cycleDay - 1);
  const sn = monthsFor(lang)[month - 1];
  const en = monthsFor(lang)[endD.getMonth()];
  const startYr = year;
  const endYr = endD.getFullYear();
  if (endYr !== year) {
    return `${convertDigits(cycleDay, lang)} ${sn} ${convertDigits(startYr, lang)} - ${convertDigits(endD.getDate(), lang)} ${en} ${convertDigits(endYr, lang)}`;
  }
  return `${convertDigits(cycleDay, lang)} ${sn} - ${convertDigits(endD.getDate(), lang)} ${en} ${convertDigits(endYr, lang)}`;
}

/** Calendar day object for cycle-aware calendar */
export interface CycleDay {
  date: string;       // \"2025-01-25\"
  day: number;        // 25
  monthLabel?: string; // short month name if different from main
  dayOfWeek: number;  // 0=Sun
}

/** Get calendar days array for a cycle period.
 *  monthLabel carries the FULL month name (never truncated) so the UI always
 *  shows complete month names on any display size.
 */
export function getCycleCalendarDays(monthKey: string, cycleDay: number, lang: Lang = getLang()): (CycleDay | null)[] {
  if (!cycleDay || cycleDay <= 1) {
    const [year, month] = monthKey.split('-').map(Number);
    const daysInMonth = getDaysInMonth(year, month);
    const firstDay = new Date(year, month - 1, 1).getDay();
    const days: (CycleDay | null)[] = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) {
      const d = new Date(year, month - 1, i);
      days.push({ date: `${year}-${String(month).padStart(2,'0')}-${String(i).padStart(2,'0')}`, day: i, dayOfWeek: d.getDay() });
    }
    return days;
  }
  const { start, end } = getCycleRange(monthKey, cycleDay);
  const startD = new Date(start);
  const endD = new Date(end);
  const mainMonth = parseInt(monthKey.split('-')[1]);
  const days: (CycleDay | null)[] = [];
  const startDOW = startD.getDay();
  for (let i = 0; i < startDOW; i++) days.push(null);
  const cur = new Date(startD);
  while (cur <= endD) {
    const m = cur.getMonth() + 1;
    const dateStr = `${cur.getFullYear()}-${String(m).padStart(2,'0')}-${String(cur.getDate()).padStart(2,'0')}`;
    // Full month name — no substring truncation (user requirement)
    const ml = m !== mainMonth ? monthsFor(lang)[m - 1] : undefined;
    days.push({ date: dateStr, day: cur.getDate(), monthLabel: ml, dayOfWeek: cur.getDay() });
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

/** Filter entries to only those within a cycle range */
export function filterEntriesForCycle<T extends { date: string }>(entries: T[], monthKey: string, cycleDay: number): T[] {
  if (!cycleDay || cycleDay <= 1) return entries;
  const { start, end } = getCycleRange(monthKey, cycleDay);
  return entries.filter(e => e.date >= start && e.date <= end);
}

/** Get month keys needed to fetch entries for a cycle */
export function getCycleFetchMonthKeys(monthKey: string, cycleDay: number): string[] {
  if (!cycleDay || cycleDay <= 1) return [monthKey];
  const [year, month] = monthKey.split('-').map(Number);
  const nextMK = getMonthKey(new Date(year, month - 1 + 1, 1));
  return [monthKey, nextMK];
}

/** Get absent days within a cycle */
export function getAbsentDaysForCycle(entries: { date: string }[], monthKey: string, cycleDay: number, weeklyHolidayDays?: number[]): string[] {
  const { start, end } = getCycleRange(monthKey, cycleDay);
  const startD = new Date(start);
  const endD = new Date(end);
  const entryDates = new Set(entries.map(e => e.date));
  const absent: string[] = [];
  const cur = new Date(startD);
  while (cur <= endD) {
    const ds = `${cur.getFullYear()}-${String(cur.getMonth()+1).padStart(2,'0')}-${String(cur.getDate()).padStart(2,'0')}`;
    if (!isWeeklyHoliday(ds, weeklyHolidayDays) && !entryDates.has(ds)) {
      absent.push(ds);
    }
    cur.setDate(cur.getDate() + 1);
  }
  return absent;
}

// ==================== WEEK & ABSENCE HELPERS (Features #9, #10) ====================

/**
 * Feature #9: সপ্তাহ নম্বর — বাংলাদেশে সপ্তাহ শনিবার থেকে শুরু
 * Saturday=0, Sunday=1, ..., Friday=6
 */
export function getWeekNumber(dateStr: string): number {
  const parts = dateStr.split('-');
  const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  const dayOfMonth = d.getDate();
  const firstDay = new Date(d.getFullYear(), d.getMonth(), 1).getDay();
  const firstDaySinceSat = (firstDay + 1) % 7;
  const totalDays = (dayOfMonth - 1) + firstDaySinceSat;
  return Math.floor(totalDays / 7) + 1;
}

/**
 * Feature #10: অনুপস্থিতির দিন তালিকা (রবিবার বাদ দিয়ে)
 */
export function getAbsentDays(entries: OvertimeEntry[], year: number, month: number, weeklyHolidayDays?: number[]): string[] {
  const daysInMonth = getDaysInMonth(year, month);
  const entryDates = new Set(entries.map(e => e.date));
  const absent: string[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (!isWeeklyHoliday(dateStr, weeklyHolidayDays) && !entryDates.has(dateStr)) {
      absent.push(dateStr);
    }
  }
  return absent;
}

// ==================== FEATURE #12: HOLIDAY HELPER ====================

export interface HolidayInfo {
  isHoliday: boolean;
  name: string;
  rate: number;
}

/** Check if a date is a custom holiday */
export function getHolidayInfo(dateStr: string, holidays: { date: string; name: string; rate: number }[]): HolidayInfo {
  const h = holidays.find(hol => hol.date === dateStr);
  if (h) return { isHoliday: true, name: h.name, rate: h.rate };
  return { isHoliday: false, name: '', rate: 1 };
}

/** Check if a date is a special day (Sunday or holiday) with rate multiplier */
export function getDayRate(dateStr: string, holidays: { date: string; rate: number }[], weeklyHolidayDays?: number[]): number {
  if (isWeeklyHoliday(dateStr, weeklyHolidayDays)) return 2;
  const h = holidays.find(hol => hol.date === dateStr);
  return h ? h.rate : 1;
}

/** Get the name of a special day if applicable */
export function getSpecialDayName(dateStr: string, holidays: { date: string; name: string }[], weeklyHolidayDays?: number[]): string {
  if (isWeeklyHoliday(dateStr, weeklyHolidayDays)) return weeklyHolidayLabel(weeklyHolidayDays);
  const h = holidays.find(hol => hol.date === dateStr);
  return h ? h.name : '';
}

/** Calculate entry money with custom holiday support (Feature #12) */
export function calcEntryMoneyWithHoliday(entry: OvertimeEntry, hourlyRate: number, otRate: number, holidays: { date: string; rate: number }[], weeklyHolidayDays?: number[]): EntryMoney {
  const rate = getDayRate(entry.date, holidays, weeklyHolidayDays);
  const shiftMoney = entry.shiftHours * rate * hourlyRate;
  const otMoney = entry.overtimeHours * rate * hourlyRate; // holiday OT also uses basic rate
  return { shiftMoney, otMoney, total: shiftMoney + otMoney };
}

/** Calculate month summary with holiday support (Feature #12) */
export function calcMonthSummaryWithHoliday(entries: OvertimeEntry[], hourlyRate: number, otRate: number, holidays: { date: string; rate: number }[], weeklyHolidayDays?: number[]): MonthSummary {
  let totalOT = 0, totalShift = 0;
  let sundayShiftHours = 0, sundayOTHours = 0, sundayTotalHours = 0;
  let nonSundayShiftHours = 0, nonSundayOTHours = 0;
  let shiftMoney = 0, otMoney = 0, sundayMoney = 0;

  entries.forEach(e => {
    totalOT += e.overtimeHours;
    totalShift += e.shiftHours;

    const dayIsSunday = isWeeklyHoliday(e.date, weeklyHolidayDays);
    const holiday = holidays.find(h => h.date === e.date);
    const rate = dayIsSunday ? 2 : (holiday ? holiday.rate : 1);

    if (dayIsSunday) {
      sundayShiftHours += e.shiftHours;
      sundayOTHours += e.overtimeHours;
      sundayTotalHours += e.shiftHours + e.overtimeHours;
    } else if (holiday) {
      // Holiday hours count like Sunday (special)
      sundayShiftHours += e.shiftHours;
      sundayOTHours += e.overtimeHours;
      sundayTotalHours += e.shiftHours + e.overtimeHours;
    } else {
      nonSundayShiftHours += e.shiftHours;
      nonSundayOTHours += e.overtimeHours;
    }

    const sMoney = e.shiftHours * rate * hourlyRate;
    const oMoney = e.overtimeHours * rate * hourlyRate;

    if (dayIsSunday || holiday) {
      sundayMoney += sMoney + oMoney;
    } else {
      shiftMoney += sMoney;
      otMoney += oMoney;
    }
  });

  const avgOT = entries.length > 0 ? (totalOT / entries.length).toFixed(1) : '0';
  const totalSalary = shiftMoney + otMoney + sundayMoney;

  return {
    totalOT, totalShift, avgOT,
    sundayShiftHours, sundayOTHours, sundayTotalHours,
    nonSundayShiftHours, nonSundayOTHours,
    shiftMoney, otMoney, sundayMoney, totalSalary,
  };
}

// ==================== WEEKLY HOLIDAY HELPERS ====================

/** Full day names for UI display (lang-aware) */
const bengaliDaysFull = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
const englishDaysFull = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function getDayNamesFull(lang: Lang = getLang()): string[] {
  return lang === 'bn' ? bengaliDaysFull : englishDaysFull;
}

/** Get label for weekly holiday day(s) in the given language */
export function weeklyHolidayLabel(weeklyHolidayDays?: number[], lang: Lang = getLang()): string {
  const days = weeklyHolidayDays && weeklyHolidayDays.length > 0 ? weeklyHolidayDays : [0];
  const namesFull = getDayNamesFull(lang);
  if (days.length === 1) return namesFull[days[0]];
  return days.map(d => namesFull[d]).join(', ');
}
