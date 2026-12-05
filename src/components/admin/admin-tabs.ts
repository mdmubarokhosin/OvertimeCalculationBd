'use client';

/** Admin panel tab definitions — single source of truth for sidebar + tabs. */

export type AdminTab =
  | 'dashboard'
  | 'users'
  | 'overtime'
  | 'holidays'
  | 'reports'
  | 'salary-slip'
  | 'activity'
  | 'settings';

export interface AdminTabDef {
  id: AdminTab;
  /** i18n key for the title */
  key: string;
  /** i18n key for the description */
  descKey: string;
}

export const ADMIN_TABS: AdminTabDef[] = [
  { id: 'dashboard', key: 'tabDashboard', descKey: 'tabDashboardDesc' },
  { id: 'users', key: 'tabUsers', descKey: 'tabUsersDesc' },
  { id: 'overtime', key: 'tabOvertime', descKey: 'tabOvertimeDesc' },
  { id: 'holidays', key: 'tabHolidays', descKey: 'tabHolidaysDesc' },
  { id: 'reports', key: 'tabReports', descKey: 'tabReportsDesc' },
  { id: 'salary-slip', key: 'tabSlip', descKey: 'tabSlipDesc' },
  { id: 'activity', key: 'tabActivity', descKey: 'tabActivityDesc' },
  { id: 'settings', key: 'tabSettings', descKey: 'tabSettingsDesc' },
];
