import { z } from 'zod';
import { ACTIVITY_CATEGORIES, ActivityCategory, DayEntry, Trial } from '@/types/sleep';
import { StorageData } from './storage';

// Loose objects keep fields this version doesn't know about, so nothing is lost on the way.
// Optional numbers may be null: that is how JSON writes a number the form couldn't read.
const time = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'is not a valid time');
const optionalText = z.string().nullish();
const optionalNumber = z.number().nullish();
const categories = ACTIVITY_CATEGORIES.map((c) => c.value) as [ActivityCategory, ...ActivityCategory[]];

const sleepEpisode = z.looseObject({
  id: z.string().min(1),
  dayEntryId: z.string(),
  type: z.enum(['night', 'nap']),
  startAt: time,
  endAt: time,
  timeInBedMinutes: optionalNumber,
  estimatedSleepMinutes: optionalNumber,
  awakeningsCount: optionalNumber,
  notes: optionalText,
});

const wakeBlock = z.looseObject({
  id: z.string().min(1),
  dayEntryId: z.string(),
  startAt: time,
  endAt: time,
  activityCategory: z.enum(categories),
  activityLabel: optionalText,
  alertness: z.number(),
  mentalClarity: z.number(),
  physicalEnergy: optionalNumber,
  mood: optionalNumber,
  notes: optionalText,
});

const checkIn = z.looseObject({
  id: z.string().min(1),
  dayEntryId: z.string(),
  at: time,
  alertness: z.number(),
  mentalClarity: optionalNumber,
  activityCategory: z.enum(categories).nullish(),
  activityLabel: optionalText,
  notes: optionalText,
});

const peakDip = z.looseObject({ startAt: time, endAt: time, note: optionalText });

const dayEntry = z.looseObject({
  id: z.string().min(1),
  date: z.iso.date(),
  overallDayQuality: optionalNumber,
  energyProfile: z.enum(['even', 'spiky']).nullish(),
  peak: peakDip.nullish(),
  dip: peakDip.nullish(),
  freeComment: optionalText,
  sleepEpisodes: z.array(sleepEpisode),
  wakeBlocks: z.array(wakeBlock),
  checkIns: z.array(checkIn).optional(),
  createdAt: time,
  updatedAt: time,
});

const trial = z.looseObject({
  id: z.string().min(1),
  kind: z.enum(['bedtime', 'wake', 'nap']),
  time: z.string().regex(/^\d\d:\d\d$/).nullish(),
  startsOn: z.iso.date(),
  ended: z.looseObject({ on: z.iso.date(), kept: z.boolean() }).nullish(),
});

const exportFile = z.looseObject({ version: z.enum(['1.0', '1.1']), days: z.array(dayEntry), trials: z.array(trial).optional() });

export interface ImportResult {
  log: StorageData;
  added: number;
  updated: number;
  unchanged: number;
}

/** Reads a file made by exportToJSON. Throws an error with a readable message if anything is wrong. */
export const parseExport = (text: string): { days: DayEntry[]; trials: Trial[] } => {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error('This is not a JSON file.');
  }
  const result = exportFile.safeParse(json);
  if (!result.success) {
    const { path, message } = result.error.issues[0];
    throw new Error(
      path[0] === 'days' && path.length > 1
        ? `Day ${Number(path[1]) + 1} in the file has a problem. ${path.slice(2).join('.')}: ${message}`
        : 'This is not a JSON export from this app.',
    );
  }
  return { days: result.data.days as DayEntry[], trials: (result.data.trials ?? []) as Trial[] };
};

/** Adds days and trials to the log. When a day exists in both places, the one changed last is kept whole. */
export const importEntries = (log: StorageData, { days, trials }: { days: DayEntry[]; trials: Trial[] }): ImportResult => {
  const byDate = new Map(log.entries.map((e) => [e.date, e]));
  const count = { added: 0, updated: 0, unchanged: 0 };

  for (const day of days) {
    const existing = byDate.get(day.date);
    if (existing && Date.parse(existing.updatedAt) >= Date.parse(day.updatedAt)) {
      count.unchanged++;
      continue;
    }
    byDate.set(day.date, day);
    count[existing ? 'updated' : 'added']++;
  }

  const known = new Map((log.trials ?? []).map((t) => [t.id, t]));
  // The same trial, ended in one place, has ended
  for (const t of trials) if (!known.get(t.id)?.ended) known.set(t.id, t);
  // Only one can be under way
  const running = [...known.values()].filter((t) => !t.ended).sort((a, b) => b.startsOn.localeCompare(a.startsOn));
  const merged = [...known.values()].filter((t) => t.ended || t === running[0]);

  return { ...count, log: { ...log, entries: [...byDate.values()], ...(merged.length ? { trials: merged } : {}) } };
};
