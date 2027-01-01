import { DayEntry, Trial } from '@/types/sleep';
import { StorageData } from './storage';

// Puts two copies of the log together, by comparing both with the copy they started from. That way an
// entry that is missing on one side is either new on the other or deleted here, and never a guess.

type Fields = Record<string, unknown>;

/** Equal as JSON, whatever the order of the fields. A field that is undefined is the same as a missing one. */
export const same = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && a.length !== (b as unknown[]).length) return false;
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => same((a as Fields)[k], (b as Fields)[k]));
};

/** The side that changed something. When both did, `both` decides. */
const pick = <T,>(base: T, mine: T, theirs: T, both: () => T): T =>
  same(mine, theirs) || same(theirs, base) ? mine : same(mine, base) ? theirs : both();

/** A deleted item comes back if the other side has changed it since. */
const mergeItems = <T extends { id: string }>(base: T[] = [], mine: T[] = [], theirs: T[] = [], both: (mine: T, theirs: T) => T): T[] => {
  const find = (list: T[], id: string) => list.find((i) => i.id === id);
  return [...new Set([...theirs, ...mine].map((i) => i.id))]
    .map((id) => {
      const [b, m, t] = [find(base, id), find(mine, id), find(theirs, id)];
      return pick(b, m, t, () => (m && t ? both(m, t) : m ?? t));
    })
    .filter((i) => i !== undefined);
};

const LISTS = ['sleepEpisodes', 'wakeBlocks', 'checkIns'];

const mergeFields = (base: Fields, mine: Fields, theirs: Fields, both: (key: string) => unknown): Fields => {
  const merged: Fields = {};
  for (const key of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    const value = pick(base[key], mine[key], theirs[key], () => both(key));
    if (value !== undefined) merged[key] = value;
  }
  return merged;
};

const mergeDay = (base?: DayEntry, mine?: DayEntry, theirs?: DayEntry): DayEntry | undefined =>
  pick(base, mine, theirs, () => {
    // Removed on one side and changed on the other: only what was there is removed
    const without = (day: DayEntry): DayEntry => ({ ...day, sleepEpisodes: [], wakeBlocks: [], checkIns: [] });
    const [b, m, t] = [base ?? {}, mine ?? without(base!), theirs ?? without(base!)] as unknown as Fields[];
    const mineIsNewer = Date.parse(m.updatedAt as string) >= Date.parse(t.updatedAt as string);
    const newest = <T,>(mine: T, theirs: T) => (mineIsNewer ? mine : theirs);
    const day = mergeFields(b, m, t, (key) =>
      LISTS.includes(key)
        ? mergeItems(b[key] as { id: string }[], m[key] as { id: string }[], t[key] as { id: string }[], newest)
        : newest(m[key], t[key]),
    ) as unknown as DayEntry;
    const owned = <T extends { dayEntryId: string }>(items: T[]) => items.map((i) => (i.dayEntryId === day.id ? i : { ...i, dayEntryId: day.id }));
    return {
      ...day,
      sleepEpisodes: owned(day.sleepEpisodes),
      wakeBlocks: owned(day.wakeBlocks),
      ...(day.checkIns ? { checkIns: owned(day.checkIns) } : {}),
    };
  });

/** Only one trial can be under way: the one that started last. */
export const oneRunning = (trials: Trial[]): Trial[] => {
  const running = trials.filter((t) => !t.ended).sort((a, b) => b.startsOn.localeCompare(a.startsOn));
  return trials.filter((t) => t.ended || t === running[0]);
};

/** `base` is null when it is not known what the two have in common. Then everything in both is kept. */
export const mergeLogs = (base: StorageData | null, mine: StorageData, theirs: StorageData): StorageData => {
  const on = (log: StorageData | null, date: string) => log?.entries.find((e) => e.date === date);
  return mergeFields((base ?? {}) as unknown as Fields, mine as unknown as Fields, theirs as unknown as Fields, (key) => {
    if (key === 'entries')
      return [...new Set([...theirs.entries, ...mine.entries].map((e) => e.date))]
        .map((date) => mergeDay(on(base, date), on(mine, date), on(theirs, date)))
        .filter((e) => e !== undefined);
    if (key === 'trials') return oneRunning(mergeItems(base?.trials, mine.trials, theirs.trials, (m, t) => (m.ended ? m : t)));
    if (key === 'activeSleep') {
      // Woke up in one place and went to sleep in another: the sleep that is still going on
      const [m, t] = [mine.activeSleep, theirs.activeSleep];
      return m && t ? (m.startedAt > t.startedAt ? m : t) : m ?? t;
    }
    return theirs[key as keyof StorageData];
  }) as unknown as StorageData;
};
