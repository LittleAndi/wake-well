// Entries are saved in UTC (ISO strings), but every clock time and date a person sees or types is
// local. Convert with these, and never by cutting up the ISO string.

const two = (n: number) => String(n).padStart(2, '0');

/** The local clock time as HH:MM, which is what a time input wants. Empty when there is no time. */
export const toTimeInput = (at?: string | Date | null): string => {
  if (!at) return '';
  const d = new Date(at);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
};

/** The local date as YYYY-MM-DD. */
export const toLocalDate = (at: string | Date): string => {
  const d = new Date(at);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

/** A local date and clock time as a moment, moved by a number of whole days. */
export const atLocal = (date: string, time: string, dayOffset = 0): Date => {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, mo - 1, d + dayOffset, h, mi);
};

/** A time span that belongs to the day it ends on, like sleep: a later start was the day before. */
export const spanEndingOn = (date: string, start: string, end: string) => ({
  startAt: atLocal(date, start, start > end ? -1 : 0).toISOString(),
  endAt: atLocal(date, end).toISOString(),
});

/** A time span that belongs to the day it starts on: an earlier end is the day after. */
export const spanStartingOn = (date: string, start: string, end: string) => ({
  startAt: atLocal(date, start).toISOString(),
  endAt: atLocal(date, end, end < start ? 1 : 0).toISOString(),
});

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;

/** Moves a YYYY-MM-DD date by whole days. */
export const addDays = (date: string, days: number): string => toLocalDate(atLocal(date, '12:00', days));

/** The Monday of the week a date is in. */
export const mondayOf = (date: string): string => addDays(date, -((atLocal(date, '12:00').getDay() + 6) % 7));

export const formatDate = (date: string, style: 'long' | 'short' = 'long'): string =>
  atLocal(date, '12:00').toLocaleDateString(
    'en-GB',
    style === 'long' ? { weekday: 'long', day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short' },
  );
