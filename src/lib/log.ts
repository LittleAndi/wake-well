import { CheckIn, DayEntry, SleepEpisode, SleepType, WakeBlock } from '@/types/sleep';
import { createEmptyDayEntry, generateId, StorageData } from './storage';
import { addDays, atLocal, HOUR, MINUTE, toLocalDate } from './time';

// Everything that changes the log. Each function takes the log and gives back a changed copy, or throws
// a LogError with a message that can be shown.

export class LogError extends Error {}

export type Entry =
  | { kind: 'checkIn'; item: CheckIn }
  | { kind: 'sleep'; item: SleepEpisode }
  | { kind: 'block'; item: WakeBlock };

const LIST = { checkIn: 'checkIns', sleep: 'sleepEpisodes', block: 'wakeBlocks' } as const;

const all = <T,>(data: StorageData, pick: (e: DayEntry) => T[] | undefined): T[] => data.entries.flatMap((e) => pick(e) ?? []);
export const allSleeps = (data: StorageData) => all(data, (e) => e.sleepEpisodes);
export const allCheckIns = (data: StorageData) => all(data, (e) => e.checkIns);
const allBlocks = (data: StorageData) => all(data, (e) => e.wakeBlocks);

export const findDay = (data: StorageData, date: string) => data.entries.find((e) => e.date === date);

/** When a moment before 04:00 is part of the evening before, the night has not started yet. */
const NIGHT_ENDS = 4;

/**
 * The day a moment belongs to. Before 04:00 that is still the day before, until someone has woken up:
 * a check-in at 00:30 before bed says something about the day that is ending.
 */
export const dayOf = (data: StorageData, at: Date): string => {
  const date = toLocalDate(at);
  if (at.getHours() >= NIGHT_ENDS) return date;
  const midnight = atLocal(date, '00:00').getTime();
  const wokeUp = allSleeps(data).some((s) => Date.parse(s.endAt) > midnight && Date.parse(s.endAt) <= at.getTime());
  return wokeUp ? date : addDays(date, -1);
};

/** The moment a clock time means for a check-in or block on a day. The reverse of dayOf. */
export const momentOn = (data: StorageData, date: string, time: string): Date => {
  const sameDate = atLocal(date, time);
  if (sameDate.getHours() >= NIGHT_ENDS) return sameDate;
  return dayOf(data, sameDate) === date ? sameDate : atLocal(date, time, 1);
};

/** The sleep that ended last, at or before a moment. */
export const lastSleep = (data: StorageData, before: Date): SleepEpisode | undefined =>
  allSleeps(data)
    .filter((s) => Date.parse(s.endAt) <= before.getTime())
    .sort((a, b) => Date.parse(b.endAt) - Date.parse(a.endAt))[0];

export const isNight = (at: Date) => at.getHours() >= 21 || at.getHours() < 5;

/** A short sleep that starts in the daytime is a nap. It can be changed in Days. */
export const guessType = (startAt: string, endAt: string): SleepType => {
  const hour = new Date(startAt).getHours();
  return hour >= 9 && hour < 21 && Date.parse(endAt) - Date.parse(startAt) < 4 * HOUR ? 'nap' : 'night';
};

const withDay = (data: StorageData, date: string, change: (day: DayEntry) => DayEntry): StorageData => {
  const updatedAt = new Date().toISOString();
  const exists = findDay(data, date);
  const changed = { ...change(exists ?? createEmptyDayEntry(date)), updatedAt };
  return {
    ...data,
    entries: exists ? data.entries.map((e) => (e === exists ? changed : e)) : [...data.entries, changed],
  };
};

/** Changes fields of a day itself, such as its note. */
export const changeDay = (data: StorageData, date: string, fields: Partial<DayEntry>) =>
  withDay(data, date, (day) => ({ ...day, ...fields }));

/** Compared in whole minutes, which is what the forms show */
const min = (at: string) => Math.floor(Date.parse(at) / MINUTE);

const overlaps = (a: { startAt: string; endAt: string }, b: { startAt: string; endAt: string }) =>
  min(a.startAt) < min(b.endAt) && min(b.startAt) < min(a.endAt);

const check = (data: StorageData, { kind, item }: Entry, now: Date) => {
  const last = kind === 'checkIn' ? item.at : item.endAt;
  if (Date.parse(last) > now.getTime() + MINUTE) throw new LogError('That time has not happened yet.');

  if (kind === 'checkIn') {
    if (allSleeps(data).some((s) => min(item.at) > min(s.startAt) && min(item.at) < min(s.endAt)))
      throw new LogError('You were asleep then. Change the sleep first.');
    return;
  }
  if (min(item.endAt) <= min(item.startAt)) throw new LogError('The end must come after the start.');
  const others = (list: { id: string; startAt: string; endAt: string }[]) => list.some((o) => o.id !== item.id && overlaps(o, item));
  if (others(allSleeps(data))) throw new LogError('That overlaps another sleep.');
  if (others(allBlocks(data))) throw new LogError('That overlaps a wake block.');
  if (
    kind === 'sleep' &&
    allCheckIns(data).some((c) => min(c.at) > min(item.startAt) && min(c.at) < min(item.endAt))
  )
    throw new LogError('You have a check-in during that time.');
};

const findEntry = (data: StorageData, kind: Entry['kind'], id: string) => {
  for (const day of data.entries) {
    const item = (day[LIST[kind]] as { id: string }[] | undefined)?.find((i) => i.id === id);
    if (item) return { day, item };
  }
};

const times = ({ kind, item }: Entry) => (kind === 'checkIn' ? item.at : `${item.startAt}/${item.endAt}`);

/** Adds an entry to a day, or replaces the one with the same id. It moves if its day has changed. */
export const saveEntry = (data: StorageData, date: string, entry: Entry, now = new Date()): StorageData => {
  const before = findEntry(data, entry.kind, entry.item.id);
  // An old entry with odd times can still have its note changed
  if (!before || times({ kind: entry.kind, item: before.item } as Entry) !== times(entry)) check(data, entry, now);

  const list = LIST[entry.kind];
  const moved = before && before.day.date !== date;
  const from = moved ? removeEntry(data, entry.kind, entry.item.id) : data;
  return withDay(from, date, (day) => {
    const item = { ...entry.item, dayEntryId: day.id };
    const items = (day[list] ?? []) as { id: string }[];
    return {
      ...day,
      [list]: items.some((i) => i.id === item.id) ? items.map((i) => (i.id === item.id ? item : i)) : [...items, item],
    };
  });
};

export const removeEntry = (data: StorageData, kind: Entry['kind'], id: string): StorageData => {
  const found = findEntry(data, kind, id);
  if (!found) return data;
  const list = LIST[kind];
  return withDay(data, found.day.date, (day) => ({
    ...day,
    [list]: (day[list] as { id: string }[]).filter((i) => i.id !== id),
  }));
};

/** A second tap this soon after the first corrects it, instead of adding another check-in. */
const CORRECTS_WITHIN = 5 * MINUTE;

export const latestCheckIn = (data: StorageData): CheckIn | undefined =>
  allCheckIns(data).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];

export const checkInNow = (data: StorageData, alertness: number, now = new Date()): StorageData => {
  const last = latestCheckIn(data);
  const since = last ? now.getTime() - Date.parse(last.at) : Infinity;
  const slept = last && allSleeps(data).some((s) => Date.parse(s.endAt) > Date.parse(last.at));
  const date = dayOf(data, now);
  const item: CheckIn =
    since >= 0 && since < CORRECTS_WITHIN && !slept
      ? { ...last, alertness }
      : { id: generateId(), dayEntryId: '', at: now.toISOString(), alertness };
  return withDay(data, findEntry(data, 'checkIn', item.id)?.day.date ?? date, (day) => ({
    ...day,
    checkIns: [...(day.checkIns ?? []).filter((c) => c.id !== item.id), { ...item, dayEntryId: day.id }],
  }));
};

export const startSleep = (data: StorageData, now = new Date()): StorageData =>
  data.activeSleep ? data : { ...data, activeSleep: { startedAt: now.toISOString() } };

export const cancelSleep = ({ activeSleep: _, ...data }: StorageData): StorageData => data;

/** Never refused: a night that overlaps something is saved as it is, and can be put right in Days. */
export const wakeUp = (data: StorageData, now = new Date()): StorageData => {
  if (!data.activeSleep) return data;
  const startAt = data.activeSleep.startedAt;
  const endAt = now.toISOString();
  return withDay(cancelSleep(data), toLocalDate(now), (day) => ({
    ...day,
    sleepEpisodes: [
      ...day.sleepEpisodes,
      {
        // The same night, also when two devices say that it is over
        id: `sleep-${startAt}`,
        dayEntryId: day.id,
        type: guessType(startAt, endAt),
        startAt,
        endAt,
        timeInBedMinutes: Math.round((Date.parse(endAt) - Date.parse(startAt)) / MINUTE),
      },
    ],
  }));
};

/** New times for a sleep, with the day and the time in bed that follow from them. */
export const retime = (sleep: SleepEpisode, startAt: string, endAt: string): SleepEpisode => ({
  ...sleep,
  startAt,
  endAt,
  timeInBedMinutes: Math.round((Date.parse(endAt) - Date.parse(startAt)) / MINUTE),
});
