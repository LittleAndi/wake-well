import { afterEach, describe, expect, it, vi } from 'vitest';
import { allCheckIns, allSleeps, cancelSleep, checkInNow, dayOf, findDay, guessType, momentOn, removeEntry, saveEntry, startSleep, wakeUp } from '@/lib/log';
import { getToday, parseStorageData } from '@/lib/storage';
import { addDays, mondayOf, spanEndingOn } from '@/lib/time';
import { block, checkIn, day, iso, log, night } from './helpers';

const at = (local: string) => new Date(local);
afterEach(() => vi.useRealTimers());

describe('dates', () => {
  it('follow local time just after midnight', () => {
    vi.useFakeTimers({ now: at('2026-07-07T00:30:00') });
    expect(getToday()).toBe('2026-07-07');
  });
  it('can be stepped across clock changes and years', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(mondayOf('2027-01-03')).toBe('2026-12-28');
  });
  it('put the evening on the day before the night ends', () => {
    expect(spanEndingOn('2026-07-10', '23:00', '06:45')).toEqual({ startAt: '2026-07-09T21:00:00.000Z', endAt: '2026-07-10T04:45:00.000Z' });
    expect(spanEndingOn('2026-07-10', '00:30', '07:00').startAt).toBe(iso('2026-07-10T00:30'));
  });
});

describe('the day a moment belongs to', () => {
  const slept = log(day('2026-01-20', { sleepEpisodes: [night('2026-01-19T23:00', '2026-01-20T02:00')] }));
  it('is the evening before until someone has slept', () => {
    expect(dayOf(log(), at('2026-01-20T00:30'))).toBe('2026-01-19');
    expect(dayOf(slept, at('2026-01-20T02:30'))).toBe('2026-01-20');
    expect(dayOf(log(), at('2026-01-20T04:00'))).toBe('2026-01-20');
  });
  it('is found again from a clock time', () => {
    expect(momentOn(log(), '2026-01-19', '00:30')).toEqual(at('2026-01-20T00:30'));
    expect(momentOn(slept, '2026-01-20', '02:30')).toEqual(at('2026-01-20T02:30'));
    expect(momentOn(log(), '2026-01-19', '14:00')).toEqual(at('2026-01-19T14:00'));
  });
});

describe('check-ins', () => {
  it('are saved at the current time', () => {
    const after = checkInNow(log(), 7, at('2026-01-20T10:00'));
    expect(findDay(after, '2026-01-20')?.checkIns).toMatchObject([{ at: iso('2026-01-20T10:00'), alertness: 7 }]);
  });
  it('are corrected by a second tap soon after, and keep what was added', () => {
    let data = log(day('2026-01-20', { checkIns: [checkIn('2026-01-20T10:00', 7, { activityCategory: 'admin' })] }));
    data = checkInNow(data, 4, at('2026-01-20T10:03'));
    expect(allCheckIns(data)).toMatchObject([{ at: iso('2026-01-20T10:00'), alertness: 4, activityCategory: 'admin' }]);
    data = checkInNow(data, 5, at('2026-01-20T10:30'));
    expect(allCheckIns(data)).toHaveLength(2);
  });
  it('do not correct one from before a nap', () => {
    const data = log(day('2026-01-20', {
      checkIns: [checkIn('2026-01-20T13:00', 2)], sleepEpisodes: [night('2026-01-20T13:01', '2026-01-20T13:03', { type: 'nap' })],
    }));
    expect(allCheckIns(checkInNow(data, 6, at('2026-01-20T13:04')))).toHaveLength(2);
  });
});

describe('sleep', () => {
  it('belongs to the day of waking', () => {
    const asleep = startSleep(log(day('2026-01-19')), at('2026-01-19T23:10:20'));
    expect(asleep.activeSleep).toEqual({ startedAt: iso('2026-01-19T23:10:20') });
    const awake = wakeUp(asleep, at('2026-01-20T06:40:50'));
    expect(awake.activeSleep).toBeUndefined();
    expect(findDay(awake, '2026-01-20')?.sleepEpisodes).toMatchObject([
      { type: 'night', startAt: iso('2026-01-19T23:10:20'), endAt: iso('2026-01-20T06:40:50'), timeInBedMinutes: 451 },
    ]);
  });
  it('can be called off', () => {
    const before = log(day('2026-01-19'));
    expect(cancelSleep(startSleep(before))).toEqual(before);
  });
  it('is a nap when short and in the daytime', () => {
    expect(guessType(iso('2026-01-20T13:00'), iso('2026-01-20T13:30'))).toBe('nap');
    expect(guessType(iso('2026-01-20T22:00'), iso('2026-01-20T23:30'))).toBe('night');
    expect(guessType(iso('2026-01-20T10:00'), iso('2026-01-20T17:00'))).toBe('night');
  });
});

describe('saving an entry', () => {
  const now = at('2026-01-20T20:00');
  const data = log(day('2026-01-20', {
    sleepEpisodes: [night('2026-01-19T23:00', '2026-01-20T07:00')],
    wakeBlocks: [block('2026-01-20T09:00', '2026-01-20T12:00')],
    checkIns: [checkIn('2026-01-20T14:00:30', 6)],
  }));
  const sleep = (from: string, to: string) => () => saveEntry(data, '2026-01-20', { kind: 'sleep', item: night(from, to, { id: 'new' }) }, now);

  it('refuses times that can not be right', () => {
    expect(sleep('2026-01-20T13:30', '2026-01-20T13:00')).toThrow('The end must come after the start.');
    expect(sleep('2026-01-20T06:30', '2026-01-20T07:30')).toThrow('another sleep');
    expect(sleep('2026-01-20T11:30', '2026-01-20T12:30')).toThrow('wake block');
    expect(sleep('2026-01-20T13:30', '2026-01-20T14:30')).toThrow('check-in');
    expect(sleep('2026-01-20T19:30', '2026-01-20T20:30')).toThrow('not happened yet');
    expect(() => saveEntry(data, '2026-01-20', { kind: 'checkIn', item: checkIn('2026-01-20T03:00', 5) }, now)).toThrow('asleep');
  });
  it('allows entries that touch', () => {
    expect(allSleeps(sleep('2026-01-20T12:00', '2026-01-20T14:00')())).toHaveLength(2);
  });
  it('lets a note be changed on an old entry with odd times', () => {
    const odd = night('2026-01-20T14:00', '2026-01-20T13:00');
    const changed = saveEntry(log(day('2026-01-20', { sleepEpisodes: [odd] })), '2026-01-20', { kind: 'sleep', item: { ...odd, notes: 'x' } }, now);
    expect(allSleeps(changed)[0].notes).toBe('x');
  });
  it('leaves other days and unknown fields alone', () => {
    const other = { ...day('2026-01-19'), extra: 1 };
    const both = { ...data, entries: [other, { ...data.entries[0], extra: 2 }] };
    const after = removeEntry(both, 'checkIn', data.entries[0].checkIns![0].id);
    expect(after.entries[0]).toBe(other);
    expect(after.entries[1]).toMatchObject({ extra: 2, checkIns: [], wakeBlocks: data.entries[0].wakeBlocks });
  });
});

it('a log that can not be read is kept aside', () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect(parseStorageData('{broken').entries).toEqual([]);
  expect(localStorage.getItem('sleep-logger-data-unreadable')).toBe('{broken');
});
