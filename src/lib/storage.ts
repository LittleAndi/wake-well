import { DayEntry, SleepEpisode, WakeBlock } from '@/types/sleep';
import { toLocalDate } from './time';

const STORAGE_KEY = 'sleep-logger-data';

export interface StorageData {
  entries: DayEntry[];
  preferences: {
    timezone: string;
  };
}

export const getStorageData = (): StorageData => {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('Failed to parse storage data:', e);
  }
  return {
    entries: [],
    preferences: {
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  };
};

export const saveStorageData = (data: StorageData): void => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
};

export const getDayEntry = (date: string): DayEntry | undefined => {
  const data = getStorageData();
  return data.entries.find((e) => e.date === date);
};

export const saveDayEntry = (entry: DayEntry): void => {
  const data = getStorageData();
  const index = data.entries.findIndex((e) => e.date === entry.date);
  if (index >= 0) {
    data.entries[index] = { ...entry, updatedAt: new Date().toISOString() };
  } else {
    data.entries.push(entry);
  }
  saveStorageData(data);
};

export const getEntriesInRange = (from: string, to: string): DayEntry[] => {
  const data = getStorageData();
  return data.entries
    .filter((e) => e.date >= from && e.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date));
};

export const getAllEntries = (): DayEntry[] => {
  return [...getStorageData().entries].sort((a, b) => a.date.localeCompare(b.date));
};

export const generateId = (): string => {
  return crypto.randomUUID();
};

export const createEmptyDayEntry = (date: string): DayEntry => ({
  id: generateId(),
  date,
  sleepEpisodes: [],
  wakeBlocks: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
});

export const formatDateForDisplay = (date: string): string => {
  return new Date(date + 'T12:00:00').toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
};

export const getToday = (): string => {
  return toLocalDate(new Date());
};

export const calculateDuration = (startAt: string, endAt: string): number => {
  const start = new Date(startAt);
  const end = new Date(endAt);
  return Math.round((end.getTime() - start.getTime()) / (1000 * 60));
};

export const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
};

export const formatTime = (isoString: string): string => {
  return new Date(isoString).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
};
