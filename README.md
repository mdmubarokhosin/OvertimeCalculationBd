# OvertimeCalculationBD

<div align="center">

**Overtime Tracking & Salary Calculation System for Bangladesh**
*বাংলাদেশের জন্য ওভারটাইম ট্র্যাকিং ও বেতন হিসাব সিস্টেম*

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss)](https://tailwindcss.com/)
[![Firebase](https://img.shields.io/badge/Firebase-RTDB-FFCA28?logo=firebase)](https://firebase.google.com/)
[![Chart.js](https://img.shields.io/badge/Chart.js-4-FF6384?logo=chart.js)](https://www.chartjs.org/)
[![License](https://img.shields.io/badge/License-Private-gray)]()

</div>

---

## What is OvertimeCalculationBD?

OvertimeCalculationBD is a complete, production-ready web application for managing employee overtime tracking, salary calculation and workforce administration. Built for organizations operating in Bangladesh, it ships with a fully functional **English / Bangla language system** (English is the default; every string, number, date and month name converts instantly), a mobile-first responsive interface that adapts to phone, tablet, laptop and desktop, real-time Firebase synchronization, offline support, and a powerful admin panel.

## Key Features

### Language & Typography
- **English (default) / Bangla toggle** — fully functional i18n layer (`src/lib/i18n.tsx`): every UI string, toast, error, report, CSV/Excel header, chart label, date and number converts between English and Bangla.
- **Number localization** — Bangla mode renders Bengali digits (০-৯) everywhere; English mode renders Western digits.
- **Noto Serif Bengali** as the primary UI font (covers Bengali script plus Latin).
- **Full month names everywhere** — calendar month labels are never truncated on any screen size.

### For Employees
| Feature | Description |
|---|---|
| **Overtime Entry** | Add, edit, delete daily OT and shift hours with notes, shift start/end times and meal-break auto-deduction |
| **Smart Calculation** | Auto-calculates earnings with shift, OT and holiday rates — accurate to the paisa |
| **Calendar View** | Salary-cycle-aware monthly calendar with entry indicators and holiday markers |
| **Analytics** | Doughnut charts (monthly + yearly), month-over-month comparison, weekly summary, absent-day tracker |
| **Export / Import** | CSV + real `.xlsx` export, CSV import, PDF report and salary slip (all language-aware) |
| **Bulk & Copy** | Bulk date-range entry and single-entry copy |
| **Offline Mode** | Entries saved offline sync automatically when back online |
| **Dark/Light Mode** | System-aware theme, persisted across visits |
| **Daily Reminder** | Browser notification at 9 PM if the day's entry is missing |

### For Administrators
| Feature | Description |
|---|---|
| **Dashboard** | User/role KPIs, rate charts, and system-wide month stats (total OT hours, total salary, entries) |
| **User Management** | Roles, activation (inactive users are blocked at app level), full profile editing, CSV export |
| **Rate Management** | Per-user basic/OT rates with append-only rate-change history |
| **Overtime Admin** | View, add, edit, delete any user's entries; month lock/unlock; per-user CSV export; holiday-aware money calculation |
| **Consolidated Report** | Cross-user monthly report, per-user and bulk "mark all paid" payment control |
| **Salary Slips** | Single and bulk slip generation with popup-blocker guidance |
| **Activity Logs** | Real-time audit trail with search, filters, delete single entry and clear-all |
| **Password Reset** | Send Firebase password-reset emails to any user directly from the panel |
| **User Data Tools** | Clear a user's overtime data without deleting the account |
| **Holidays** | Custom holidays with rate multipliers (×1.5 / ×2 / ×3) |
| **Settings** | Site title/description/footer/logo, **GitHub image hosting** (token/owner/repo/branch/path + connection test), animated icon quick-switches (dark mode, maintenance mode, announcement), site-wide **announcement banner**, **maintenance mode**, full **JSON backup download + restore**, and danger-zone data tools |

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (static export, `output: "export"`) |
| Language | TypeScript 5 |
| UI Library | **HeroUI v3** (`@heroui/react` 3.2.8 — React Aria Components + Tailwind CSS v4) |
| Database | Firebase Realtime Database (security rules in `database.rules.json`) |
| Auth | Firebase Authentication (email/password) |
| Charts | Chart.js 4 + react-chartjs-2 |
| Spreadsheets | SheetJS (xlsx) |
| Icons | @gravity-ui/icons 2.24.1 |
| Hosting | Cloudflare Pages (or any static host) |

## Project Structure

```
src/
├── app/
│   ├── layout.tsx           # Root layout, fonts, language + dark-mode init scripts
│   ├── page.tsx             # User app (login, dashboard, profile, settings, guide)
│   └── globals.css          # Tailwind theme tokens (light/dark)
├── components/
│   ├── admin/               # Admin panel (sidebar, header, 8 tabs — HeroUI)
│   └── app/                 # User app components (HeroUI): login, dashboard,
│                            #   profile, settings (animated icon switches),
│                            #   guide, modal wrapper, toast provider
└── lib/
    ├── i18n.tsx             # LanguageProvider, useI18n(), full EN/BN dictionary
    ├── utils.ts             # Calculation engine + language-aware date/money helpers
    ├── github.ts            # GitHub Contents API upload + jsDelivr CDN URLs
    ├── auth-context.tsx     # Firebase Auth context
    ├── database-helpers.ts  # RTDB CRUD, subscriptions, activity logs, system config
    ├── offline-sync.ts      # Offline action queue + auto-sync
    ├── firebase.ts          # Firebase initialization
    └── report-generator.ts  # Language-aware PDF report / salary slip HTML
```

## Getting Started

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # static export to out/
```

### Firebase setup
1. Create a Firebase project, enable **Email/Password authentication** and **Realtime Database**.
2. Replace the config in `src/lib/firebase.ts` with your project's credentials.
3. Publish `database.rules.json` to Realtime Database security rules (default: only authenticated users; admins manage users, payments, config and holidays).

### GitHub image hosting (logo & profile photos)
1. Create a GitHub repository to store images (public works best for jsDelivr).
2. Create a fine-grained **Personal Access Token** with **Contents: read/write** on that repository.
3. Open **Admin Panel → Settings → GitHub image hosting**, fill in token / owner / repository / branch / upload directory and press **Save GitHub settings**, then **Test connection**.
4. Uploads go through the GitHub Contents API; the app stores and displays the jsDelivr CDN URL (`https://cdn.jsdelivr.net/gh/{owner}/{repo}@{branch}/{path}/{file}`) so images are served from the global CDN.

### Deploy to Cloudflare Pages
- Build command: `npm run build`
- Output directory: `out`
- `public/_redirects` handles SPA routing.

## Security Notes
- Role escalation is blocked at the database rules level (only existing admins can change roles).
- Inactive (`isActive: false`) users are blocked from using the app even if already authenticated.
- Rate-change history writes are append-only and owner-restricted.
