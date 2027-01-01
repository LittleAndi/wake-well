import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { LogFile } from '@/components/LogFile';
import { Toast } from '@/components/Toast';
import { exportToJSON } from '@/lib/export';
import { importEntries, parseExport } from '@/lib/import';
import { getAllEntries, getStorageData, saveStorageData } from '@/lib/storage';
import { DayEntry, Trial } from '@/types/sleep';

const day = (date: string, updatedAt = `${date}T20:00:00.000Z`, more: Partial<DayEntry> = {}): DayEntry => ({
  id: `day-${date}`,
  date,
  sleepEpisodes: [],
  wakeBlocks: [],
  createdAt: `${date}T06:00:00.000Z`,
  updatedAt,
  ...more,
});

const fullDay = day('2026-01-20', undefined, {
  overallDayQuality: 7,
  energyProfile: 'spiky',
  peak: { startAt: '2026-01-20T08:45:00.000Z', endAt: '2026-01-20T10:30:00.000Z', note: 'Flow' },
  dip: { startAt: '2026-01-20T12:00:00.000Z', endAt: '2026-01-20T13:30:00.000Z' },
  freeComment: 'Å, ä och ö',
  sleepEpisodes: [
    { id: 's1', dayEntryId: 'day-2026-01-20', type: 'night', startAt: '2026-01-19T23:45:00+01:00', endAt: '2026-01-20T06:45:00+01:00', estimatedSleepMinutes: 390, awakeningsCount: 2, notes: 'Woke at 04:50' },
    { id: 's2', dayEntryId: 'day-2026-01-20', type: 'nap', startAt: '2026-01-20T14:00:00+01:00', endAt: '2026-01-20T14:30:00+01:00' },
  ],
  checkIns: [
    { id: 'c1', dayEntryId: 'day-2026-01-20', at: '2026-01-20T12:00:30.000Z', alertness: 7, mentalClarity: 6, activityCategory: 'rest', notes: 'Lunch' },
    { id: 'c2', dayEntryId: 'day-2026-01-20', at: '2026-01-20T15:00:00.000Z', alertness: 4 },
  ],
  wakeBlocks: [
    { id: 'w1', dayEntryId: 'day-2026-01-20', startAt: '2026-01-20T06:45:00+01:00', endAt: '2026-01-20T09:30:00+01:00', activityCategory: 'admin', activityLabel: 'Email', alertness: 6, mentalClarity: 5, notes: 'Slow' },
  ],
});

/** Imports into the saved log, and gives back what was counted. */
const load = (read: DayEntry[] | ReturnType<typeof parseExport>) => {
  const { log, ...count } = importEntries(getStorageData(), Array.isArray(read) ? { days: read, trials: [] } : read);
  saveStorageData(log);
  return count;
};
const save = (entries: DayEntry[]) => saveStorageData({ entries, preferences: { timezone: 'Europe/Stockholm' } });

beforeEach(() => localStorage.clear());

describe('import', () => {
  it('gives the same log back in an empty browser', () => {
    save([day('2025-06-01'), fullDay]);
    const before = getAllEntries();
    const file = exportToJSON(before);
    localStorage.clear();

    expect(load(parseExport(file))).toEqual({ added: 2, updated: 0, unchanged: 0 });
    expect(getAllEntries()).toEqual(before);
    expect(load(parseExport(file))).toEqual({ added: 0, updated: 0, unchanged: 2 });
    expect(getAllEntries()).toEqual(before);
  });

  it('keeps the version of a day that was changed last', () => {
    const older = day('2026-01-21', '2026-01-21T10:00:00.000Z', { freeComment: 'older' });
    const newer = day('2026-01-21', '2026-01-21T11:00:00.000Z', { freeComment: 'newer' });
    const other = day('2026-01-22');

    save([older, other]);
    expect(load([newer, fullDay])).toEqual({ added: 1, updated: 1, unchanged: 0 });
    expect(getAllEntries()).toEqual([fullDay, newer, other]);

    expect(load([older])).toEqual({ added: 0, updated: 0, unchanged: 1 });
    expect(getAllEntries()).toEqual([fullDay, newer, other]);
    expect(getStorageData().preferences.timezone).toBe('Europe/Stockholm');
  });

  it('brings trials along, and keeps the end of one that has ended', () => {
    const running: Trial = { id: 't1', kind: 'bedtime', time: '23:00', startsOn: '2026-01-20' };
    const ended: Trial = { ...running, ended: { on: '2026-01-27', kept: true } };
    load(parseExport(exportToJSON([fullDay], [ended])));
    expect(getStorageData().trials).toEqual([ended]);
    load(parseExport(exportToJSON([fullDay], [running])));
    expect(getStorageData().trials).toEqual([ended]);
  });

  it('still reads version 1.0, which has no check-ins', () => {
    const { checkIns: _, ...old } = fullDay;
    load(parseExport(JSON.stringify({ version: '1.0', days: [old] })));
    expect(getAllEntries()).toEqual([old]);
  });

  it('accepts an optional number that was exported as null', () => {
    const file = exportToJSON([{ ...fullDay, sleepEpisodes: [{ ...fullDay.sleepEpisodes[0], awakeningsCount: NaN }] }]);
    expect(parseExport(file).days).toHaveLength(1);
  });

  it.each([
    ['not JSON', '{', 'not a JSON file'],
    ['another JSON file', '{"days": []}', 'not a JSON export from this app'],
    ['an unknown version', '{"version": "2.0", "days": []}', 'not a JSON export from this app'],
    ['a broken day', exportToJSON([fullDay, { ...fullDay, date: '20 January' }]), 'Day 2'],
    ['a broken time', exportToJSON([{ ...fullDay, updatedAt: 'soon' }]), 'updatedAt'],
  ])('refuses %s', (_, text, message) => {
    expect(() => parseExport(text)).toThrow(message);
  });
});

describe('the import in Days', () => {
  const choose = (text: string) => {
    const file = new File([text], 'log.json', { type: 'application/json' });
    file.text = async () => text; // missing in jsdom
    fireEvent.change(screen.getByLabelText('JSON file to import'), { target: { files: [file] } });
  };

  it('shows what happened, and changes nothing for a broken file', async () => {
    save([day('2026-01-22')]);
    render(<><LogFile /><Toast /></>);

    choose(exportToJSON([fullDay, { ...day('2026-01-23'), wakeBlocks: undefined }]));
    expect(await screen.findByRole('alert')).toHaveTextContent('Day 2');
    expect(getAllEntries()).toEqual([day('2026-01-22')]);

    choose(exportToJSON([fullDay, day('2026-01-22')]));
    expect(await screen.findByRole('status')).toHaveTextContent('1 day added, 0 days updated, 1 day unchanged');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(getAllEntries()).toEqual([fullDay, day('2026-01-22')]);
  });
});
