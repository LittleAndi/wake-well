import { useSyncExternalStore } from 'react';
import { mergeLogs, same } from './merge';
import { BASE_KEY, emptyLog, getStorageData, saveStorageData, StorageData, STORAGE_KEY } from './storage';
import { changed, onLog } from './store';

// Keeps the log in this browser and the one on the server the same. The app always reads and writes the
// browser's copy, so it works without a connection, and this runs beside it when there is one.

/** What the server had when this browser last agreed with it. */
interface Base {
  user: string;
  rev: string | null;
  log: StorageData | null;
}
interface Answer {
  user: string;
  rev: string | null;
  known: boolean;
  log?: StorageData | null;
}

export interface SyncState {
  user?: string;
  /** When the two were last the same */
  at?: string;
  /** Why the last try didn't work */
  problem?: 'offline' | 'unknown-user' | 'failed';
}

const AT_KEY = 'wake-well-synced-at';
const TRIES = 5;
const EVERY = 60_000;

const readBase = (): Base | null => {
  try {
    const base = JSON.parse(localStorage.getItem(BASE_KEY) ?? 'null');
    return typeof base?.user === 'string' && (base.log === null || Array.isArray(base.log?.entries)) ? base : null;
  } catch {
    return null;
  }
};
const writeBase = (base: Base) => localStorage.setItem(BASE_KEY, JSON.stringify(base));

let state: SyncState | undefined;
const listeners = new Set<() => void>();
const getState = (): SyncState => (state ??= { user: readBase()?.user, at: localStorage.getItem(AT_KEY) ?? undefined });
const report = (next: SyncState) => {
  state = next;
  listeners.forEach((l) => l());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useSync = () => useSyncExternalStore(subscribe, getState);

class SyncProblem extends Error {
  problem: SyncState['problem'];
  constructor(problem: SyncState['problem']) {
    super(problem);
    this.problem = problem;
  }
}

const ask = async (path: string, init?: RequestInit): Promise<{ status: number; body: Answer }> => {
  let response: Response;
  try {
    response = await fetch(path, { ...init, cache: 'no-store', signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new SyncProblem('offline');
  }
  if (response.status === 403) throw new SyncProblem('unknown-user');
  if (response.status >= 502) throw new SyncProblem('offline');
  if (!response.ok && response.status !== 409) throw new SyncProblem('failed');
  const body = await response.json().catch(() => null);
  if (typeof body?.user !== 'string') throw new SyncProblem('failed');
  return { status: response.status, body };
};

const savedFor = (key: string, user: string) => `${key}@${user}`;

/** Someone else is signed in to Tailscale now. Their log is not mixed with the one that was here. */
const changeUser = (from: string, to: string) => {
  for (const key of [STORAGE_KEY, BASE_KEY]) {
    const current = localStorage.getItem(key);
    if (current !== null) localStorage.setItem(savedFor(key, from), current);
  }
  for (const key of [BASE_KEY, STORAGE_KEY]) {
    const theirs = localStorage.getItem(savedFor(key, to));
    if (theirs === null) localStorage.removeItem(key);
    else localStorage.setItem(key, theirs);
    localStorage.removeItem(savedFor(key, to));
  }
  if (localStorage.getItem(STORAGE_KEY) === null) saveStorageData(emptyLog());
  if (!readBase()) writeBase({ user: to, rev: null, log: null });
  changed();
};

const run = async () => {
  // A change is sent at once. Otherwise the server is asked what it has.
  let asked = false;
  for (let i = 0; i < TRIES; i++) {
    const local = getStorageData(); // before the base, which is dropped if the log was lost
    let base = readBase();
    if (!base) saveStorageData(local); // a first visit has no log yet, and that must not look like a lost one
    const send = base && (asked || !same(local, base.log));
    asked = true;
    const { status, body } = send
      ? await ask('/api/log', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user: base!.user, base: base!.rev, log: local }),
        })
      : await ask(`/api/log?base=${encodeURIComponent(base?.rev ?? '')}`);

    // From here to the next question nothing waits, so the log can't change in between
    if (base && body.user !== base.user) {
      changeUser(base.user, body.user);
      asked = false;
      continue;
    }
    if (send && status === 200) base = { user: body.user, rev: body.rev, log: local };
    else {
      const remote = body.log === undefined ? base!.log : body.log;
      const mine = getStorageData();
      const start = body.known && readBase() ? base!.log : null;
      const merged = remote ? mergeLogs(start, mine, remote) : mine;
      if (!same(merged, mine)) {
        saveStorageData(merged);
        changed();
      }
      base = { user: body.user, rev: body.rev, log: remote };
    }
    writeBase(base);
    if (same(getStorageData(), base.log) && readBase()) {
      const at = new Date().toISOString();
      localStorage.setItem(AT_KEY, at);
      return report({ user: body.user, at });
    }
  }
  throw new SyncProblem('failed');
};

let running: Promise<void> | undefined;
let again = false;

/** Never throws. Only one runs at a time, also with the app open in several tabs. */
export const sync = (): Promise<void> => {
  if (running) {
    again = true;
    return running;
  }
  const attempt = async () => {
    do {
      again = false;
      try {
        await (navigator.locks ? navigator.locks.request('wake-well-sync', run) : run());
      } catch (e) {
        if (!(e instanceof SyncProblem)) console.error(e);
        report({ ...getState(), problem: e instanceof SyncProblem ? e.problem : 'failed' });
        return;
      }
    } while (again);
  };
  running = attempt().finally(() => { running = undefined; });
  return running;
};

export const startSync = () => {
  const ifVisible = () => { if (document.visibilityState === 'visible') void sync(); };
  onLog(() => void sync());
  window.addEventListener('online', ifVisible);
  document.addEventListener('visibilitychange', ifVisible);
  setInterval(ifVisible, EVERY);
  void sync();
};
