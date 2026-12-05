'use client';

import React from 'react';
import { Accordion, AccordionHeading, AccordionItem, AccordionPanel, AccordionTrigger, Button, Card, CardContent } from '@heroui/react';
import { ArrowLeft } from '@gravity-ui/icons';
import { useI18n } from '@/lib/i18n';

interface GuideTopic {
  title: string;
  detail: string;
}

const EN_TOPICS: GuideTopic[] = [
  { title: 'Calendar & entries', detail: 'Tap any date on the calendar to add an overtime entry. Tap an existing entry to edit or delete it. Colored dots mark weekly holidays and custom holidays; today gets a highlighted ring.' },
  { title: 'Shift time & meal break', detail: 'Enter shift start and end time — the app calculates worked hours and subtracts your configured meal break automatically. You can always override the OT and shift hours by hand.' },
  { title: 'Double rate on weekly holiday', detail: 'On your weekly holiday day (default Sunday) both shift and OT hours are paid at double the basic rate. Custom holidays multiply by the rate you set (×1.5, ×2, ×3).' },
  { title: 'Salary cycle', detail: 'Set a month start date (e.g. 25th) in Settings to make the salary cycle run from the 25th to the 24th of the next month. Calendar, summaries and reports all follow your cycle.' },
  { title: 'Bulk entry', detail: 'Add the same OT/shift values to a date range at once, optionally skipping weekly holidays and holidays.' },
  { title: 'CSV import & Excel export', detail: 'Paste CSV rows (date, OT hours, shift hours, note) to import many entries at once, or download the month as .xlsx/.csv with all money calculations.' },
  { title: 'Reports & salary slip', detail: 'Generate a printable monthly report or a formal salary slip (PDF via print dialog) with the full earnings breakdown.' },
  { title: 'Offline mode', detail: 'No internet? Entries are saved locally and a banner shows the pending count. Everything syncs automatically when you are back online.' },
  { title: 'Language & digits', detail: 'Switch between English and Bangla from the header menu or Settings. Every label, date, month name and number (০-৯) is converted instantly.' },
  { title: 'Dark mode', detail: 'Toggle dark mode from the header menu or with the animated switch in Settings. Your choice is remembered on this device.' },
];

const BN_TOPICS: GuideTopic[] = [
  { title: 'ক্যালেন্ডার ও এন্ট্রি', detail: 'ক্যালেন্ডারের যেকোনো তারিখে ক্লিক করে ওভারটাইম এন্ট্রি যোগ করুন। বিদ্যমান এন্ট্রিতে ক্লিক করে সম্পাদনা বা মুছে ফেলুন। সাপ্তাহিক ছুটি ও কাস্টম হলিডে রঙিন ডট দিয়ে দেখানো হয়; আজকের তারিখ হাইলাইট করা থাকে।' },
  { title: 'শিফট সময় ও খাবার বিরতি', detail: 'শিফট শুরু ও শেষের সময় দিন — অ্যাপ নিজেই কাজের ঘণ্টা হিসাব করে আপনার সেট করা খাবার বিরতি বাদ দেবে। OT ও শিফট ঘণ্টা চাইলে হাতে ঠিক করতে পারবেন।' },
  { title: 'সাপ্তাহিক ছুটিতে ডবল রেট', detail: 'আপনার সাপ্তাহিক ছুটির দিনে (ডিফল্ট রবিবার) শিফট ও OT দুটোই বেসিক রেটের ডবল হিসাব হয়। কাস্টম হলিডেতে আপনার সেট করা রেট গুণ হয় (×১.৫, ×২, ×৩)।' },
  { title: 'বেতন সাইকেল', detail: 'সেটিংসে মাসের সূচনা তারিখ (যেমন ২৫ তারিখ) দিলে সাইকেল চলবে ২৫ থেকে পরের মাসের ২৪ তারিখ পর্যন্ত। ক্যালেন্ডার, সারসংক্ষেপ ও রিপোর্ট সবই সাইকেল অনুযায়ী চলে।' },
  { title: 'বাল্ক এন্ট্রি', detail: 'একটি তারিখ-পরিসরে একসাথে একই OT/শিফট ভ্যালু যোগ করুন; চাইলে সাপ্তাহিক ছুটি ও হলিডে বাদ দিতে পারবেন।' },
  { title: 'CSV ইমপোর্ট ও Excel এক্সপোর্ট', detail: 'CSV লাইন পেস্ট করে (তারিখ, OT ঘণ্টা, শিফট ঘণ্টা, নোট) একসাথে অনেক এন্ট্রি ইমপোর্ট করুন, অথবা পুরো মাসের .xlsx/.csv ডাউনলোড করুন — সব টাকার হিসাবসহ।' },
  { title: 'রিপোর্ট ও সালারি স্লিপ', detail: 'প্রিন্টযোগ্য মাসিক রিপোর্ট বা আনুষ্ঠানিক সালারি স্লিপ (প্রিন্ট ডায়ালগ দিয়ে PDF) তৈরি করুন — সম্পূর্ণ আয়ের বিবরণসহ।' },
  { title: 'অফলাইন মোড', detail: 'ইন্টারনেট না থাকলে এন্ট্রি লোকালি সেভ হয় এবং ব্যানারে পেন্ডিং সংখ্যা দেখা যায়। অনলাইনে এলে সব স্বয়ংক্রিয়ভাবে সিঙ্ক হয়ে যায়।' },
  { title: 'ভাষা ও সংখ্যা', detail: 'হেডার মেনু বা সেটিংস থেকে English/Bangla বদলান। প্রতিটি লেখা, তারিখ, মাসের নাম ও সংখ্যা (০-৯) সাথে সাথে রূপান্তরিত হয়।' },
  { title: 'ডার্ক মোড', detail: 'হেডার মেনু বা সেটিংসের অ্যানিমেটেড সুইচ দিয়ে ডার্ক মোড টগল করুন। আপনার পছন্দ এই ডিভাইসে মনে রাখা হয়।' },
];

export function UserGuidePage({ onBack }: { onBack: () => void }) {
  const { t, lang } = useI18n();
  const topics = lang === 'bn' ? BN_TOPICS : EN_TOPICS;

  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="sticky top-0 z-30 border-b border-border bg-surface safe-area-top">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <Button variant="ghost" isIconOnly size="sm" onPress={onBack} aria-label={t('close')}>
            <ArrowLeft className="size-4" />
          </Button>
          <h1 className="flex-1 text-sm font-semibold text-foreground">{t('userGuide')}</h1>
        </div>
      </header>

      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        <Card variant="tertiary">
          <CardContent className="p-6 text-center">
            <h2 className="text-xl font-bold text-foreground">{lang === 'bn' ? 'কিভাবে ব্যবহার করবেন' : 'How to use'}</h2>
            <p className="mt-2 text-sm text-muted">
              {lang === 'bn'
                ? 'ওভারটাইম ট্র্যাকিং সিস্টেমের সব ফিচারের সংক্ষিপ্ত গাইড'
                : 'A quick guide to every feature of the overtime tracking system'}
            </p>
          </CardContent>
        </Card>

        <Card variant="secondary">
          <CardContent className="p-2 sm:p-4">
            <Accordion>
              {topics.map((topic, idx) => (
                <AccordionItem key={idx} id={`guide-${idx}`}>
                  <AccordionHeading>
                    <AccordionTrigger>
                      <span className="text-sm font-medium">{topic.title}</span>
                    </AccordionTrigger>
                  </AccordionHeading>
                  <AccordionPanel>
                    <p className="text-sm leading-relaxed text-muted">{topic.detail}</p>
                  </AccordionPanel>
                </AccordionItem>
              ))}
            </Accordion>
          </CardContent>
        </Card>

        <p className="pb-4 text-center text-xs text-muted">{t('appName')}</p>
      </div>
    </div>
  );
}
