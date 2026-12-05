import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Noto_Serif_Bengali } from "next/font/google";
import { langInitScript } from "@/lib/i18n";
import { AppProviders } from "@/components/app/providers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Bengali-first UI font. Noto Serif Bengali covers Bengali script plus basic
// Latin, so the whole app renders in one consistent serif family; Geist stays
// as a deep fallback for any glyph Noto Serif Bengali does not include.
// It is a variable font, so no explicit weight list (Next.js 16 rejects it).
const notoSerifBengali = Noto_Serif_Bengali({
  variable: "--font-noto-serif-bengali",
  subsets: ["bengali"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Overtime Tracker BD - Overtime Calculation System",
  description: "Overtime tracking and calculation system - track your working hours accurately. Supports English and Bangla.",
  manifest: "/manifest.json",
  icons: {
    icon: "/logo.svg",
    apple: "/logo.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // maximumScale/userScalable removed: blocking page zoom violates WCAG 1.4.4
  // and hurts low-vision users. The visual design is unchanged.
  viewportFit: "cover",
  // Aurora Indigo redesign — primary brand (Tailwind/HeroUI indigo-600)
  themeColor: "#4F46E5",
};

// Blocking inline script that reads the persisted dark-mode preference BEFORE
// React hydrates, so the very first paint already uses the correct theme and
// users with dark mode no longer see a white flash.
const darkModeInitScript = `
(function(){
  try {
    var saved = localStorage.getItem('ot-dark-mode');
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var isDark = saved === 'true' || (!saved && prefersDark);
    if (isDark) {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="OT Tracker BD" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: langInitScript }} />
        <script dangerouslySetInnerHTML={{ __html: darkModeInitScript }} />
        <script dangerouslySetInnerHTML={{__html: `if('serviceWorker' in navigator){navigator.serviceWorker.register('/sw.js')}`}} />
      </head>
      <body
        className={`${notoSerifBengali.variable} ${geistSans.variable} ${geistMono.variable} antialiased bg-background text-foreground`}
      >
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
