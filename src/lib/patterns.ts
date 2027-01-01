import { DayEntry, SleepEpisode, Trial, TrialKind } from '@/types/sleep';
import { allSleeps, dayOf, findDay } from './log';
import { generateId, StorageData } from './storage';
import { addDays, atLocal, HOUR, MINUTE, toTimeInput } from './time';

// What the log says about alertness. Two things that happened together are never called cause and effect,
// and nothing is said from too few days.

export const NEEDED = { perInterval: 3, daysForHours: 5, daysPerSide: 5, daysInTrial: 3 };
const INTERVAL = 2; // hours
const AS_GOOD = 0.3;

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};
const ms = (at: string) => Date.parse(at);

export const dayAlertness = (day?: DayEntry): number | undefined => {
  const values = [...(day?.checkIns ?? []), ...(day?.wakeBlocks ?? [])].map((i) => i.alertness);
  return values.length ? mean(values) : undefined;
};

const nightsOf = (day?: DayEntry): SleepEpisode[] =>
  (day?.sleepEpisodes ?? []).filter((s) => s.type === 'night').sort((a, b) => ms(a.startAt) - ms(b.startAt));

/** Minutes after noon the day before, so that 23:30 comes before 00:30. Clock time, also when it changes. */
const clockMinutes = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return ((h + 12) % 24) * 60 + m;
};
export const fromClockMinutes = (minutes: number): string => {
  const ofDay = (Math.round(minutes) + 12 * 60) % (24 * 60);
  return `${String(Math.floor(ofDay / 60)).padStart(2, '0')}:${String(ofDay % 60).padStart(2, '0')}`;
};

export interface HourInterval {
  from: number;
  to: number;
  alertness: number;
  ratings: number;
}

/** Alertness by hours since waking from the night. A wake block counts in each interval it covers half an hour of. */
export const byHoursAwake = (log: StorageData): { intervals: HourInterval[]; best?: { from: number; to: number }; ratings: number; days: number } => {
  const wakings = allSleeps(log).filter((s) => s.type === 'night').map((s) => ms(s.endAt)).sort((a, b) => a - b);
  const found = new Map<number, number[]>();
  const days = new Set<string>();
  let ratings = 0;

  for (const day of log.entries) {
    const spans = [
      ...(day.checkIns ?? []).map((c) => ({ from: ms(c.at), to: ms(c.at), value: c.alertness })),
      ...day.wakeBlocks.map((b) => ({ from: ms(b.startAt), to: ms(b.endAt), value: b.alertness })),
    ];
    for (const { from, to, value } of spans) {
      const woke = wakings.filter((w) => w <= from + MINUTE).pop();
      if (woke === undefined || from - woke > 20 * HOUR) continue;
      ratings++;
      days.add(day.date);
      const size = INTERVAL * HOUR;
      const start = Math.max(0, from - woke);
      const end = Math.max(start, to - woke);
      for (let i = Math.floor(start / size); i * size <= end; i++) {
        const covered = Math.min(end, (i + 1) * size) - Math.max(start, i * size);
        const short = end - start < HOUR / 2 && start >= i * size;
        if (covered >= HOUR / 2 || short) found.set(i, [...(found.get(i) ?? []), value]);
      }
    }
  }

  const intervals = [...found]
    .filter(([, values]) => values.length >= NEEDED.perInterval)
    .sort(([a], [b]) => a - b)
    .map(([i, values]) => ({ from: i * INTERVAL, to: (i + 1) * INTERVAL, alertness: mean(values), ratings: values.length }));
  const enough = days.size >= NEEDED.daysForHours && intervals.length >= 3;
  let best: { from: number; to: number } | undefined;
  if (enough) {
    const top = intervals.reduce((a, b) => (b.alertness > a.alertness ? b : a));
    best = { from: top.from, to: top.to };
    // Neighbours that are as good belong to the best hours too
    const asGood = (i: HourInterval) => top.alertness - i.alertness < AS_GOOD;
    for (const i of intervals) if (i.from === best.to && asGood(i)) best.to = i.to;
    for (const i of [...intervals].reverse()) if (i.to === best.from && asGood(i)) best.from = i.from;
  }
  return { intervals, best, ratings, days: days.size };
};

interface NightAndDay {
  minutes: number;
  bedtime: number;
  waking: number;
  /** Minutes from the usual bedtime */
  drift: number;
  alertness: number;
}

const nightsAndDays = (log: StorageData): NightAndDay[] => {
  const days = log.entries.flatMap((day) => {
    const nights = nightsOf(day);
    const alertness = dayAlertness(day);
    if (!nights.length || alertness === undefined) return [];
    return [{
      minutes: nights.reduce((sum, s) => sum + (ms(s.endAt) - ms(s.startAt)) / MINUTE, 0),
      bedtime: clockMinutes(toTimeInput(nights[0].startAt)),
      waking: clockMinutes(toTimeInput(nights[nights.length - 1].endAt)),
      alertness,
    }];
  });
  const usual = days.length ? median(days.map((d) => d.bedtime)) : 0;
  return days.map((d) => ({ ...d, drift: Math.abs(d.bedtime - usual) }));
};

export interface Comparison {
  /** The middle value, which splits the days in two: minutes of sleep, or a bedtime for fromClockMinutes */
  split: number;
  above: { alertness: number; days: number };
  below: { alertness: number; days: number };
}

const compare = (days: NightAndDay[], by: 'minutes' | 'bedtime' | 'drift'): Comparison | undefined => {
  if (!days.length) return;
  const values = days.map((d) => d[by]);
  const lowest = Math.min(...values);
  let split = Math.round(median(values) / 5) * 5;
  // When most days share the lowest value, compare them with the rest
  if (split <= lowest) split = Math.ceil(Math.min(...values.filter((v) => v >= lowest + 5)) / 5) * 5;
  const above = days.filter((d) => d[by] >= split).map((d) => d.alertness);
  const below = days.filter((d) => d[by] < split).map((d) => d.alertness);
  if (Math.min(above.length, below.length) < NEEDED.daysPerSide) return;
  return { split, above: { alertness: mean(above), days: above.length }, below: { alertness: mean(below), days: below.length } };
};

/** The middle half of the values lies within this many minutes. */
const spread = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted[Math.floor((sorted.length - 1) * 0.75)] - sorted[Math.ceil((sorted.length - 1) * 0.25)];
  return Math.max(5, Math.round(middle / 5) * 5);
};

export const nightPatterns = (log: StorageData) => {
  const days = nightsAndDays(log);
  return {
    days: days.length,
    length: compare(days, 'minutes'),
    bedtime: compare(days, 'bedtime'),
    evenness: compare(days, 'drift'),
    rhythm: days.length >= NEEDED.daysPerSide
      ? { bedtime: spread(days.map((d) => d.bedtime)), waking: spread(days.map((d) => d.waking)) }
      : undefined,
  };
};

// Trials

const NIGHTS = 7;
const WAKE_MARGIN = 20;
const NAP_MAX = 30;

export const trialDays = (trial: Trial): string[] => Array.from({ length: NIGHTS }, (_, i) => addDays(trial.startsOn, i));
export const activeTrial = (log: StorageData): Trial | undefined => log.trials?.find((t) => !t.ended);

export const goalText = ({ kind, time }: Pick<Trial, 'kind' | 'time'>): string =>
  ({ bedtime: `Asleep by ${time}`, wake: `Wake at ${time}`, nap: `A nap of at most ${NAP_MAX} minutes` })[kind];

/** A time to start from: half an hour earlier to bed than usual, or the usual time to wake. */
export const suggestedTime = (log: StorageData, kind: TrialKind): string | undefined => {
  if (kind === 'nap') return;
  const nights = [...log.entries].sort((a, b) => b.date.localeCompare(a.date)).map(nightsOf).filter((n) => n.length).slice(0, 14);
  if (!nights.length) return kind === 'bedtime' ? '23:00' : '07:00';
  const usual = kind === 'bedtime'
    ? median(nights.map((n) => clockMinutes(toTimeInput(n[0].startAt)))) - 30
    : median(nights.map((n) => clockMinutes(toTimeInput(n[n.length - 1].endAt))));
  return fromClockMinutes(Math.round(usual / 15) * 15);
};

export type NightResult = 'kept' | 'missed' | 'not logged' | 'to come';

const resultOf = (log: StorageData, trial: Trial, date: string, today: string): NightResult => {
  if (date > today) return 'to come';
  const day = findDay(log, date);
  const nights = nightsOf(day);
  if (trial.kind === 'nap') {
    const naps = (day?.sleepEpisodes ?? []).filter((s) => s.type === 'nap');
    if (naps.length) return naps.reduce((sum, s) => sum + (ms(s.endAt) - ms(s.startAt)) / MINUTE, 0) <= NAP_MAX + 1 ? 'kept' : 'missed';
    if (date === today) return 'to come';
    return nights.length ? 'missed' : 'not logged';
  }
  if (!nights.length) return date === today ? 'to come' : 'not logged';
  const goal = clockMinutes(trial.time!);
  return trial.kind === 'bedtime'
    ? clockMinutes(toTimeInput(nights[0].startAt)) <= goal ? 'kept' : 'missed'
    : Math.abs(clockMinutes(toTimeInput(nights[nights.length - 1].endAt)) - goal) <= WAKE_MARGIN ? 'kept' : 'missed';
};

export interface TrialResult {
  nights: { date: string; result: NightResult }[];
  kept: number;
  over: boolean;
  during?: { alertness: number; days: number };
  before?: { alertness: number; days: number };
  /** Enough days on both sides, and the seven nights are over */
  settled: boolean;
}

/** The days of a trial, next to the 14 days before it. */
export const trialResult = (log: StorageData, trial: Trial, now: Date): TrialResult => {
  const today = dayOf(log, now);
  const last = trial.ended?.on ?? today;
  const dates = trialDays(trial);
  const nights = dates.map((date) => ({ date, result: resultOf(log, trial, date, last < today ? last : today) }));
  const average = (of: string[]) => {
    const values = of.map((d) => dayAlertness(findDay(log, d))).filter((v) => v !== undefined);
    return values.length >= NEEDED.daysInTrial ? { alertness: mean(values), days: values.length } : undefined;
  };
  const during = average(dates.filter((d) => d <= last));
  const before = average(Array.from({ length: 14 }, (_, i) => addDays(trial.startsOn, -1 - i)));
  const over = today > dates[NIGHTS - 1];
  return {
    nights,
    kept: nights.filter((n) => n.result === 'kept').length,
    over,
    during,
    before,
    settled: over && Math.min(during?.days ?? 0, before?.days ?? 0) >= NEEDED.daysPerSide,
  };
};

/** Starts tonight, so the first day is tomorrow. */
export const startTrial = (log: StorageData, kind: TrialKind, time: string | undefined, now = new Date()): StorageData => ({
  ...log,
  trials: [...(log.trials ?? []).filter((t) => t.ended), { id: generateId(), kind, time, startsOn: addDays(dayOf(log, now), 1) }],
});

/** One that is ended before its first day is forgotten. */
export const endTrial = (log: StorageData, kept: boolean, now = new Date()): StorageData => {
  const on = dayOf(log, now);
  return {
    ...log,
    trials: (log.trials ?? []).flatMap((t) => (t.ended ? [t] : on < t.startsOn ? [] : [{ ...t, ended: { on, kept } }])),
  };
};
