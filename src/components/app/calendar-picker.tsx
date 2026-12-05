'use client';

import { Calendar } from '@heroui/react';
import { I18nProvider } from 'react-aria-components';
import { parseDate } from '@internationalized/date';

/**
 * Holiday date picker built with HeroUI v3's Calendar using only the
 * documented compound parts (Header / NavButton / Heading / Grid /
 * GridHeader / HeaderCell / GridBody / Cell / CellIndicator).
 *
 * The value stays the same 'YYYY-MM-DD' string the rest of the app already
 * stores in Firebase, so existing data, validation and logic are untouched.
 * Dates that already have a custom holiday show a small CellIndicator dot.
 * The `locale` prop keeps month/weekday names and digits in sync with the
 * app language (bn-BD → Bengali names + Bengali numerals, en-US → English).
 */
export function HolidayDateCalendar({
  value,
  onChange,
  locale,
  ariaLabel,
  markedDates = [],
}: {
  value: string;
  onChange: (date: string) => void;
  locale: string;
  ariaLabel: string;
  markedDates?: string[];
}) {
  return (
    <I18nProvider locale={locale}>
      <Calendar
        aria-label={ariaLabel}
        value={value ? parseDate(value) : null}
        onChange={(v) => onChange(v ? v.toString() : '')}
      >
        <Calendar.Header>
          <Calendar.NavButton slot="previous" />
          <Calendar.Heading />
          <Calendar.NavButton slot="next" />
        </Calendar.Header>
        <Calendar.Grid>
          <Calendar.GridHeader>
            {(day) => <Calendar.HeaderCell>{day}</Calendar.HeaderCell>}
          </Calendar.GridHeader>
          <Calendar.GridBody>
            {(date) => (
              <Calendar.Cell date={date}>
                {({ formattedDate }) => (
                  <>
                    {formattedDate}
                    {markedDates.includes(date.toString()) && (
                      <Calendar.CellIndicator />
                    )}
                  </>
                )}
              </Calendar.Cell>
            )}
          </Calendar.GridBody>
        </Calendar.Grid>
      </Calendar>
    </I18nProvider>
  );
}
