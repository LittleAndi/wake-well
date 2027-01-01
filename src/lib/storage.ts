import { DayEntry, Trial } from '@/types/sleep';
import { toLocalDate } from './time';

export const STORAGE_KEY = 'sleep-logger-data';
/** What the server had last, see sync.ts */
export const BASE_KEY = 'wake-well-synced';

export interface StorageData {
  entries: DayEntry[];
  preferences: {
    timezone: string;
  };
  /** Set while asleep: waking turns it into a sleep entry */
  activeSleep?: { startedAt: string };
  trials?: Trial[];
}

export const emptyLog = (): StorageData => ({
  entries: [],
  preferences: { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
});

export const parseStorageData = (raw: string | null): StorageData => {
  if (raw) {
    try {
      const data = JSON.parse(raw);
      if (Array.isArray(data?.entries)) return data;
    } catch {
      // handled below
    }
    // Keep what can't be read, since the next save would replace it
    console.error('The saved log could not be read. A copy is kept.');
    localStorage.setItem(`${STORAGE_KEY}-unreadable`, raw);
  }
  // An empty log must not look like one where everything was deleted, since that would reach the server
  localStorage.removeItem(BASE_KEY);
  return emptyLog();
};

export const getStorageData = (): StorageData => parseStorageData(localStorage.getItem(STORAGE_KEY));

export const saveStorageData = (data: StorageData): void => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
};

const byDate = (a: DayEntry, b: DayEntry) => a.date.localeCompare(b.date);

export const getEntriesInRange = (from: string, to: string): DayEntry[] =>
  getStorageData().entries.filter((e) => e.date >= from && e.date <= to).sort(byDate);

export const getAllEntries = (): DayEntry[] => [...getStorageData().entries].sort(byDate);

export const generateId = (): string => crypto.randomUUID();

export const createEmptyDayEntry = (date: string): DayEntry => ({
  id: generateId(),
  date,
  sleepEpisodes: [],
  wakeBlocks: [],
  checkIns: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

export const getToday = (): string => toLocalDate(new Date());

export const calculateDuration = (startAt: string, endAt: string): number =>
  Math.round((Date.parse(endAt) - Date.parse(startAt)) / 60000);

export const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins} min`;
  if (mins === 0) return `${hours} h`;
  return `${hours} h ${mins} min`;
};
