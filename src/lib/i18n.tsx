'use client';

/**
 * Language / i18n system — English (default) + Bangla, fully functional.
 *
 * - Every UI string (labels, messages, errors) comes from the dictionaries below.
 * - Every number shown to the user is converted: English → Western digits,
 *   Bangla → Bengali digits (০-৯). Dates, month names and day names are
 *   converted too (see utils.ts lang-aware helpers).
 * - The choice is persisted in localStorage (`ot-lang`) and defaults to
 *   English. An inline init script in layout.tsx applies it before first
 *   paint so there is no language flash.
 */

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { setCurrentLang } from './utils';

export type Lang = 'en' | 'bn';

const LANG_KEY = 'ot-lang';

// ==================== DICTIONARY ====================
// Each key maps to [english, bangla].

const DICT: Record<string, [string, string]> = {
  // ---------- Common ----------
  appName: ['Overtime Tracker BD', 'Overtime Tracker BD'],
  loading: ['Loading...', 'লোড হচ্ছে...'],
  cancel: ['Cancel', 'বাতিল'],
  save: ['Save', 'সংরক্ষণ'],
  saving: ['Saving...', 'সংরক্ষণ হচ্ছে...'],
  saveChanges: ['Save changes', 'সংরক্ষণ করুন'],
  add: ['Add', 'যোগ করুন'],
  adding: ['Adding...', 'যোগ হচ্ছে...'],
  edit: ['Edit', 'এডিট'],
  delete: ['Delete', 'মুছুন'],
  deleting: ['Deleting...', 'মুছছে...'],
  close: ['Close', 'বন্ধ করুন'],
  yes: ['Yes', 'হ্যাঁ'],
  confirm: ['Confirm', 'নিশ্চিত করুন'],
  confirmDelete: ['Yes, delete', 'হ্যাঁ, মুছুন'],
  confirmTitle: ['Confirm', 'নিশ্চিত করুন'],
  actions: ['Actions', 'অ্যাকশন'],
  details: ['Details', 'বিস্তারিত'],
  search: ['Search...', 'সার্চ করুন...'],
  refresh: ['Refresh', 'রিফ্রেশ'],
  export: ['Export', 'এক্সপোর্ট'],
  import: ['Import', 'ইমপোর্ট'],
  optional: ['optional', 'ঐচ্ছিক'],
  date: ['Date', 'তারিখ'],
  day: ['Day', 'দিন'],
  days: ['days', 'দিন'],
  hours: ['hours', 'ঘণ্টা'],
  hour: ['hour', 'ঘণ্টা'],
  note: ['Note', 'নোট'],
  noteOptional: ['Note (optional)', 'নোট (ঐচ্ছিক)'],
  notePlaceholder: ['Write any special note...', 'কোনো বিশেষ নোট থাকলে লিখুন...'],
  rate: ['Rate', 'রেট'],
  perHour: ['/hour', '/ঘণ্টা'],
  total: ['Total', 'মোট'],
  money: ['Money', 'টাকা'],
  name: ['Name', 'নাম'],
  email: ['Email', 'ইমেইল'],
  password: ['Password', 'পাসওয়ার্ড'],
  role: ['Role', 'রোল'],
  status: ['Status', 'স্ট্যাটাস'],
  active: ['Active', 'সক্রিয়'],
  inactive: ['Inactive', 'নিষ্ক্রিয়'],
  admin: ['Admin', 'Admin'],
  user: ['User', 'User'],
  month: ['Month', 'মাস'],
  year: ['Year', 'বছর'],
  allMonths: ['All months', 'সব মাস'],
  shift: ['Shift', 'Shift'],
  overtime: ['Overtime', 'ওভারটাইম'],
  holiday: ['Holiday', 'ছুটি'],
  language: ['Language', 'ভাষা'],
  languageDesc: ['Switch the entire app between English and Bangla — all text and numbers are converted', 'পুরো অ্যাপ ইংরেজি ও বাংলার মধ্যে পরিবর্তন করুন — সব লেখা ও সংখ্যা রুপান্তর হয়'],
  english: ['English', 'English'],
  bangla: ['Bangla', 'বাংলা'],
  unknownError: ['Unknown error', 'অজানা ত্রুটি'],
  updateSuccess: ['Updated successfully', 'আপডেট হয়েছে'],
  updateFailed: ['Update failed', 'আপডেটে সমস্যা'],
  loadFailed: ['Failed to load data', 'ডাটা লোডে সমস্যা'],
  noData: ['No data', 'কোনো ডাটা নেই'],
  logout: ['Logout', 'লগআউট'],
  logoutDesc: ['Sign out of your account', 'আপনার একাউন্ট থেকে সাইন আউট করুন'],

  // ---------- Sync / offline ----------
  syncing: ['Syncing data...', 'ডাটা সিঙ্ক হচ্ছে...'],
  offlineBanner: ['No internet — you are offline', 'ইন্টারনেট নেই — অফলাইন মোডে আছেন'],
  pendingCount: ['({n} pending)', '({n}টি পেন্ডিং)'],
  syncSuccess: ['{n} entries synced successfully', '{n}টি এন্ট্রি সফলভাবে সিঙ্ক হয়েছে'],
  syncFailed: ['{n} entries failed to sync', '{n}টি এন্ট্রি সিঙ্ক ব্যর্থ'],
  syncError: ['Sync problem occurred', 'সিঙ্কে সমস্যা হয়েছে'],

  // ---------- Login / register ----------
  login: ['Login', 'লগইন'],
  register: ['Registration', 'রেজিস্ট্রেশন'],
  registerBtn: ['Register', 'রেজিস্ট্রেশন করুন'],
  loginBtn: ['Login', 'লগইন করুন'],
  yourName: ['Your name', 'আপনার নাম'],
  enterName: ['Enter your name', 'আপনার নাম লিখুন'],
  dutyStart: ['Duty start', 'ডিউটি শুরু'],
  dutyHours: ['Duty hours', 'ডিউটি ঘণ্টা'],
  forgotPassword: ['Forgot password?', 'পাসওয়ার্ড ভুলে গেছেন?'],
  errNameRequired: ['Please enter your name', 'নাম লিখুন'],
  errWrongCredentials: ['Wrong email or password', 'ইমেইল বা পাসওয়ার্ড ভুল হয়েছে'],
  errEmailInUse: ['An account already exists with this email', 'এই ইমেইল দিয়ে আগেই একাউন্ট আছে'],
  errWeakPassword: ['Password must be at least 6 characters', 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে'],
  errInvalidEmail: ['Please enter a valid email', 'সঠিক ইমেইল লিখুন'],
  errTooManyRequests: ['Too many attempts. Please try again later', 'অনেকবার চেষ্টা করেছেন। কিছুক্ষণ পর আবার চেষ্টা করুন'],
  errGeneric: ['Something went wrong. Please try again', 'কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন'],
  errEmailRequired: ['Please enter your email', 'ইমেইল লিখুন'],
  resetLinkSent: ['Reset link sent to your email', 'রিসেট লিঙ্ক ইমেইলে পাঠানো হয়েছে'],
  resetLinkError: ['Failed to send reset email', 'রিসেট ইমেইল পাঠাতে সমস্যা হয়েছে'],
  accountDeactivated: ['Your account has been deactivated. Please contact your admin.', 'আপনার একাউন্ট নিষ্ক্রিয় করা হয়েছে। অনুগ্রহ করে এডমিনের সাথে যোগাযোগ করুন।'],
  accountDeactivatedTitle: ['Account deactivated', 'একাউন্ট নিষ্ক্রিয়'],

  // ---------- User dashboard ----------
  totalSalary: ['Total salary', 'মোট বেতন'],
  shiftMoney: ['Shift money', 'শিফট টাকা'],
  otMoney: ['OT money', 'OT টাকা'],
  weeklyMoney: ['{name} money', '{name} টাকা'],
  weeklyHours: ['{name} hours', '{name} ঘণ্টা'],
  totalShift: ['Total shift', 'মোট শিফট'],
  totalOvertime: ['Total overtime', 'মোট ওভারটাইম'],
  entries: ['Entries', 'এন্ট্রি'],
  avgOT: ['Avg OT', 'গড় OT'],
  hoursPerDay: ['hours/day', 'ঘণ্টা/দিন'],
  tabChart: ['Chart', 'চার্ট'],
  tabComparison: ['Comparison', 'তুলনা'],
  tabWeekly: ['Weekly', 'সাপ্তাহিক'],
  tabAbsent: ['Absent', 'অনুপস্থিতি'],
  tabYearly: ['Yearly', 'বার্ষিক'],
  incomeBreakdown: ['Income breakdown', 'আয় বিন্যাস'],
  monthlyIncomeBreakdown: ['Monthly salary breakdown', 'মাসিক বেতন বিন্যাস'],
  prevMonth: ['Previous month', 'আগের মাস'],
  current: ['Current', 'বর্তমান'],
  otHours: ['OT hours', 'OT ঘণ্টা'],
  shiftHours: ['Shift hours', 'Shift ঘণ্টা'],
  week: ['Week {n}', 'সপ্তাহ {n}'],
  noEntriesMonth: ['No entries this month', 'এই মাসে কোনো এন্ট্রি নেই'],
  workedAllDays: ['You worked all days!', 'সব দিন কাজ করেছেন!'],
  exceptWeekly: ['(except {name})', '({name} বাদ)'],
  absentDaysCount: ['{n} days without work', '{n} দিন কাজ করেননি'],
  totalHours: ['Total hours', 'মোট ঘণ্টা'],
  totalEntries: ['Total entries', 'মোট এন্ট্রি'],
  monthEntries: ["This month's entries", 'এই মাসের এন্ট্রি'],
  entriesCount: ['{n} days', '{n} দিন'],
  addEntriesHint: ['Tap any date on the calendar to add an entry', 'ক্যালেন্ডারের তারিখে ক্লিক করে এন্ট্রি যোগ করুন'],
  doubleRate: ['×2 double', '×২ ডবল'],
  csvDownload: ['CSV download', 'CSV ডাউনলোড'],
  excelDownload: ['Excel download', 'Excel ডাউনলোড'],
  pdfReport: ['PDF report', 'PDF রিপোর্ট'],
  salarySlip: ['Salary slip', 'সালারি স্লিপ'],
  bulkEntry: ['Bulk entry', 'বাল্ক এন্ট্রি'],
  rateHistory: ['Rate history', 'রেট হিস্ট্রি'],
  monthLocked: ['This month is locked — editing is not possible', 'এই মাস লক করা আছে — সম্পাদনা সম্ভব নয়'],
  monthLockedBanner: ['Entries for this month are locked — editing is not possible', 'এই মাসের এন্ট্রি লক করা আছে — সম্পাদনা সম্ভব নয়'],
  editEntry: ['Edit entry', 'এন্ট্রি সম্পাদনা'],
  newEntry: ['New entry', 'নতুন এন্ট্রি'],
  dateLabel: ['Date:', 'তারিখ:'],
  shiftStart: ['Shift start', 'শিফট শুরু'],
  shiftEnd: ['Shift end', 'শিফট শেষ'],
  breakCalc: ['Total {a}h - {b}h break = work {c}h', 'মোট {a}h - {b}h বিরতি = কাজ {c}h'],
  otHoursLabel: ['OT hours', 'OT ঘণ্টা'],
  shiftHoursLabel: ['Shift hours', 'Shift ঘণ্টা'],
  doubleBasic: ['(×2 basic)', '(×2 বেসিক)'],
  sundayBanner: ['{name} — everything counts double', '{name} — সব ডবল হিসাব'],
  sundayBannerDesc: ['Shift and OT both count at double the basic rate (×2 × {rate})', 'শিফট ও OT সব বেসিক রেটের ডবল হবে (×2 × {rate})'],
  holidayBanner: ['{name} — ×{rate} calculation', '{name} — ×{rate} হিসাব'],
  holidayBannerDesc: ['Shift and OT count at {rate} times the basic rate (×{rate} × {rate2})', 'শিফট ও OT বেসিক রেটের {rate} গুণ হবে (×{rate} × {rate2})'],
  copyEntry: ['Copy entry', 'এন্ট্রি কপি করুন'],
  copySource: ['Source:', 'সূত্র:'],
  newDate: ['New date', 'নতুন তারিখ'],
  copy: ['Copy', 'কপি করুন'],
  startDate: ['Start date', 'শুরু তারিখ'],
  endDate: ['End date', 'শেষ তারিখ'],
  skipWeekly: ['Skip {name}', '{name} বাদ দিন'],
  notePlaceholderShort: ['Write a note...', 'নোট লিখুন...'],
  csvImport: ['CSV import', 'CSV ইমপোর্ট'],
  csvPasteHint: ['Paste CSV data here (header: date,day,OT hours,Shift hours,...)', 'CSV ডাটা এখানে পেস্ট করুন (হেডার: তারিখ,দিন,OT ঘণ্টা,Shift ঘণ্টা,...)'],
  rateChangeHistory: ['Rate change history', 'রেট চেঞ্জ হিস্ট্রি'],
  noRateChanges: ['No rate changes', 'কোনো রেট পরিবর্তন নেই'],
  basicRate: ['Basic rate', 'বেসিক রেট'],
  otRate: ['OT rate', 'OT রেট'],

  // ---------- Dashboard toasts ----------
  toastEntryUpdated: ['Entry updated', 'এন্ট্রি আপডেট হয়েছে'],
  toastEntryAdded: ['New entry added', 'নতুন এন্ট্রি যোগ হয়েছে'],
  toastSaveFailed: ['Failed to save', 'সংরক্ষণে সমস্যা হয়েছে'],
  toastEntryDeleted: ['Entry deleted', 'এন্ট্রি মুছে ফেলা হয়েছে'],
  toastDeleteFailed: ['Failed to delete', 'মুছতে সমস্যা হয়েছে'],
  toastSavedOffline: ['Saved offline — will sync when online', 'অফলাইনে সংরক্ষিত — অনলাইনে সিঙ্ক হবে'],
  toastDeletedOffline: ['Deleted offline', 'অফলাইনে মুছে ফেলা হয়েছে'],
  toastCopiedOffline: ['Copied offline', 'অফলাইনে কপি হয়েছে'],
  toastEntryCopied: ['Entry copied', 'এন্ট্রি কপি হয়েছে'],
  toastCopyFailed: ['Failed to copy', 'কপিতে সমস্যা'],
  toastSelectDate: ['Please select a date', 'তারিখ নির্বাচন করুন'],
  toastEndBeforeStart: ['End date is before start date', 'শেষ তারিখ শুরুর আগে'],
  toastBulkAdded: ['{n} entries added', '{n}টি এন্ট্রি যোগ হয়েছে'],
  toastBulkFailed: ['Bulk entry failed', 'বাল্ক এন্ট্রিতে সমস্যা'],
  toastExcelDownloaded: ['Excel file downloaded', 'Excel ফাইল ডাউনলোড হয়েছে'],
  toastExcelFailed: ['Failed to create Excel file', 'Excel তৈরিতে সমস্যা হয়েছে'],
  toastCSVDownloaded: ['CSV downloaded', 'CSV ডাউনলোড হয়েছে'],
  toastPasteCSV: ['Please paste CSV data', 'CSV ডাটা পেস্ট করুন'],
  toastImported: ['{n} entries imported', '{n}টি এন্ট্রি ইমপোর্ট হয়েছে'],
  toastImportedSkipped: ['{n} entries imported, {m} skipped', '{n}টি এন্ট্রি ইমপোর্ট হয়েছে, {m}টি বাদ দেওয়া হয়েছে'],
  toastHistoryFailed: ['Failed to load history', 'হিস্ট্রি লোডে সমস্যা'],
  toastDateHasEntry: ['An entry already exists on this date', 'এই তারিখে এন্ট্রি আছে'],
  toastCopyWeekly: ['Cannot copy to {name}', '{name} তে কপি করা যাবে না'],
  notificationBody: ["You haven't added today's entry! Don't forget to add it.", 'আজকের এন্ট্রি করেননি! এন্ট্রি করতে ভুলবেন না।'],
  deleteEntryConfirm: ['Delete the entry for "{date}"?', '"{date}" এর এন্ট্রি মুছে ফেলতে চান?'],

  // ---------- Password modal ----------
  changePassword: ['Change password', 'পাসওয়ার্ড পরিবর্তন'],
  currentPassword: ['Current password', 'বর্তমান পাসওয়ার্ড'],
  newPassword: ['New password', 'নতুন পাসওয়ার্ড'],
  confirmNewPassword: ['Confirm new password', 'নতুন পাসওয়ার্ড নিশ্চিত করুন'],
  atLeast6: ['At least 6 characters', 'কমপক্ষে ৬ অক্ষর'],
  writeAgain: ['Write again', 'আবার লিখুন'],
  change: ['Change', 'পরিবর্তন করুন'],
  errNewPassShort: ['New password must be at least 6 characters', 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে'],
  errPassMismatch: ['New passwords do not match', 'নতুন পাসওয়ার্ড দুইবার মিলছে না'],
  errLoginRequired: ['Please log in to change your password', 'লগইন করা অবস্থায় পাসওয়ার্ড পরিবর্তন করুন'],
  toastPassChanged: ['Password changed successfully', 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে'],
  errWrongCurrentPass: ['Current password is wrong', 'বর্তমান পাসওয়ার্ড ভুল হয়েছে'],
  errPassWeak: ['New password is too weak', 'নতুন পাসওয়ার্ড দুর্বল'],
  errPassChangeFailed: ['Failed to change password', 'পাসওয়ার্ড পরিবর্তনে সমস্যা হয়েছে'],

  // ---------- Holiday modal ----------
  customHoliday: ['Custom holiday', 'কাস্টম হলিডে'],
  noCustomHolidays: ['No custom holidays', 'কোনো কাস্টম ছুটি নেই'],
  addNewHoliday: ['Add a new holiday', 'নতুন ছুটি যোগ করুন'],
  holidayNamePlaceholder: ['Holiday name (e.g. Eid ul-Fitr)', 'ছুটির নাম (যেমন: ঈদুল ফিতর)'],
  x2double: ['×2 double', '×২ ডবল'],
  x15: ['×1.5', '×১.৫'],
  x3: ['×3', '×৩'],
  errDateNameRequired: ['Please enter date and name', 'তারিখ ও নাম লিখুন'],
  errAlreadyWeekly: ['{name} already has double rate', '{name} আগে থেকেই ডবল রেটে আছে'],
  toastHolidayAdded: ['Holiday added', 'ছুটি যোগ হয়েছে'],
  toastHolidayAddFailed: ['Failed to add holiday', 'যোগ করতে সমস্যা'],
  toastHolidayDeleted: ['Holiday deleted', 'ছুটি মুছে ফেলা হয়েছে'],
  toastHolidayDeleteFailed: ['Failed to delete holiday', 'মুছতে সমস্যা'],

  // ---------- Profile ----------
  profile: ['Profile', 'প্রোফাইল'],
  changeName: ['Change name', 'নাম পরিবর্তন'],
  changePasswordBtn: ['Change password', 'পাসওয়ার্ড পরিবর্তন করুন'],
  resetViaEmail: ['Get a password reset link by email', 'ইমেইলের মাধ্যমে পাসওয়ার্ড রিসেট লিঙ্ক পান'],
  sendResetLink: ['Send reset link', 'রিসেট লিঙ্ক পাঠান'],
  resetLinkSentShort: ['Reset link sent', 'রিসেট লিঙ্ক পাঠানো হয়েছে'],
  accountInfo: ['Account info', 'একাউন্ট তথ্য'],
  accountCreated: ['Account created', 'একাউন্ট তৈরি'],
  userGuide: ['User guide', 'ইউজার গাইড'],
  userGuideDesc: ['Learn about all the features of the app and how to use them', 'অ্যাপের সমস্ত ফিচার ও ব্যবহার পদ্ধতি জানুন'],
  errPhotoSize: ['Photo must be less than 5MB', 'ছবি ৫MB এর কম হতে হবে'],
  toastPhotoUploaded: ['Photo uploaded', 'ছবি আপলোড হয়েছে'],
  toastPhotoSavedBase64: ['Photo saved (Base64)', 'ছবি সংরক্ষিত হয়েছে (Base64)'],
  toastPhotoFailed: ['Photo upload failed: ', 'ছবি আপলোডে সমস্যা: '],
  toastNameUpdated: ['Name updated', 'নাম আপডেট হয়েছে'],
  toastNameUpdateFailed: ['Failed to update name', 'নাম আপডেটে সমস্যা'],

  // ---------- Settings (user) ----------
  settings: ['Settings', 'সেটিংস'],
  dutySettings: ['Duty settings', 'ডিউটি সেটিংস'],
  weeklyHoliday: ['Weekly holiday', 'সাপ্তাহিক ছুটি'],
  weeklyHolidayDesc: ['Double rate (×2) applies on selected days', 'নির্বাচিত দিনে ডবল রেট (×2) প্রযোজ্য হবে'],
  mealBreak: ['Meal break', 'খাবার বিরতি'],
  mealBreakDesc: ['hours (deducted from shift time)', 'ঘণ্টা (শিফট সময় থেকে বাদ যাবে)'],
  mealBreakExample: ['e.g. 8:00AM-5:00PM = 9 hours - 1 hour break = 8 work hours', 'যেমন: ৮:০০AM-৫:০০PM = ৯ ঘণ্টা - ১ ঘণ্টা বিরতি = ৮ ঘণ্টা কাজ'],
  rateSettings: ['Rate settings', 'রেট সেটিংস'],
  basicRateHour: ['Basic rate (hour)', 'বেসিক রেট (ঘণ্টা)'],
  otRateHour: ['OT rate (hour)', 'OT রেট (ঘণ্টা)'],
  weeklyDoubleNote: ['{name}: everything counts at double the basic rate (shift + OT all ×2)', '{name}: সব হিসাব বেসিক রেটের ডবল হবে (শিফট + OT সব ×2)'],
  monthStartDate: ['Month start date', 'মাসের সূচনা তারিখ'],
  monthStartDesc: ['Select the date from which your company starts counting the month. Default: the 1st.', 'আপনার কোম্পানি যে তারিখ থেকে মাসের হিসাব শুরু করে সেটি নির্বাচন করুন। ডিফল্ট: ১ তারিখ।'],
  cycleNormal: ['1st (normal calendar)', '১ তারিখ (নরমাল ক্যালেন্ডার)'],
  cycleFrom: ['From {d}', '{d} তারিখ থেকে (পরবর্তী {x} তারিখ পর্যন্ত)'],
  cycleInfo: ['Calendar starts on the {d} and shows up to the {x} of the next month', 'ক্যালেন্ডার {d} তারিখ থেকে শুরু হয়ে পরবর্তী মাসের {x} তারিখ পর্যন্ত দেখাবে'],
  manageHolidays: ['Manage holidays', 'হলিডে ম্যানেজ করুন'],
  addSpecialDays: ['Add special days or holiday dates', 'বিশেষ দিবস বা ছুটির তারিখ যোগ করুন'],
  appearance: ['Appearance', 'অ্যাপিয়ারেন্স'],
  darkMode: ['Dark mode', 'ডার্ক মোড'],
  lightMode: ['Light mode', 'লাইট মোড'],
  themeDesc: ['Choose the theme to your liking', 'আপনার পছন্দ অনুযায়ী থিম সিলেক্ট করুন'],
  emailNotification: ['Email notification', 'ইমেইল নোটিফিকেশন'],
  monthlySalaryReport: ['Monthly salary report', 'মাসিক সালারি রিপোর্ট'],
  emailNotifDesc: ['Receive the salary report by email at the end of the month', 'মাস শেষে সালারি রিপোর্ট ইমেইলে পাবেন'],
  notifOn: ['Notifications turned on', 'নোটিফিকেশন চালু হয়েছে'],
  notifOff: ['Notifications turned off', 'নোটিফিকেশন বন্ধ হয়েছে'],

  // ---------- User guide ----------
  guideTitle: ['User guide', 'ইউজার গাইড'],
  guideHeroTitle: ['Overtime calculation guide', 'ওভারটাইম ক্যালকুলেশন গাইড'],
  guideHeroDesc: ['All features of this app and how to use them are explained in detail below', 'এই অ্যাপের সমস্ত ফিচার ও ব্যবহার পদ্ধতি নিচে বিস্তারিত দেওয়া হলো'],
  guideFeatures: ['20+ features', '২০+ ফিচার'],
  guideSections: ['6 sections', '৬টি সেকশন'],
  guideTopics: ['{n} topics', '{n}টি টপিক'],
  guideFooter: ['If you have any problem, contact the Admin or reset your password from the profile page', 'কোনো সমস্যা হলে Admin কে জানান অথবা প্রোফাইল পেজ থেকে পাসওয়ার্ড রিসেট করুন'],

  // ---------- Error boundary ----------
  errBoundaryTitle: ['Something went wrong', 'কিছু সমস্যা হয়েছে'],
  errBoundaryDesc: ['An unexpected error occurred in the app. Reload the page and try again.', 'অ্যাপে একটি অপ্রত্যাশিত ত্রুটি ঘটেছে। পেজ রিলোড করে আবার চেষ্টা করুন।'],
  reloadPage: ['Reload page', 'পেজ রিলোড করুন'],

  // ---------- Admin: sidebar / header ----------
  adminPanel: ['Admin Panel', 'Admin Panel'],
  menuOpen: ['Open menu', 'মেনু খুলুন'],
  notifications: ['Notifications', 'নোটিফিকেশন'],
  goLight: ['Switch to light mode', 'লাইট মোডে যান'],
  goDark: ['Switch to dark mode', 'ডার্ক মোডে যান'],
  groupOverview: ['Overview', 'Overview'],
  groupManagement: ['Management', 'Management'],
  groupSystem: ['System', 'System'],
  tabDashboard: ['Dashboard', 'ড্যাশবোর্ড'],
  tabDashboardDesc: ['Statistics and summary', 'পরিসংখ্যান ও সারসংক্ষেপ'],
  tabUsers: ['User management', 'ইউজার ম্যানেজমেন্ট'],
  tabUsersDesc: ['All users and roles', 'সকল ইউজার ও রোল'],
  tabOvertime: ['Overtime entries', 'ওভারটাইম এন্ট্রি'],
  tabOvertimeDesc: ['Add/edit/delete entries', 'এন্ট্রি যোগ/এডিট/মুছুন'],
  tabHolidays: ['Custom holidays', 'কাস্টম হলিডে'],
  tabHolidaysDesc: ['Holiday days and rates', 'ছুটির দিন ও রেট'],
  tabReports: ['Consolidated report', 'কনসোলিডেটেড রিপোর্ট'],
  tabReportsDesc: ['All users monthly calculation', 'সব ইউজারের মাসিক হিসাব'],
  tabSlip: ['Salary slip', 'সালারি স্লিপ'],
  tabSlipDesc: ['Bulk and single slip generation', 'বাল্ক ও একক স্লিপ জেনারেশন'],
  tabActivity: ['Activity log', 'অ্যাক্টিভিটি লগ'],
  tabActivityDesc: ['History of all actions', 'সকল কার্যক্রমের ইতিহাস'],
  tabSettings: ['Settings', 'সেটিংস'],
  tabSettingsDesc: ['Site config and API', 'সাইট কনফিগ ও API'],

  // ---------- Admin: dashboard ----------
  totalUsers: ['Total users', 'মোট ইউজার'],
  registeredUsers: ['Registered users', 'নিবন্ধিত ইউজার'],
  activeUsers: ['Active users', 'সক্রিয় ইউজার'],
  activeRate: ['Active rate', 'সক্রিয় হার'],
  adminAccounts: ['Admin accounts', 'অ্যাডমিন অ্যাকাউন্ট'],
  admins: ['Admins', 'অ্যাডমিন'],
  avgBasicRate: ['Avg basic rate', 'গড় বেসিক রেট'],
  avgPerHour: ['Average per hour', 'প্রতি ঘণ্টা গড়'],
  top5Title: ['Top 5 users — basic rate vs OT rate', 'শীর্ষ ৫ ইউজার — বেসিক রেট বনাম OT রেট'],
  top5Desc: ['Comparison of users with the highest basic rates', 'সর্বোচ্চ বেসিক রেট পাওয়া ইউজারদের তুলনা'],
  roleDistribution: ['User role distribution', 'ইউজার রোল বিতরণ'],
  roleDistributionDesc: ['Admin vs regular user', 'অ্যাডমিন বনাম সাধারণ ইউজার'],
  noUsers: ['No users', 'কোনো ইউজার নেই'],
  recentUsers: ['Recent users', 'সাম্প্রতিক ইউজার'],
  recentUsersDesc: ['5 most recently registered users', 'সর্বশেষ নিবন্ধিত ৫ জন ইউজার'],
  joined: ['Joined', 'যোগ দিয়েছে'],
  viewDetails: ['Details', 'বিস্তারিত'],
  peopleCount: ['{n} people', '{n} জন'],
  systemStatsTitle: ['This month system-wide', 'এই মাসের সিস্টেম হিসাব'],
  systemStatsDesc: ['Total overtime, salary and entries across all users', 'সকল ইউজারের মোট ওভারটাইম, বেতন ও এন্ট্রি'],
  sysTotalOT: ['Total OT hours', 'মোট OT ঘণ্টা'],
  sysTotalSalary: ['Total salary', 'মোট বেতন'],
  sysTotalEntries: ['Total entries', 'মোট এন্ট্রি'],
  sysWorkingUsers: ['Users with data', 'ডাটা আছে এমন ইউজার'],
  sysLoadFailed: ['Failed to load system stats', 'সিস্টেম হিসাব লোডে সমস্যা'],

  // ---------- Admin: users ----------
  usersLoading: ['Loading users...', 'ইউজার লোড হচ্ছে...'],
  usersTotalFiltered: ['{a} users total, {b} shown', 'মোট {a} জন ইউজার, {b} জন ফিল্টার করা হয়েছে'],
  csvExport: ['CSV export', 'CSV এক্সপোর্ট'],
  searchNameEmail: ['Search by name or email...', 'নাম বা ইমেইল দিয়ে সার্চ করুন...'],
  allRoles: ['All roles', 'সব রোল'],
  allStatuses: ['All statuses', 'সব স্ট্যাটাস'],
  cycle: ['Cycle', 'সাইকেল'],
  noUsersFound: ['No users found', 'কোনো ইউজার পাওয়া যায়নি'],
  viewOTData: ['View OT data', 'OT ডাটা দেখুন'],
  editUser: ['Edit user', 'এডিট করুন'],
  setRate: ['Set rate', 'রেট সেট করুন'],
  makeUser: ['Make User', 'User বানান'],
  makeAdmin: ['Make Admin', 'Admin বানান'],
  deactivate: ['Deactivate', 'নিষ্ক্রিয় করুন'],
  activate: ['Activate', 'সক্রিয় করুন'],
  deleteUser: ['Delete user', 'ডিলিট করুন'],
  editUserTitle: ['Edit user', 'ইউজার এডিট করুন'],
  editUserDesc: ['Change information for {email}', '{email} এর তথ্য পরিবর্তন করুন'],
  emailNotEditable: ['Email (not editable)', 'ইমেইল (পরিবর্তনযোগ্য নয়)'],
  dutyHoursLabel: ['Duty hours', 'ডিউটি ঘণ্টা'],
  dutyStartLabel: ['Duty start', 'ডিউটি শুরু'],
  cycleDay: ['Cycle day', 'সাইকেল ডে'],
  cycleNormalShort: ['1st (normal)', '১ তারিখ (নরমাল)'],
  cycleDayN: ['{d}', '{d} তারিখ'],
  activeAccount: ['Active account', 'সক্রিয় অ্যাকাউন্ট'],
  inactiveCannotLogin: ['Inactive users cannot log in', 'নিষ্ক্রিয় ইউজার লগইন করতে পারবে না'],
  setRateTitle: ['Set rate', 'রেট সেট করুন'],
  setRateDesc: ['Set the basic and OT rate for {name} ({email})', '{name} ({email}) এর বেসিক ও OT রেট নির্ধারণ করুন'],
  basicRatePerHour: ['Basic rate (per hour)', 'বেসিক রেট (প্রতি ঘণ্টা)'],
  basicRateCalcHint: ['Normal-day shift money = hours × this rate', 'সাধারণ দিনের শিফট টাকা = ঘণ্টা × এই রেট'],
  otRatePerHour: ['OT rate (per hour)', 'OT রেট (প্রতি ঘণ্টা)'],
  otRateCalcHint: ['Normal-day OT money = hours × this rate (holidays: basic × 2)', 'সাধারণ দিনের OT টাকা = ঘণ্টা × এই রেট (ছুটির দিনে বেসিক × ২)'],
  currentBasicRate: ['Current basic rate:', 'বর্তমান বেসিক রেট:'],
  currentOTRate: ['Current OT rate:', 'বর্তমান OT রেট:'],
  saveRate: ['Save rate', 'রেট সংরক্ষণ করুন'],
  deleteUserTitle: ['Delete user', 'ইউজার ডিলিট করুন'],
  deleteUserDesc: ['Are you sure you want to delete "{name}"? This will permanently delete the user\'s profile, all overtime entries and payment statuses. This cannot be undone.', 'আপনি কি নিশ্চিত যে "{name}" কে ডিলিট করতে চান? এই কাজের ফলে ইউজারের প্রোফাইল, সকল ওভারটাইম এন্ট্রি এবং পেমেন্ট স্ট্যাটাস স্থায়ীভাবে মুছে যাবে। এটি পূর্বাবস্থায় ফিরিয়ে আনা যাবে না।'],
  yesDeleteUser: ['Yes, delete', 'হ্যাঁ, ডিলিট করুন'],
  toastUserUpdated: ['User updated', 'ইউজার আপডেট হয়েছে'],
  toastUserUpdateFailed: ['Update failed: ', 'আপডেটে সমস্যা: '],
  toastUserActivated: ['{name} activated', '{name} সক্রিয় করা হয়েছে'],
  toastUserDeactivated: ['{name} deactivated', '{name} নিষ্ক্রিয় করা হয়েছে'],
  errCannotChangeOwnRole: ["You cannot change your own role", 'নিজের রোল পরিবর্তন করতে পারবেন না'],
  toastRoleChanged: ["{name}'s role changed", '{name} এর রোল পরিবর্তন হয়েছে'],
  toastRoleChangeFailed: ['Failed to change role', 'রোল পরিবর্তনে সমস্যা'],
  errCannotDeleteSelf: ['You cannot delete yourself', 'নিজেকে ডিলিট করতে পারবেন না'],
  toastUserDeleted: ['User deleted', 'ইউজার ডিলিট হয়েছে'],
  toastUserDeleteFailed: ['Delete failed: ', 'ডিলিটে সমস্যা: '],
  toastRateUpdated: ["{name}'s rate updated", '{name} এর রেট আপডেট হয়েছে'],
  toastRateUpdateFailed: ['Rate update failed', 'রেট আপডেটে সমস্যা'],

  // ---------- Admin: overtime ----------
  otManagementTitle: ['Overtime entry management', 'ওভারটাইম এন্ট্রি ম্যানেজমেন্ট'],
  otManagementDesc: ['Select a user to view, edit or delete their overtime entries', 'ইউজার নির্বাচন করুন তার ওভারটাইম এন্ট্রি দেখতে, এডিট করতে বা মুছতে'],
  searchUser: ['Search users...', 'ইউজার সার্চ করুন...'],
  newEntryAdmin: ['New entry', 'নতুন এন্ট্রি'],
  monthLabel: ['Month:', 'মাস:'],
  noOTData: ['No overtime data for this user', 'এই ইউজারের কোনো ওভারটাইম ডাটা নেই'],
  locked: ['Locked', 'লক করা'],
  unlockAction: ['Unlock', 'আনলক করুন'],
  lockAction: ['Lock', 'লক করুন'],
  addEntryFor: ['Add new entry for {name}', 'নতুন এন্ট্রি যোগ করুন — {name} এর জন্য'],
  forUser: ['For {name}', '{name} এর জন্য'],
  editEntryTitle: ['Edit entry', 'এন্ট্রি এডিট করুন'],
  editEntryDesc: ['Date: {date}', 'তারিখ: {date}'],
  deleteEntryTitle: ['Delete entry', 'এন্ট্রি মুছুন'],
  deleteEntryDesc: ['Delete the entry for "{date}"? This cannot be undone.', '"{date}" তারিখের এন্ট্রি মুছে ফেলতে চান? এটি পূর্বাবস্থায় ফিরিয়ে আনা যাবে না।'],
  yesDeleteEntry: ['Yes, delete', 'হ্যাঁ, মুছুন'],
  toastLoadDataFailed: ['Failed to load data', 'ডাটা লোডে সমস্যা'],
  toastEntryAddFailed: ['Failed to add entry', 'এন্ট্রি যোগে সমস্যা'],
  toastLockChangeFailed: ['Failed to change lock', 'লক পরিবর্তনে সমস্যা'],
  toastMonthLocked: ['{month} locked', '{month} লক করা হয়েছে'],
  toastMonthUnlocked: ['{month} unlocked', '{month} আনলক করা হয়েছে'],
  exportCSVUser: ['Export CSV', 'CSV এক্সপোর্ট'],

  // ---------- Admin: holidays ----------
  holidaysTitle: ['Custom holiday management', 'কাস্টম হলিডে ম্যানেজমেন্ট'],
  holidaysDesc: ['Add government holidays, festivals or special days — salary on these days is calculated at the custom rate', 'সরকারি ছুটি, উৎসব বা বিশেষ দিবস যোগ করুন — এই দিনগুলোতে বেতন হিসাব কাস্টম রেটে হবে'],
  addHoliday: ['Add holiday', 'ছুটি যোগ করুন'],
  noHolidaysHint: ['Click the "Add holiday" button to add a new holiday', '"ছুটি যোগ করুন" বাটনে ক্লিক করে নতুন ছুটি যোগ করুন'],
  newHolidayTitle: ['Add a new holiday', 'নতুন ছুটি যোগ করুন'],
  newHolidayDesc: ['Add a special day or holiday date — this day is calculated at the custom rate', 'বিশেষ দিবস বা ছুটির তারিখ যোগ করুন — এই দিনের হিসাব কাস্টম রেটে হবে'],
  holidayName: ['Holiday name', 'ছুটির নাম'],
  rateMultiplier: ['Rate multiplier', 'রেট মাল্টিপ্লায়ার'],
  x3triple: ['×3 triple', '×৩ ট্রিপল'],
  editHolidayTitle: ['Edit holiday', 'ছুটি এডিট করুন'],
  editHolidayDesc: ['Change the holiday information', 'ছুটির তথ্য পরিবর্তন করুন'],
  deleteHolidayTitle: ['Delete holiday', 'ছুটি মুছুন'],
  deleteHolidayDesc: ['Do you want to delete the holiday "{name}" ({date})?', '"{name}" ({date}) ছুটি মুছে ফেলতে চান?'],
  toastHolidayUpdated: ['Holiday updated', 'ছুটি আপডেট হয়েছে'],
  toastHolidayUpdateFailed: ['Update failed', 'আপডেটে সমস্যা'],

  // ---------- Admin: reports ----------
  selectMonth: ['Select month', 'মাস নির্বাচন করুন'],
  loadReport: ['View report', 'রিপোর্ট দেখুন'],
  reportsDesc: ['View all active users\' monthly overtime together and control payment status', 'সকল সক্রিয় ইউজারের মাসিক ওভারটাইম হিসাব একসাথে দেখুন, পেমেন্ট স্ট্যাটাস নিয়ন্ত্রণ করুন'],
  reportsHint: ['Select a month and click "View report" to load the report', 'রিপোর্ট দেখতে মাস নির্বাচন করে "রিপোর্ট দেখুন" বাটনে ক্লিক করুন'],
  payment: ['Payment', 'পেমেন্ট'],
  slip: ['Slip', 'স্লিপ'],
  paid: ['Paid', 'Paid'],
  unpaid: ['Unpaid', 'Unpaid'],
  totalOf: ['Total ({n})', 'মোট ({n} জন)'],
  toastReportLoaded: ['Data loaded for {n} users', '{n} জন ইউজারের ডাটা লোড হয়েছে'],
  toastReportFailed: ['Failed to load report', 'রিপোর্ট লোডে সমস্যা'],
  toastPaymentUpdated: ['{name} - {status}', '{name} - {status}'],
  toastPaymentFailed: ['Failed to update payment status', 'পেমেন্ট স্ট্যাটাস আপডেটে সমস্যা'],
  markAllPaid: ['Mark all paid', 'সবাইকে Paid করুন'],
  markAllPaidConfirm: ['Mark payment as Paid for all {n} users for {month}?', '{month} মাসের জন্য সকল {n} জন ইউজারের পেমেন্ট Paid করবেন?'],
  toastAllPaidDone: ['All {n} users marked as Paid', 'সকল {n} জন ইউজার Paid করা হয়েছে'],

  // ---------- Admin: activity ----------
  activityDesc: ['History of all user actions — {a} logs total, {b} shown', 'সকল ইউজারের কার্যক্রমের ইতিহাস — মোট {a} টি লগ, {b} টি দেখানো হচ্ছে'],
  searchUserDetails: ['Search by user or details...', 'ইউজার বা বিস্তারিত দিয়ে সার্চ করুন...'],
  actionFilter: ['Action filter', 'অ্যাকশন ফিল্টার'],
  allActions: ['All actions', 'সব অ্যাকশন'],
  time: ['Time', 'সময়'],
  noLogsFound: ['No logs found', 'কোনো লগ পাওয়া যায়নি'],
  clearAllTitle: ['Clear all logs', 'সকল লগ মুছুন'],
  clearAllDesc: ['Are you sure you want to delete all activity logs? This cannot be undone.', 'আপনি কি নিশ্চিত যে সকল অ্যাক্টিভিটি লগ মুছে ফেলতে চান? এটি পূর্বাবস্থায় ফিরিয়ে আনা যাবে না।'],
  yesClearAll: ['Yes, clear all', 'হ্যাঁ, সব মুছুন'],
  deleteAll: ['Clear all', 'সব মুছুন'],
  toastLogsCleared: ['All logs deleted', 'সকল লগ মুছে ফেলা হয়েছে'],
  toastLogsClearFailed: ['Failed to delete logs', 'লগ মুছতে সমস্যা'],
  toastLogsLoadFailed: ['Failed to load logs', 'লগ লোডে সমস্যা'],
  actAddEntry: ['Entry added', 'এন্ট্রি যোগ'],
  actEditEntry: ['Entry edited', 'এন্ট্রি এডিট'],
  actDeleteEntry: ['Entry deleted', 'এন্ট্রি মুছুন'],
  actAdminEdit: ['Admin edit', 'অ্যাডমিন এডিট'],
  actAdminAdd: ['Admin add', 'অ্যাডমিন যোগ'],
  actRateSet: ['Rate set', 'রেট সেট'],
  actPayment: ['Payment', 'পেমেন্ট'],
  actLogin: ['Login', 'লগইন'],
  actProfile: ['Profile', 'প্রোফাইল'],
  actRateChange: ['Rate change', 'রেট পরিবর্তন'],

  // ---------- Admin: salary slip ----------
  slipBulkTitle: ['Bulk salary slip generation', 'বাল্ক সালারি স্লিপ জেনারেশন'],
  slipBulkDesc: ['Generate salary slips for all active users at once', 'সকল সক্রিয় ইউজারের সালারি স্লিপ একসাথে জেনারেট করুন'],
  generating: ['Generating... {c}/{t}', 'জেনারেট হচ্ছে... {c}/{t}'],
  generateAllSlips: ['Generate all slips ({n})', 'সব স্লিপ জেনারেট করুন ({n} জন)'],
  progress: ['Progress', 'প্রগ্রেস'],
  popupWarnTitle: ['About popup blockers', 'পপআপ ব্লকার সম্পর্কে জানুন'],
  popupWarnDesc: ['The browser may block multiple popups at once. Slips open with a 400ms delay; if blocked, click the "popups blocked" icon in the address bar to allow them.', 'ব্রাউজার একসাথে একাধিক পপআপ ব্লক করতে পারে। স্লিপগুলো ৪০০ms বিরতিতে খোলে, তবে যদি ব্লক হয় তবে ব্রাউজারের ঠিকানা বারে "পপআপ ব্লক করা হয়েছে" আইকনে ক্লিক করে অনুমতি দিন।'],
  slipsByUser: ['Slips by user', 'ইউজার অনুযায়ী স্লিপ'],
  slipsByUserDesc: ['Generate the salary slip of a specific user separately', 'নির্দিষ্ট ইউজারের সালারি স্লিপ আলাদাভাবে জেনারেট করুন'],
  noActiveUsers: ['No active users', 'কোনো সক্রিয় ইউজার নেই'],
  viewSlip: ['View slip', 'স্লিপ দেখুন'],
  toastNoSlipData: ['No data to generate salary slips from', 'কোনো সালারি স্লিপ তৈরি করার মতো ডাটা নেই'],
  toastSlipsGenerated: ['{n} salary slips generated', '{n}টি সালারি স্লিপ জেনারেট হয়েছে'],
  toastBulkSlipFailed: ['Bulk salary slip generation failed', 'বাল্ক সালারি স্লিপ জেনারেশনে সমস্যা'],
  toastNoUserData: ['{name} has no data', '{name} এর কোনো ডাটা নেই'],
  toastNoUserMonthData: ['{name} has no data for {month}', '{name} এর {month} মাসে কোনো ডাটা নেই'],
  toastSlipGenerated: ["{name}'s salary slip generated", '{name} এর সালারি স্লিপ তৈরি হয়েছে'],
  toastSlipFailed: ['Failed to generate slip', 'স্লিপ জেনারেটে সমস্যা'],

  // ---------- Admin: settings ----------
  websiteSettings: ['Website settings', 'ওয়েবসাইট সেটিংস'],
  websiteSettingsDesc: ['Customize the site title, description and footer', 'সাইটের টাইটেল, বিবরণ ও ফুটার কাস্টমাইজ করুন'],
  websiteLogo: ['Website logo', 'ওয়েবসাইট লোগো'],
  uploadLogo: ['Upload logo', 'লোগো আপলোড'],
  removeLogo: ['Remove logo', 'লোগো মুছুন'],
  saveLogoUrl: ['Save by logo URL', 'লোগো URL দিয়ে সেভ'],
  logoUrlHint: ['Paste the direct link of any image', 'যেকোনো ছবির সরাসরি লিংক পেস্ট করুন'],
  siteTitle: ['Site title', 'সাইট টাইটেল'],
  siteDesc: ['Site description', 'সাইট বিবরণ'],
  footerText: ['Footer text', 'ফুটার টেক্সট'],
  saveSiteSettings: ['Save site settings', 'সাইট সেটিংস সংরক্ষণ'],
  imgbbTitle: ['ImgBB API Key', 'ImgBB API Key'],
  imgbbDesc: ['Needed for logo and profile photo uploads. ', 'লোগো ও প্রোফাইল ছবি আপলোডের জন্য প্রয়োজন। '],
  getFreeKey: ['Get a free API key', 'ফ্রি API Key নিন'],
  pasteApiKey: ['Paste the API key here', 'API Key এখানে পেস্ট করুন'],
  imgbbActive: ['ImgBB active — all user photos will be saved as CDN links', 'ImgBB সক্রিয় — সকল ইউজারের ছবি CDN লিংক হিসেবে সেভ হবে'],
  appearanceDesc: ['Switch dark/light mode', 'ডার্ক/লাইট মোড পরিবর্তন করুন'],
  dark: ['Dark', 'ডার্ক'],
  light: ['Light', 'লাইট'],
  toastSiteSaved: ['Site settings saved', 'সাইট সেটিংস সংরক্ষিত হয়েছে'],
  toastSiteSaveFailed: ['Failed to save settings', 'সেটিংস সংরক্ষণে সমস্যা'],
  toastImgbbSaved: ['ImgBB API Key saved', 'ImgBB API Key সংরক্ষিত হয়েছে'],
  toastImgbbSaveFailed: ['Failed to save API key', 'API Key সংরক্ষণে সমস্যা'],
  errLogoSize: ['Logo must be less than 2MB', 'লোগো ২MB এর কম হতে হবে'],
  errSetImgbbFirst: ['Set the ImgBB API key first', 'আগে ImgBB API Key সেট করুন'],
  toastLogoUploaded: ['Logo uploaded', 'লোগো আপলোড হয়েছে'],
  toastLogoUploadFailed: ['Logo upload failed', 'লোগো আপলোডে সমস্যা'],
  toastFileReadFailed: ['Failed to read file', 'ফাইল পড়তে সমস্যা'],
  toastUploadFailed: ['Upload failed', 'আপলোডে সমস্যা'],
  toastLogoSaved: ['Logo saved', 'লোগো সেভ হয়েছে'],
  toastLogoSaveFailed: ['Failed to save logo', 'লোগো সেভে সমস্যা'],
  toastLogoRemoved: ['Logo removed', 'লোগো মুছে ফেলা হয়েছে'],
  errInvalidUrl: ['Enter a valid URL (http/https)', 'সঠিক URL দিন (http/https)'],
  backupTitle: ['Data backup', 'ডাটা ব্যাকআপ'],
  backupDesc: ['Download a full JSON backup of all users, entries and payments', 'সকল ইউজার, এন্ট্রি ও পেমেন্টের সম্পূর্ণ JSON ব্যাকআপ ডাউনলোড করুন'],
  downloadBackup: ['Download backup (JSON)', 'ব্যাকআপ ডাউনলোড (JSON)'],
  backupInProgress: ['Preparing backup...', 'ব্যাকআপ তৈরি হচ্ছে...'],
  toastBackupDownloaded: ['Backup downloaded', 'ব্যাকআপ ডাউনলোড হয়েছে'],
  toastBackupFailed: ['Backup failed', 'ব্যাকআপে সমস্যা'],

  // ---------- Admin: activity log details (stored strings) ----------
  logProfileUpdated: ["{name}'s profile updated", '{name} এর প্রোফাইল আপডেট করা হয়েছে'],
  logActivated: ['{name} activated', '{name} কে সক্রিয় করা হয়েছে'],
  logDeactivated: ['{name} deactivated', '{name} কে নিষ্ক্রিয় করা হয়েছে'],
  logRoleChanged: ["{name}'s role changed to {role}", '{name} এর রোল {role} করা হয়েছে'],
  logUserDeleted: ['{name} was permanently deleted', '{name} কে সম্পূর্ণরূপে ডিলিট করা হয়েছে'],
  logRateSet: ["{name}'s rate changed: Basic {a} → {b}, OT {c} → {d}", '{name} এর রেট পরিবর্তন: Basic {a} → {b}, OT {c} → {d}'],
  logMonthLocked: ["{name}'s {month} locked", '{name} এর {month} লক করা হয়েছে'],
  logMonthUnlocked: ["{name}'s {month} unlocked", '{name} এর {month} আনলক করা হয়েছে'],
  logAdminEditEntry: ["{name}'s entry edited: {date}", '{name} এর এন্ট্রি এডিট: {date}'],
  logAdminAddEntry: ["{name}'s new entry: {date}", '{name} এর নতুন এন্ট্রি: {date}'],
  logAdminDeleteEntry: ["{name}'s entry deleted: {date}", '{name} এর এন্ট্রি মুছে ফেলা: {date}'],
  logPaymentStatus: ["{name}'s {month} salary set to {status}", '{name} এর {month} বেতন {status} করা হয়েছে'],
  logEntryUpdate: ['Entry updated: {date} (OT: {ot}h, Shift: {sh}h)', 'এন্ট্রি আপডেট: {date} (OT: {ot}h, Shift: {sh}h)'],
  logEntryUpdateOffline: ['Entry updated (offline): {date}', 'এন্ট্রি আপডেট (অফলাইন): {date}'],
  logNewEntry: ['New entry: {date} (OT: {ot}h, Shift: {sh}h)', 'নতুন এন্ট্রি: {date} (OT: {ot}h, Shift: {sh}h)'],
  logNewEntryOffline: ['New entry (offline): {date}', 'নতুন এন্ট্রি (অফলাইন): {date}'],
  logEntryDeleted: ['Entry deleted: {date}', 'এন্ট্রি মুছে ফেলা: {date}'],
  logBulkEntry: ['Bulk entries: {n} ({a} to {b})', 'বাল্ক এন্ট্রি: {n}টি ({a} থেকে {b})'],

  // ---------- CSV / Excel headers ----------
  csvDate: ['Date', 'তারিখ'],
  csvDay: ['Day', 'দিন'],
  csvName: ['Name', 'নাম'],
  csvEmailCol: ['Email', 'ইমেইল'],
  csvOTHours: ['OT hours', 'OT ঘণ্টা'],
  csvShiftHours: ['Shift hours', 'Shift ঘণ্টা'],
  csvOTMoney: ['OT money', 'OT টাকা'],
  csvShiftMoney: ['Shift money', 'Shift টাকা'],
  csvTotalMoney: ['Total money', 'মোট টাকা'],
  csvNote: ['Note', 'নোট'],
  csvTotal: ['Total', 'মোট'],
  csvUser: ['User', 'ইউজার'],
  csvRole: ['Role', 'রোল'],
  csvStatus: ['Status', 'স্ট্যাটাস'],
  csvBasicRate: ['Basic rate', 'বেসিক রেট'],
  csvOTRate: ['OT rate', 'OT রেট'],
  csvDutyHours: ['Duty hours', 'ডিউটি ঘণ্টা'],
  csvCycleDay: ['Cycle day', 'সাইকেল ডে'],
  csvPayment: ['Payment', 'পেমেন্ট'],
  csvTime: ['Time', 'সময়'],
  csvAction: ['Action', 'অ্যাকশন'],
  csvDetails: ['Details', 'বিস্তারিত'],

  // ---------- Reports (PDF / salary slip) ----------
  reportMonthlyTitle: ['Monthly salary report', 'মাসিক বেতন রিপোর্ট'],
  reportPrintSave: ['Print / Save as PDF', 'প্রিন্ট / PDF সেভ করুন'],
  reportEmployee: ['Employee: ', 'কর্মী: '],
  reportEmail: ['Email: ', 'ইমেইল: '],
  reportMonth: ['Month: ', 'মাস: '],
  reportBasicRate: ['Basic rate: ', 'বেসিক রেট: '],
  reportOTRate: ['OT rate: ', 'OT রেট: '],
  reportTotalEntries: ['Total entries: ', 'মোট এন্ট্রি: '],
  reportShiftH: ['Shift (h)', 'Shift (ঘণ্টা)'],
  reportOTH: ['OT (h)', 'OT (ঘণ্টা)'],
  reportTotalShiftH: ['Total shift hours', 'মোট শিফট ঘণ্টা'],
  reportTotalOTH: ['Total OT hours', 'মোট OT ঘণ্টা'],
  reportAvgOT: ['Avg OT/day', 'গড় OT/দিন'],
  reportSystem: ['Overtime calculation system', 'ওভারটাইম ক্যালকুলেশন সিস্টেম'],
  slipEmployeeName: ['Employee name', 'কর্মীর নাম'],
  slipIssueDate: ['Issue date', 'ইস্যুর তারিখ'],
  slipBreakdown: ['Earnings breakdown', 'হিসাব বিবরণ'],
  slipDescription: ['Description', 'বিবরণ'],
  slipNormalShift: ['Normal-day shift', 'সাধারণ দিনের শিফট'],
  slipNormalOT: ['Normal-day OT', 'সাধারণ দিনের OT'],
  slipWeeklyShift: ['{name} shift (x2)', '{name} শিফট (x2)'],
  slipWeeklyOT: ['{name} OT (x2)', '{name} OT (x2)'],
  slipNetPay: ['Net pay (total salary)', 'নেট পে (মোট বেতন)'],
  slipWorkDays: ['Total working days', 'মোট কাজের দিন'],
  slipTotalShift: ['Total shift', 'মোট শিফট'],
  slipTotalOT: ['Total OT', 'মোট OT'],
  slipEmpSign: ['Employee signature', 'কর্মীর স্বাক্ষর'],
  slipAuthSign: ['Authorizing signature', 'অনুমোদনকারীর স্বাক্ষর'],
  slipAutoGenerated: ['Auto-generated', 'স্বয়ংক্রিয়ভাবে তৈরি হয়েছে'],

  // ---------- GitHub image hosting (Admin) ----------
  githubTitle: ['GitHub image hosting', 'GitHub ইমেজ হোস্টিং'],
  githubDesc: [
    'Logo & profile photos are uploaded into a GitHub repo via the GitHub API and served worldwide through the jsDelivr CDN.',
    'লোগো ও প্রোফাইল ছবি GitHub API-এর মাধ্যমে একটি GitHub রিপোতে আপলোড হয় এবং jsDelivr CDN-এর মাধ্যমে সারা বিশ্বে লোড হয়।',
  ],
  githubToken: ['Personal access token (repo scope)', 'পার্সোনাল অ্যাক্সেস টোকেন (repo scope)'],
  githubTokenHint: ['Fine-grained PAT with Contents read/write permission on the target repo.', 'টার্গেট রিপোতে Contents read/write পারমিশনসহ Fine-grained PAT।'],
  githubOwner: ['Owner / username', 'মালিক / ইউজারনেম'],
  githubRepo: ['Repository name', 'রিপোজিটরির নাম'],
  githubBranch: ['Branch', 'ব্রাঞ্চ'],
  githubPath: ['Upload directory', 'আপলোড ডিরেক্টরি'],
  githubPathHint: ['Directory inside the repo, e.g. uploads/images', 'রিপোর ভিতরের ডিরেক্টরি, যেমন uploads/images'],
  githubTest: ['Test connection', 'সংযোগ পরীক্ষা'],
  githubTesting: ['Testing...', 'পরীক্ষা চলছে...'],
  githubTestOk: ['Connection OK', 'সংযোগ ঠিক আছে'],
  githubTestFail: ['Connection failed', 'সংযোগ ব্যর্থ'],
  githubSave: ['Save GitHub settings', 'GitHub সেটিংস সংরক্ষণ'],
  toastGithubSaved: ['GitHub settings saved', 'GitHub সেটিংস সংরক্ষিত হয়েছে'],
  toastGithubSaveFailed: ['Failed to save GitHub settings', 'GitHub সেটিংস সংরক্ষণ ব্যর্থ'],
  toastGithubUploadFailed: ['GitHub upload failed', 'GitHub আপলোড ব্যর্থ'],
  errGithubNotConfigured: ['GitHub settings are incomplete. Configure them in Admin → Settings.', 'GitHub সেটিংস অসম্পূর্ণ। Admin → Settings এ কনফিগার করুন।'],
  githubConfigured: ['Configured — images load via jsDelivr', 'কনফিগার হয়েছে — ছবি jsDelivr দিয়ে লোড হয়'],
  githubNotConfigured: ['Not configured', 'কনফিগার হয়নি'],

  // ---------- Announcements (Admin) ----------
  announcementTitle: ['Site announcement', 'সাইট ঘোষণা'],
  announcementDesc: ['Show a banner message to every user at the top of their dashboard.', 'প্রত্যেক ইউজারের ড্যাশবোর্ডের উপরে একটি ব্যানার বার্তা দেখান।'],
  announcementTextLabel: ['Announcement text', 'ঘোষণার লেখা'],
  announcementSaved: ['Announcement saved', 'ঘোষণা সংরক্ষিত হয়েছে'],
  announcementSaveFailed: ['Failed to save announcement', 'ঘোষণা সংরক্ষণ ব্যর্থ'],
  announcementShown: ['Announcement is live', 'ঘোষণা প্রদর্শিত হচ্ছে'],
  announcementHidden: ['Announcement is hidden', 'ঘোষণা লুকানো আছে'],

  // ---------- Maintenance mode (Admin) ----------
  maintenanceTitle: ['Maintenance mode', 'মেইনটেনেন্স মোড'],
  maintenanceDesc: ['Non-admin users see a maintenance screen while you work on the system.', 'আপনি সিস্টেমে কাজ করার সময় অ্যাডমিন নয় এমন ইউজাররা মেইনটেনেন্স স্ক্রিন দেখবে।'],
  maintenanceOn: ['Maintenance is ON — users are blocked', 'মেইনটেনেন্স চালু — ইউজাররা ব্লকড'],
  maintenanceOff: ['Maintenance is OFF — everyone can use the app', 'মেইনটেনেন্স বন্ধ — সবাই অ্যাপ ব্যবহার করতে পারছে'],
  maintenanceBanner: ['The system is under maintenance. Please check back soon.', 'সিস্টেমটি মেইনটেনেন্সের অধীনে আছে। শীঘ্রই আবার চেক করুন।'],
  maintenanceSaved: ['Maintenance mode updated', 'মেইনটেনেন্স মোড আপডেট হয়েছে'],
  maintenanceSaveFailed: ['Failed to update maintenance mode', 'মেইনটেনেন্স মোড আপডেট ব্যর্থ'],

  // ---------- Backup restore (Admin) ----------
  restoreTitle: ['Restore backup', 'ব্যাকআপ রিস্টোর'],
  restoreDesc: ['Upload a backup JSON file to restore users, entries, payments and holidays into the database.', 'ব্যাকআপ JSON ফাইল আপলোড করে ইউজার, এন্ট্রি, পেমেন্ট ও হলিডে ডাটাবেসে রিস্টোর করুন।'],
  restoreChooseFile: ['Choose backup file', 'ব্যাকআপ ফাইল নির্বাচন করুন'],
  restoreConfirmTitle: ['Restore backup?', 'ব্যাকআপ রিস্টোর করবেন?'],
  restoreConfirmDesc: ['Existing records with the same IDs will be overwritten. This cannot be undone.', 'একই ID-এর বিদ্যমান রেকর্ড ওভাররাইট হবে। এটি আন-ডু করা যাবে না।'],
  restoreBtn: ['Restore now', 'এখনই রিস্টোর করুন'],
  restoring: ['Restoring...', 'রিস্টোর হচ্ছে...'],
  toastRestoreOk: ['Backup restored successfully', 'ব্যাকআপ সফলভাবে রিস্টোর হয়েছে'],
  toastRestoreFailed: ['Restore failed — check the file format', 'রিস্টোর ব্যর্থ — ফাইল ফরম্যাট দেখুন'],
  toastInvalidBackup: ['Invalid backup file', 'অবৈধ ব্যাকআপ ফাইল'],

  // ---------- Extra admin controls ----------
  sendResetEmail: ['Send password reset email', 'পাসওয়ার্ড রিসেট ইমেইল পাঠান'],
  toastResetSent: ['Reset email sent to {email}', '{email} এ রিসেট ইমেইল পাঠানো হয়েছে'],
  toastResetFailed: ['Failed to send reset email', 'রিসেট ইমেইল পাঠানো ব্যর্থ'],
  clearUserData: ['Clear overtime data', 'ওভারটাইম ডাটা মুছুন'],
  clearUserDataDesc: ['Deletes all overtime entries and payment records of this user, but keeps the account.', 'এই ইউজারের সব ওভারটাইম এন্ট্রি ও পেমেন্ট রেকর্ড মুছে যাবে, কিন্তু অ্যাকাউন্ট থাকবে।'],
  toastUserDataCleared: ['User overtime data cleared', 'ইউজারের ওভারটাইম ডাটা মুছে ফেলা হয়েছে'],
  monthLocks: ['Locked months', 'লক করা মাস'],
  noLockedMonths: ['No months are locked for this user', 'এই ইউজারের কোনো মাস লক করা নেই'],
  unlockMonth: ['Unlock', 'আনলক'],
  systemTab: ['System', 'সিস্টেম'],
  systemTabDesc: ['Announcements, maintenance mode and database tools', 'ঘোষণা, মেইনটেনেন্স মোড ও ডাটাবেস টুলস'],
  dangerZone: ['Danger zone', 'ডেঞ্জার জোন'],
  iconSwitchesTitle: ['Quick controls', 'কুইক কন্ট্রোল'],
  iconSwitchesDesc: ['Toggle system options with animated switches', 'অ্যানিমেটেড সুইচ দিয়ে সিস্টেম অপশন টগল করুন'],
  swSound: ['Sound', 'সাউন্ড'],
  swSoundDesc: ['Interface feedback sounds', 'ইন্টারফেস ফিডব্যাক সাউন্ড'],
  swAutoSync: ['Auto sync', 'অটো সিঙ্ক'],
  swAutoSyncDesc: ['Sync offline entries automatically when online', 'অনলাইন হলে অফলাইন এন্ট্রি স্বয়ংক্রিয়ভাবে সিঙ্ক হবে'],
  swEmailNotif: ['Email notification', 'ইমেইল নোটিফিকেশন'],
  swEmailNotifDesc: ['Monthly salary report by email', 'ইমেইলে মাসিক বেতন রিপোর্ট'],
  swMaintenance: ['Maintenance mode', 'মেইনটেনেন্স মোড'],
  swMaintenanceDesc: ['Block non-admin users temporarily', 'সাময়িকভাবে সাধারণ ইউজারদের ব্লক করুন'],
  swAnnouncement: ['Announcement', 'ঘোষণা'],
  swAnnouncementDesc: ['Show the site-wide announcement banner', 'সাইটব্যাপী ঘোষণার ব্যানার দেখান'],
  swPublicProfile: ['Public profile', 'পাবলিক প্রোফাইল'],
  swPublicProfileDesc: ['Let admins see your details in reports', 'অ্যাডমিন রিপোর্টে আপনার তথ্য দেখতে পারবে'],
  dashboard: ['Dashboard', 'ড্যাশবোর্ড'],
  adminUser: ['Admin', 'অ্যাডমিন'],
  welcomeBack: ['Welcome back', 'স্বাগতম'],
  addPhotoHint: ['JPG/PNG, max 2 MB', 'JPG/PNG, সর্বোচ্চ ২ MB'],
  uploadingPhoto: ['Uploading photo...', 'ছবি আপলোড হচ্ছে...'],
  toastPhotoDeleted: ['Photo removed', 'ছবি সরানো হয়েছে'],
  removePhoto: ['Remove photo', 'ছবি সরান'],
  loadingConfig: ['Loading configuration...', 'কনফিগারেশন লোড হচ্ছে...'],
};

// ==================== CONTEXT ====================

interface I18nContextType {
  lang: Lang;
  setLang: (lang: Lang) => void;
  /** Translate a key with optional {var} interpolation */
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** Format a number: converts digits to the active script (০-৯ in Bangla) */
  n: (value: number | string) => string;
}

const I18nContext = createContext<I18nContextType>({
  lang: 'en',
  setLang: () => {},
  t: (key) => key,
  n: (v) => String(v),
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => {
    if (typeof document === 'undefined') return 'en';
    // The inline init script in layout.tsx sets <html lang> before paint —
    // read it so the first render already matches the persisted preference.
    const initial = document.documentElement.getAttribute('lang') === 'bn' ? 'bn' : 'en';
    // Sync the module-level getter used by utils.ts formatting helpers
    // BEFORE the first child renders, so the very first paint is correct.
    setCurrentLang(initial);
    return initial;
  });

  const setLang = useCallback((l: Lang) => {
    setCurrentLang(l);
    setLangState(l);
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch { /* ignore */ }
    document.documentElement.setAttribute('lang', l);
  }, []);

  // Keep <html lang> in sync (e.g. if the init script set it differently)
  useEffect(() => {
    document.documentElement.setAttribute('lang', lang);
  }, [lang]);

  const t = useCallback((key: string, vars?: Record<string, string | number>): string => {
    const entry = DICT[key];
    let out: string;
    if (!entry) out = key;
    else out = lang === 'bn' ? entry[1] : entry[0];
    if (vars) {
      for (const [k, v] of Object.entries(vars)) {
        out = out.replaceAll('{' + k + '}', lang === 'bn' ? toBnDigits(String(v)) : String(v));
      }
    }
    return out;
  }, [lang]);

  const n = useCallback((value: number | string): string => {
    const s = String(value);
    return lang === 'bn' ? toBnDigits(s) : s;
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, t, n }), [lang, setLang, t, n]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextType {
  return useContext(I18nContext);
}

// ==================== DIGIT CONVERSION ====================

// Bengali digits U+09E6 (০) .. U+09EF (৯)
const BN_DIGITS = ['\u09e6', '\u09e7', '\u09e8', '\u09e9', '\u09ea', '\u09eb', '\u09ec', '\u09ed', '\u09ee', '\u09ef'];

/** Convert Western digits in a string to Bengali digits (leaves other chars unchanged) */
export function toBnDigits(s: string): string {
  return s.replace(/[0-9]/g, (d) => BN_DIGITS[parseInt(d, 10)]);
}

/** Convert Bengali digits in a string back to Western digits */
export function bnToEnDigits(s: string): string {
  return s.replace(/[\u09e6-\u09ef]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
}

// ==================== INIT SCRIPT (for layout.tsx) ====================

/** Applied before first paint to avoid a language flash */
export const langInitScript = `
(function(){
  try {
    var saved = localStorage.getItem('${LANG_KEY}');
    var lang = (saved === 'bn' || saved === 'en') ? saved : 'en';
    document.documentElement.setAttribute('lang', lang);
  } catch (e) { document.documentElement.setAttribute('lang', 'en'); }
})();
`;
