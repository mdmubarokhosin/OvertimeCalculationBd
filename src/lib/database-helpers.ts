import { ref, set, get, update, remove, push, onValue, off } from 'firebase/database';
import { sendPasswordResetEmail } from 'firebase/auth';
import { db, auth } from './firebase';
import type { GithubConfig } from './config-types';

// Types
export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: 'user' | 'admin';
  createdAt: string;
  isActive: boolean;
  dutyStartTime: string;
  dutyHours: number;
  hourlyRate: number;
  otRate: number;
  photoURL?: string;
  lockedMonths?: string[];
  weeklyHolidayDays?: number[]; // JS day-of-week: 0=Sun, 1=Mon, ..., 6=Sat
  emailNotif?: boolean;
  salaryCycleDay?: number; // 1=default (1st-end), e.g. 25 means 25th to 24th
  mealBreakHours?: number; // hours to subtract from total shift time (Feature #20, audit #2.6)
}

export interface OvertimeEntry {
  id: string;
  date: string;
  overtimeHours: number;
  shiftHours: number;
  note: string;
  createdAt: string;
  shiftStart?: string;
  shiftEnd?: string;
}

// User Profile
export async function createUserProfile(uid: string, data: Omit<UserProfile, 'uid'>): Promise<void> {
  await set(ref(db, `users/${uid}`), { ...data, uid });
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const snapshot = await get(ref(db, `users/${uid}`));
  const data = snapshot.val();
  if (!data) return null;
  return data as UserProfile;
}

export async function getAllUsers(): Promise<UserProfile[]> {
  const snapshot = await get(ref(db, 'users'));
  const data = snapshot.val();
  if (!data) return [];
  return Object.values(data) as UserProfile[];
}

export async function updateUserProfile(uid: string, data: Partial<UserProfile>): Promise<void> {
  await update(ref(db, `users/${uid}`), data);
}

export async function deleteUserProfile(uid: string): Promise<void> {
  await remove(ref(db, `users/${uid}`));
}

// Overtime Entries
export async function addOvertimeEntry(uid: string, entry: Omit<OvertimeEntry, 'id' | 'createdAt'>): Promise<string> {
  const entryRef = push(ref(db, `overtime/${uid}/${entry.date.substring(0, 7)}`));
  if (!entryRef.key) throw new Error('Failed to generate entry id');
  const id = entryRef.key;
  await set(entryRef, { ...entry, id, createdAt: new Date().toISOString() });
  return id;
}

export async function updateOvertimeEntry(uid: string, monthKey: string, entryId: string, data: Partial<OvertimeEntry>): Promise<void> {
  await update(ref(db, `overtime/${uid}/${monthKey}/${entryId}`), data);
}

export async function deleteOvertimeEntry(uid: string, monthKey: string, entryId: string): Promise<void> {
  await remove(ref(db, `overtime/${uid}/${monthKey}/${entryId}`));
}

export async function getOvertimeEntries(uid: string, monthKey: string): Promise<OvertimeEntry[]> {
  const snapshot = await get(ref(db, `overtime/${uid}/${monthKey}`));
  const data = snapshot.val();
  if (!data) return [];
  return Object.values(data) as OvertimeEntry[];
}

export async function getAllOvertimeEntries(uid: string): Promise<OvertimeEntry[]> {
  const snapshot = await get(ref(db, `overtime/${uid}`));
  const data = snapshot.val();
  if (!data) return [];
  const allEntries: OvertimeEntry[] = [];
  Object.values(data).forEach((monthData: unknown) => {
    if (monthData && typeof monthData === 'object') {
      Object.values(monthData as Record<string, OvertimeEntry>).forEach((entry: OvertimeEntry) => {
        if (entry && entry.id) allEntries.push(entry);
      });
    }
  });
  return allEntries;
}

// Listen to overtime entries in real-time
export function subscribeOvertimeEntries(uid: string, monthKey: string, callback: (entries: OvertimeEntry[]) => void): () => void {
  const entriesRef = ref(db, `overtime/${uid}/${monthKey}`);
  onValue(entriesRef, (snapshot) => {
    const data = snapshot.val();
    if (!data) {
      callback([]);
      return;
    }
    callback(Object.values(data) as OvertimeEntry[]);
  });
  return () => off(entriesRef);
}

// Subscribe to user profile in real-time
export function subscribeUserProfile(uid: string, callback: (profile: UserProfile | null) => void): () => void {
  const userRef = ref(db, `users/${uid}`);
  onValue(userRef, (snapshot) => {
    callback(snapshot.val());
  });
  return () => off(userRef);
}

// ==================== APP CONFIG ====================

export async function getAppConfig(): Promise<Record<string, string>> {
  const snapshot = await get(ref(db, 'config'));
  return snapshot.val() || {};
}

export async function setAppConfig(data: Record<string, string>): Promise<void> {
  await update(ref(db, 'config'), data);
}

export function subscribeAppConfig(callback: (config: Record<string, string>) => void): () => void {
  const configRef = ref(db, 'config');
  onValue(configRef, (snapshot) => {
    callback(snapshot.val() || {});
  });
  return () => off(configRef);
}

// Admin: Get all overtime data for a specific user
export async function getAdminOvertimeData(uid: string): Promise<Record<string, OvertimeEntry[]>> {
  const snapshot = await get(ref(db, `overtime/${uid}`));
  const data = snapshot.val();
  if (!data) return {};
  const result: Record<string, OvertimeEntry[]> = {};
  Object.entries(data).forEach(([monthKey, monthData]: [string, unknown]) => {
    if (monthData && typeof monthData === 'object') {
      result[monthKey] = Object.values(monthData as Record<string, OvertimeEntry>);
    }
  });
  return result;
}

// Month Lock (Feature #5)
export async function toggleMonthLock(uid: string, monthKey: string): Promise<boolean> {
  const snapshot = await get(ref(db, `users/${uid}`));
  const data = snapshot.val();
  if (!data) throw new Error('User not found');
  const lockedMonths: string[] = Array.isArray(data.lockedMonths) ? [...data.lockedMonths] : [];
  const idx = lockedMonths.indexOf(monthKey);
  if (idx >= 0) { lockedMonths.splice(idx, 1); } else { lockedMonths.push(monthKey); }
  await update(ref(db, `users/${uid}`), { lockedMonths });
  return idx < 0; // true = locked, false = unlocked
}



// ==================== FEATURE #12: CUSTOM HOLIDAYS ====================

export interface CustomHoliday {
  id: string;
  date: string;
  name: string;
  rate: number; // multiplier, e.g. 2 for double
}

export async function addCustomHoliday(holiday: Omit<CustomHoliday, 'id'>): Promise<string> {
  const entryRef = push(ref(db, 'holidays'));
  if (!entryRef.key) throw new Error('Failed to generate holiday id');
  const id = entryRef.key;
  await set(entryRef, { ...holiday, id });
  return id;
}

export async function deleteCustomHoliday(holidayId: string): Promise<void> {
  await remove(ref(db, `holidays/${holidayId}`));
}

export async function getCustomHolidays(): Promise<CustomHoliday[]> {
  const snapshot = await get(ref(db, 'holidays'));
  const data = snapshot.val();
  if (!data) return [];
  return Object.values(data) as CustomHoliday[];
}

export function subscribeCustomHolidays(callback: (holidays: CustomHoliday[]) => void): () => void {
  const entriesRef = ref(db, 'holidays');
  onValue(entriesRef, (snapshot) => {
    const data = snapshot.val();
    if (!data) { callback([]); return; }
    callback(Object.values(data) as CustomHoliday[]);
  });
  return () => off(entriesRef);
}








// ==================== FEATURE #21: RATE CHANGE HISTORY ====================

export interface RateChangeLog {
  id: string;
  uid: string;
  field: 'hourlyRate' | 'otRate';
  oldValue: number;
  newValue: number;
  changedAt: string;
}

export async function addRateChangeLog(log: Omit<RateChangeLog, 'id'>): Promise<string> {
  const entryRef = push(ref(db, `rateHistory`));
  if (!entryRef.key) throw new Error('Failed to generate rate log id');
  const id = entryRef.key;
  await set(entryRef, { ...log, id });
  return id;
}

export async function getRateChangeHistory(uid: string): Promise<RateChangeLog[]> {
  const snapshot = await get(ref(db, 'rateHistory'));
  const data: Record<string, unknown> = snapshot.val() || {};
  if (!data) return [];
  const results: RateChangeLog[] = [];
  for (const key of Object.keys(data)) {
    const entry = data[key] as RateChangeLog;
    if (entry && entry.uid === uid) results.push(entry);
  }
  return results.sort((a, b) => b.changedAt.localeCompare(a.changedAt));
}


// ==================== FEATURE #27: ACTIVITY LOG ====================

export interface ActivityLog {
  id: string;
  uid: string;
  userName: string;
  action: 'add_entry' | 'edit_entry' | 'delete_entry' | 'login' | 'profile_update' | 'rate_change' | 'admin_edit_entry' | 'admin_add_entry' | 'admin_rate_set' | 'payment_status';
  details: string;
  timestamp: string;
  monthKey?: string;
}

export async function logActivity(data: Omit<ActivityLog, 'id'>): Promise<void> {
  const entryRef = push(ref(db, 'activityLogs'));
  if (!entryRef.key) throw new Error('Failed to generate activity log id');
  await set(entryRef, { ...data, id: entryRef.key });
}

export async function getActivityLogs(limit?: number): Promise<ActivityLog[]> {
  const snapshot = await get(ref(db, 'activityLogs'));
  const data = snapshot.val();
  if (!data) return [];
  let logs = Object.values(data) as ActivityLog[];
  logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  if (limit) logs = logs.slice(0, limit);
  return logs;
}


// ==================== FEATURE #30: PAYMENT STATUS ====================

export interface PaymentStatus {
  monthKey: string;
  status: 'paid' | 'unpaid';
  paidAt?: string;
  note?: string;
}

export async function setPaymentStatus(uid: string, monthKey: string, status: PaymentStatus): Promise<void> {
  await set(ref(db, `payments/${uid}/${monthKey}`), status);
}

export async function getPaymentStatuses(): Promise<Record<string, Record<string, PaymentStatus>>> {
  const snapshot = await get(ref(db, 'payments'));
  const data = snapshot.val();
  if (!data) return {};
  return data as Record<string, Record<string, PaymentStatus>>;
}

export async function getUserPaymentStatuses(uid: string): Promise<Record<string, PaymentStatus>> {
  const snapshot = await get(ref(db, `payments/${uid}`));
  const data = snapshot.val();
  if (!data) return {};
  return data as Record<string, PaymentStatus>;
}


// ==================== ADMIN ENTRY MANAGEMENT (#28) ====================

export async function adminAddOvertimeEntry(uid: string, entry: Omit<OvertimeEntry, 'id' | 'createdAt'>): Promise<string> {
  const entryRef = push(ref(db, `overtime/${uid}/${entry.date.substring(0, 7)}`));
  if (!entryRef.key) throw new Error('Failed to generate entry id');
  const id = entryRef.key;
  await set(entryRef, { ...entry, id, createdAt: new Date().toISOString() });
  return id;
}

export async function adminDeleteOvertimeEntry(uid: string, monthKey: string, entryId: string): Promise<void> {
  await remove(ref(db, `overtime/${uid}/${monthKey}/${entryId}`));
}

// ==================== ADMIN USER CRUD ====================

/** Admin: create a new user profile directly (used when admin adds a user without going through Firebase Auth signup). */
export async function adminCreateUser(uid: string, data: Omit<UserProfile, 'uid'>): Promise<void> {
  await set(ref(db, `users/${uid}`), { ...data, uid });
}

/** Admin: delete a user's overtime data alongside their profile. */
export async function adminDeleteUserCompletely(uid: string): Promise<void> {
  await remove(ref(db, `users/${uid}`));
  await remove(ref(db, `overtime/${uid}`));
  await remove(ref(db, `payments/${uid}`));
}

// ==================== ADMIN HOLIDAY CRUD ====================

export async function adminUpdateHoliday(holidayId: string, data: Partial<CustomHoliday>): Promise<void> {
  await update(ref(db, `holidays/${holidayId}`), data);
}

// ==================== ADMIN PAYMENT STATUS CRUD ====================

export async function adminDeletePaymentStatus(uid: string, monthKey: string): Promise<void> {
  await remove(ref(db, `payments/${uid}/${monthKey}`));
}

// ==================== ADMIN ACTIVITY LOG MANAGEMENT ====================

export async function adminClearActivityLogs(): Promise<void> {
  await remove(ref(db, 'activityLogs'));
}

export async function adminDeleteActivityLog(logId: string): Promise<void> {
  await remove(ref(db, `activityLogs/${logId}`));
}

export function subscribeActivityLogs(callback: (logs: ActivityLog[]) => void): () => void {
  const logsRef = ref(db, 'activityLogs');
  onValue(logsRef, (snapshot) => {
    const data = snapshot.val();
    if (!data) { callback([]); return; }
    const logs = Object.values(data) as ActivityLog[];
    logs.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    callback(logs);
  });
  return () => off(logsRef);
}

// ==================== SYSTEM CONTROL (Admin Panel → full system control) ====================

/** All keys stored under the RTDB `config` node (site, GitHub, system). */
export interface SystemConfig extends GithubConfig {
  siteTitle?: string;
  siteDescription?: string;
  siteFooter?: string;
  siteLogo?: string;
  /** Site-wide announcement banner shown to every user. Empty = hidden. */
  announcementText?: string;
  /** 'true' | 'false' */
  announcementEnabled?: string;
  /** 'true' → non-admin users see a maintenance screen. */
  maintenanceMode?: string;
  /** 'en' | 'bn' — default UI language for new visitors. */
  defaultLanguage?: string;
}

/** Partial-update any config keys (site, GitHub, announcement, maintenance…). */
export async function updateSystemConfig(data: Partial<SystemConfig>): Promise<void> {
  await update(ref(db, 'config'), data);
}

/** Real-time subscription to every payment status (admin overview). */
export function subscribePaymentStatuses(callback: (data: Record<string, Record<string, PaymentStatus>>) => void): () => void {
  const payRef = ref(db, 'payments');
  onValue(payRef, (snapshot) => {
    callback((snapshot.val() || {}) as Record<string, Record<string, PaymentStatus>>);
  });
  return () => off(payRef);
}

/** Real-time subscription to the whole users collection (admin panel). */
export function subscribeAllUsers(callback: (users: UserProfile[]) => void): () => void {
  const usersRef = ref(db, 'users');
  onValue(usersRef, (snapshot) => {
    const data = snapshot.val();
    callback(data ? (Object.values(data) as UserProfile[]) : []);
  });
  return () => off(usersRef);
}

/** Admin: send a Firebase password-reset email to any user by email address. */
export async function adminSendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email);
}

/** Admin: wipe a user's overtime + payment data but keep their profile. */
export async function adminClearUserData(uid: string): Promise<void> {
  await remove(ref(db, `overtime/${uid}`));
  await remove(ref(db, `payments/${uid}`));
}

/** Admin: remove one rate-history record. */
export async function adminDeleteRateLog(logId: string): Promise<void> {
  await remove(ref(db, `rateHistory/${logId}`));
}

/** Admin: clear the whole rate-change history. */
export async function adminClearRateHistory(): Promise<void> {
  await remove(ref(db, 'rateHistory'));
}

export interface BackupPayload {
  exportedAt: string;
  app: string;
  version: number;
  users: UserProfile[];
  overtime: Record<string, Record<string, OvertimeEntry[]>>;
  payments: Record<string, Record<string, PaymentStatus>>;
  holidays: CustomHoliday[];
  config?: Record<string, unknown>;
}

/** Admin: restore a backup produced by downloadBackup(). Overwrites matching paths. */
export async function restoreBackup(payload: BackupPayload): Promise<void> {
  const updates: Record<string, unknown> = {};
  if (Array.isArray(payload.users)) {
    for (const u of payload.users) {
      if (u && u.uid) updates[`users/${u.uid}`] = u;
    }
  }
  if (payload.overtime && typeof payload.overtime === 'object') {
    for (const [uid, months] of Object.entries(payload.overtime)) {
      if (months && typeof months === 'object') {
        for (const [mk, entries] of Object.entries(months)) {
          if (Array.isArray(entries)) {
            for (const e of entries) {
              if (e && e.id) updates[`overtime/${uid}/${mk}/${e.id}`] = e;
            }
          }
        }
      }
    }
  }
  if (payload.payments && typeof payload.payments === 'object') {
    for (const [uid, months] of Object.entries(payload.payments)) {
      if (months && typeof months === 'object') updates[`payments/${uid}`] = months;
    }
  }
  if (Array.isArray(payload.holidays)) {
    for (const h of payload.holidays) {
      if (h && h.id) updates[`holidays/${h.id}`] = h;
    }
  }
  if (payload.config && typeof payload.config === 'object') {
    updates['config'] = payload.config;
  }
  if (Object.keys(updates).length === 0) throw new Error('Backup contains no restorable data');
  await update(ref(db), updates);
}

