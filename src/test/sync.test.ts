import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApi } from '../../server/server';
import { checkInNow, findDay, removeEntry, startSleep, wakeUp } from '@/lib/log';
import { BASE_KEY, getStorageData, saveStorageData, StorageData, STORAGE_KEY } from '@/lib/storage';
import { change, say } from '@/lib/store';
import { sync } from '@/lib/sync';
import { checkIn, day, log, night } from './helpers';

// The app's own sync against the real server, with two browsers that take turns.

let folder: string;
let server: Server;
let origin: string;
let user: string | undefined;
let online: boolean;
/** Runs once, just before the next save reaches the server */
let beforeSave: (() => Promise<void>) | undefined;
const realFetch = globalThis.fetch;

type Browser = Record<string, string>;
let phone: Browser, computer: Browser, current: Browser;

const pickUp = (browser: Browser) => {
  Object.assign(current, { ...localStorage });
  for (const key of Object.keys(current)) if (localStorage.getItem(key) === null) delete current[key];
  localStorage.clear();
  for (const [key, value] of Object.entries(browser)) localStorage.setItem(key, value);
  current = browser;
};
const on = async (browser: Browser, edit?: (log: StorageData) => StorageData) => {
  pickUp(browser);
  if (edit) change(edit);
  await sync();
  return getStorageData();
};
const call = (method: string, body?: unknown, headers: Record<string, string> = {}) =>
  realFetch(`${origin}/api/log`, { method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
const ratings = (data: StorageData, date = '2026-07-10') => (findDay(data, date)?.checkIns ?? []).map((c) => c.alertness).sort();
const add = (at: string, alertness: number) => (data: StorageData) => checkInNow(data, alertness, new Date(at));

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'wake-well-'));
  server = createApi(folder);
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  [user, online, beforeSave] = ['lasse@example.com', true, undefined];
  localStorage.clear();
  phone = {};
  computer = {};
  current = phone;
  vi.stubGlobal('fetch', async (path: string, { signal: _, ...init }: RequestInit = {}) => {
    if (!online) throw new TypeError('offline');
    if (init.method === 'PUT' && beforeSave) {
      const first = beforeSave;
      beforeSave = undefined;
      await first();
    }
    return realFetch(origin + path, { ...init, headers: { ...init.headers, ...(user ? { 'Tailscale-User-Login': user } : {}) } });
  });
});
afterEach(async () => {
  say(null);
  vi.unstubAllGlobals();
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
  await rm(folder, { recursive: true });
});

describe('sync', () => {
  it('brings a log that was only in the browser to the server, and on to another browser', async () => {
    const old = log(day('2026-07-09', { sleepEpisodes: [night('2026-07-08T23:00', '2026-07-09T07:00')], checkIns: undefined }));
    pickUp(phone);
    saveStorageData(old);
    expect(await on(phone)).toEqual(old);
    expect(await on(computer)).toEqual(old);
  });

  it('keeps what two browsers logged on the same day without a connection', async () => {
    pickUp(phone);
    online = false;
    await on(phone, add('2026-07-10T08:00', 4));
    await on(computer, add('2026-07-10T12:00', 8));
    online = true;
    await on(phone);
    await on(computer);
    const both = await on(phone);
    expect(ratings(both)).toEqual([4, 8]);
    expect(both.entries).toHaveLength(1);
    expect(await on(computer)).toEqual(both);
  });

  it('agrees with the server about an empty log', async () => {
    expect((await on(phone)).entries).toEqual([]);
    expect(localStorage.getItem('wake-well-synced-at')).not.toBeNull();
    expect((await on(computer)).entries).toEqual([]);
  });

  it('carries over a deletion and an undo', async () => {
    await on(phone, add('2026-07-10T08:00', 4));
    await on(phone, add('2026-07-10T12:00', 8));
    await on(computer);
    await on(computer, (data) => removeEntry(data, 'checkIn', findDay(data, '2026-07-10')!.checkIns![0].id));
    expect(ratings(await on(phone))).toEqual([8]);

    const before = localStorage.getItem(STORAGE_KEY)!;
    await on(phone, add('2026-07-10T15:00', 2));
    expect(ratings(await on(computer))).toEqual([2, 8]);
    pickUp(phone);
    localStorage.setItem(STORAGE_KEY, before); // what Undo does
    await on(phone);
    expect(ratings(await on(computer))).toEqual([8]);
  });

  it('keeps an entry that was changed in one place and deleted in another', async () => {
    await on(phone, () => log(day('2026-07-10', { checkIns: [checkIn('2026-07-10T08:00', 4)] })));
    await on(computer);
    online = false;
    await on(computer, (data) => removeEntry(data, 'checkIn', 'c-2026-07-10T08:00'));
    online = true;
    await on(phone, (data) => log({ ...data.entries[0], checkIns: [{ ...data.entries[0].checkIns![0], notes: 'Coffee' }] }));
    expect((await on(computer)).entries[0].checkIns).toMatchObject([{ notes: 'Coffee' }]);
  });

  it('records one night when it is ended in two places', async () => {
    await on(phone, (data) => startSleep(data, new Date('2026-07-09T23:00')));
    expect((await on(computer)).activeSleep).toBeDefined();
    online = false;
    await on(computer, (data) => wakeUp(data, new Date('2026-07-10T07:05')));
    online = true;
    await on(phone, (data) => wakeUp(data, new Date('2026-07-10T07:00')));
    const after = await on(computer);
    expect(after.activeSleep).toBeUndefined();
    expect(after.entries.flatMap((e) => e.sleepEpisodes)).toHaveLength(1);
  });

  it('merges when someone else saves at the same moment, and keeps a tap made meanwhile', async () => {
    await on(phone, add('2026-07-10T08:00', 4));
    beforeSave = async () => {
      const { rev, log: now } = await (await call('GET', undefined, { 'Tailscale-User-Login': user! })).json();
      const other = add('2026-07-10T10:00', 6)(now);
      expect((await call('PUT', { user, base: rev, log: other }, { 'Tailscale-User-Login': user! })).status).toBe(200);
      change(add('2026-07-10T14:00', 9));
    };
    expect(ratings(await on(phone, add('2026-07-10T12:00', 8)))).toEqual([4, 6, 8, 9]);
    expect(ratings(await on(computer))).toEqual([4, 6, 8, 9]);
  });

  it.each([['gone', null], ['damaged', '{broken']])('gets the log back when the one in the browser is %s', async (_, left) => {
    const before = await on(phone, add('2026-07-10T08:00', 4));
    if (left === null) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, left);
    expect(localStorage.getItem(BASE_KEY)).not.toBeNull();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await on(phone)).entries).toEqual(before.entries);
    expect((await on(computer)).entries).toEqual(before.entries);
  });

  it.each(['lost', 'an older backup'])('deletes nothing in the browser when the server’s file is %s', async (what) => {
    await on(phone, add('2026-07-10T08:00', 4));
    const file = join(folder, (await readdir(folder))[0]);
    const backup = await readFile(file, 'utf8');
    await on(phone, add('2026-07-10T12:00', 8));
    if (what === 'lost') await rm(file);
    else await writeFile(file, backup);
    await on(computer, add('2026-07-10T15:00', 6));
    expect(ratings(await on(phone))).toEqual([4, 6, 8]);
    expect(ratings(await on(computer))).toEqual([4, 6, 8]);
  });
});

describe('several people', () => {
  it('each have their own log, also in the same browser', async () => {
    await on(phone, add('2026-07-10T08:00', 4));
    user = 'kim@example.com';
    expect((await on(computer)).entries).toEqual([]);
    expect((await on(phone)).entries).toEqual([]);
    expect(ratings(await on(phone, add('2026-07-10T09:00', 7)))).toEqual([7]);
    online = false;
    await on(phone, add('2026-07-10T12:00', 1));
    online = true;
    user = 'lasse@example.com';
    expect(ratings(await on(phone))).toEqual([4]);
    user = 'kim@example.com';
    expect(ratings(await on(phone))).toEqual([1, 7]);
    expect(ratings(await on(computer))).toEqual([1, 7]);
    expect(await readdir(folder)).toHaveLength(2);
  });

  it('does not send a change to the wrong person', async () => {
    await on(phone);
    user = 'kim@example.com';
    expect((await on(phone, add('2026-07-10T08:00', 4))).entries).toEqual([]);
    user = 'lasse@example.com';
    expect(ratings(await on(phone))).toEqual([4]);
  });
});

describe('the server', () => {
  const lasse = { 'Tailscale-User-Login': 'lasse@example.com' };

  it('refuses a request without a name, and what is not a log', async () => {
    expect((await call('GET')).status).toBe(403);
    expect((await call('PUT', '{broken', lasse)).status).toBe(400);
    expect((await call('PUT', { user: 'lasse@example.com', base: null, log: { entries: [{}] } }, lasse)).status).toBe(400);
    expect((await call('DELETE', undefined, lasse)).status).toBe(405);
    expect(await readdir(folder)).toEqual([]);
  });

  it('keeps a name from pointing outside the folder', async () => {
    const name = '../../etc/x';
    expect((await call('PUT', { user: name, base: null, log: log() }, { 'Tailscale-User-Login': name })).status).toBe(200);
    expect(await readdir(folder)).toEqual(['..%2F..%2Fetc%2Fx.json']);
  });

  it('never replaces a file that it can not read', async () => {
    const file = join(folder, 'lasse%40example.com.json');
    await writeFile(file, '{broken');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await call('PUT', { user: 'lasse@example.com', base: null, log: log() }, lasse)).status).toBe(500);
    expect(await readFile(file, 'utf8')).toBe('{broken');
  });
});
