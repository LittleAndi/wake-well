import { saveStorageData, StorageData } from '@/lib/storage';
import { CheckIn, DayEntry, SleepEpisode, WakeBlock } from '@/types/sleep';

/** Test times are written as local time in Stockholm, which vitest.config.ts sets. */
export const iso = (local: string) => new Date(local).toISOString();

export const day = (date: string, rest: Partial<DayEntry> = {}): DayEntry => ({
  id: `day-${date}`, date, sleepEpisodes: [], wakeBlocks: [],
  createdAt: `${date}T06:00:00.000Z`, updatedAt: `${date}T06:00:00.000Z`, ...rest,
});
export const night = (from: string, to: string, rest: Partial<SleepEpisode> = {}): SleepEpisode => ({
  id: `s-${to}`, dayEntryId: '', type: 'night', startAt: iso(from), endAt: iso(to),
  timeInBedMinutes: (Date.parse(iso(to)) - Date.parse(iso(from))) / 60000, ...rest,
});
export const checkIn = (at: string, alertness: number, rest: Partial<CheckIn> = {}): CheckIn => ({
  id: `c-${at}`, dayEntryId: '', at: iso(at), alertness, ...rest,
});
export const block = (from: string, to: string, rest: Partial<WakeBlock> = {}): WakeBlock => ({
  id: `b-${from}`, dayEntryId: '', startAt: iso(from), endAt: iso(to), activityCategory: 'admin', alertness: 5, mentalClarity: 6, ...rest,
});
export const log = (...entries: DayEntry[]): StorageData => ({ entries, preferences: { timezone: 'Europe/Stockholm' } });
export const store = (...entries: DayEntry[]) => saveStorageData(log(...entries));
