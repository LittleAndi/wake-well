import { useEffect, useState, useSyncExternalStore } from 'react';
import { LogError } from './log';
import { emptyLog, parseStorageData, saveStorageData, StorageData, STORAGE_KEY } from './storage';

// The log as React sees it. It is always read from localStorage, so several tabs agree. sync.ts copies it
// to and from the server.

let raw: string | null | undefined;
let data: StorageData;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export const getLog = (): StorageData => {
  const now = localStorage.getItem(STORAGE_KEY);
  if (now !== raw || !data) {
    raw = now;
    data = parseStorageData(now);
  }
  return data;
};

/** Tells React that the log was replaced. */
export const changed = notify;

const onChange = new Set<() => void>();
/** Calls back after every change made here, but not for what came from the server. */
export const onLog = (listener: () => void) => void onChange.add(listener);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
};

export const useLog = () => useSyncExternalStore(subscribe, getLog);

export interface Message {
  text: string;
  error?: boolean;
  undo?: () => void;
}
let message: Message | null = null;
let timer: ReturnType<typeof setTimeout>;

export const say = (next: Message | null) => {
  message = next;
  clearTimeout(timer);
  if (next) timer = setTimeout(() => say(null), next.error ? 10_000 : 7_000);
  notify();
};

export const useMessage = () => useSyncExternalStore(subscribe, () => message);

/** Saves a change and offers to undo it. Returns false, and says why, if nothing was saved. */
export const change = (edit: (log: StorageData) => StorageData, done?: string): boolean => {
  const before = localStorage.getItem(STORAGE_KEY);
  try {
    saveStorageData(edit(getLog()));
  } catch (e) {
    if (!(e instanceof LogError)) console.error(e);
    say({ text: e instanceof LogError ? e.message : 'This could not be saved. The browser may be out of space.', error: true });
    return false;
  }
  const after = localStorage.getItem(STORAGE_KEY);
  const undo = () => {
    if (localStorage.getItem(STORAGE_KEY) !== after) {
      say({ text: 'The log has changed since then, so this can’t be undone. Change it in Days.', error: true });
      return;
    }
    // Not removed when there was nothing, since a log that is gone is fetched from the server again
    if (before === null) saveStorageData(emptyLog());
    else localStorage.setItem(STORAGE_KEY, before);
    say(null);
    onChange.forEach((l) => l());
  };
  say(done ? { text: done, undo } : null);
  onChange.forEach((l) => l());
  return true;
};

/** The time, kept up to date while the page is open and when it is opened again. */
export const useNow = (): Date => {
  const [now, setNow] = useState(() => new Date());
  const log = useLog();
  useEffect(() => {
    const tick = () => setNow(new Date());
    const interval = setInterval(tick, 15_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  // What was just saved must not be later than now
  const [seen, setSeen] = useState(log);
  if (seen !== log) {
    setSeen(log);
    setNow(new Date());
  }
  return now;
};
