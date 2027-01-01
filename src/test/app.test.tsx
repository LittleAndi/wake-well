import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Shell } from '@/App';
import { getStorageData } from '@/lib/storage';
import { say } from '@/lib/store';
import { block, checkIn, day, iso, log, night, store } from './helpers';

const open = (path = '/') => render(<MemoryRouter initialEntries={[path]}><Shell /></MemoryRouter>);
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const alertness = () => within(screen.getByRole('group', { name: /^alertness/i }));
const time = (local: string) => act(() => { vi.setSystemTime(new Date(local)); vi.advanceTimersByTime(15_000); });
const entries = () => getStorageData().entries;

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ now: new Date('2026-07-10T10:00:00') });
});
afterEach(() => {
  act(() => say(null));
  vi.useRealTimers();
});

describe('Now', () => {
  it('saves alertness with one tap, and can undo it', () => {
    open();
    fireEvent.click(alertness().getByText('8'));
    expect(entries()[0]).toMatchObject({ date: '2026-07-10', checkIns: [{ alertness: 8, at: iso('2026-07-10T10:00') }] });
    tap('Undo');
    expect(entries()).toEqual([]);
  });

  it('never shows an empty date field, which iOS draws as an empty box', () => {
    open('/days');
    expect(screen.getByLabelText('Go to a date')).not.toHaveValue('');
  });

  it('adds activity and clarity to the check-in just made', () => {
    open();
    fireEvent.click(alertness().getByText('8'));
    tap('Admin');
    fireEvent.click(within(screen.getByRole('group', { name: /clarity/i })).getByText('6'));
    expect(entries()[0].checkIns).toMatchObject([{ alertness: 8, activityCategory: 'admin', mentalClarity: 6 }]);
  });

  it('records a night, also when the app is closed in between', () => {
    store(day('2026-07-10', { sleepEpisodes: [night('2026-07-09T23:00', '2026-07-10T07:00')] }));
    vi.setSystemTime(new Date('2026-07-10T22:50:00'));
    open();
    tap('Going to sleep');
    expect(screen.getByText('Sleeping since 22:50')).toBeInTheDocument();
    expect(document.documentElement).toHaveClass('night');
    time('2026-07-11T06:30:00');
    tap('I’m awake');
    expect(screen.getByText('Good morning')).toBeInTheDocument();
    tap('Fell asleep 15 min later');
    expect(entries()[1]).toMatchObject({ date: '2026-07-11', sleepEpisodes: [{ type: 'night', startAt: iso('2026-07-10T23:05') }] });
  });

  it('asks for a night that is missing', () => {
    store(day('2026-07-09', { sleepEpisodes: [night('2026-07-08T22:30', '2026-07-09T06:30')] }));
    open();
    expect(screen.getByText('Last night is not logged')).toBeInTheDocument();
    tap('Add last night');
    expect(screen.getByLabelText('Fell asleep')).toHaveValue('22:30');
    tap('Add');
    expect(entries()[1]).toMatchObject({ date: '2026-07-10', sleepEpisodes: [{ startAt: iso('2026-07-09T22:30'), endAt: iso('2026-07-10T06:30') }] });
    expect(screen.getByText('Awake 3 h 30 min')).toBeInTheDocument();
  });

  it('moves on to the next day while open', () => {
    store(day('2026-07-10', { checkIns: [checkIn('2026-07-10T09:00', 6)] }));
    open();
    expect(screen.getByText('Average 6.0 from 1 check-in')).toBeInTheDocument();
    time('2026-07-11T08:00:00');
    expect(screen.getByText('No check-ins yet')).toBeInTheDocument();
  });
});

describe('Days', () => {
  const full = day('2026-07-09', {
    overallDayQuality: 7, energyProfile: 'spiky', freeComment: 'Hot day',
    peak: { startAt: iso('2026-07-09T09:00'), endAt: iso('2026-07-09T11:00'), note: 'Flow' },
    sleepEpisodes: [night('2026-07-08T23:00:20', '2026-07-09T06:45:40', { estimatedSleepMinutes: 390, awakeningsCount: 2, notes: 'Warm', timeInBedMinutes: 465 })],
    wakeBlocks: [block('2026-07-09T08:00', '2026-07-09T10:00', { activityLabel: 'Email', physicalEnergy: 4, notes: 'Slow' })],
    checkIns: [checkIn('2026-07-09T12:00:30', 7, { mentalClarity: 5 }), checkIn('2026-07-10T00:30:10', 3)],
  });
  const openDay = () => {
    store(full);
    open('/days');
    fireEvent.click(screen.getByRole('button', { name: /^Thursday,? 9 July/ }));
  };

  it('shows every saved field', () => {
    openDay();
    for (const text of ['about 6 h 30 min asleep', 'awake 2 times', 'Warm', 'Email', 'clarity 6', 'physical energy 4', 'Slow', 'Day quality 7 of 10', 'Uneven energy', 'Peak 09:00 to 11:00 (Flow)'])
      expect(screen.getByText(new RegExp(text.replace(/[()]/g, '\\$&')))).toBeInTheDocument();
    expect(screen.getByLabelText('Note for the day')).toHaveValue('Hot day');
  });

  it.each([['sleep', 0], ['block', 1], ['check-in', 2], ['check-in after midnight', 3]])('leaves a %s identical when nothing is changed', (_, index) => {
    openDay();
    fireEvent.click(screen.getAllByRole('button', { name: /Edit$/ })[index]);
    tap('Save changes');
    const clean = (o: unknown) => JSON.parse(JSON.stringify(o, (k, v) => (k === 'dayEntryId' || k === 'updatedAt' ? undefined : v)));
    expect(clean(entries())).toEqual(clean([full]));
  });

  it('changes, deletes and brings back an entry', () => {
    openDay();
    fireEvent.click(screen.getAllByRole('button', { name: /Edit$/ })[0]);
    fireEvent.change(screen.getByLabelText('Fell asleep'), { target: { value: '00:15' } });
    tap('Save changes');
    expect(entries()[0].sleepEpisodes[0]).toMatchObject({ startAt: iso('2026-07-09T00:15'), endAt: full.sleepEpisodes[0].endAt, notes: 'Warm' });
    fireEvent.click(screen.getAllByRole('button', { name: /Edit$/ })[2]);
    tap('Delete');
    expect(entries()[0].checkIns).toHaveLength(1);
    tap('Undo');
    expect(entries()[0].checkIns).toHaveLength(2);
  });

  it('says why an entry can not be saved, and keeps what was typed', () => {
    openDay();
    fireEvent.click(screen.getAllByRole('button', { name: /Edit$/ })[2]);
    fireEvent.change(screen.getByLabelText('Time'), { target: { value: '05:00' } });
    tap('Save changes');
    expect(screen.getByRole('alert')).toHaveTextContent('You were asleep then.');
    expect(screen.getByLabelText('Time')).toHaveValue('05:00');
    expect(entries()).toEqual([full]);
  });

  it('adds a missed check-in to a day without entries', () => {
    store(full);
    open('/days');
    fireEvent.click(screen.getByRole('button', { name: /^Wednesday,? 8 July/ }));
    tap('Add check-in');
    fireEvent.change(screen.getByLabelText('Time'), { target: { value: '15:00' } });
    fireEvent.change(screen.getByLabelText('Alertness'), { target: { value: '4' } });
    tap('Add');
    expect(entries()[1]).toMatchObject({ date: '2026-07-08', checkIns: [{ at: iso('2026-07-08T15:00'), alertness: 4 }] });
  });

  it('keeps the notes of two days apart', () => {
    store(full, day('2026-07-08', { freeComment: 'Other' }));
    open('/days');
    fireEvent.click(screen.getByRole('button', { name: /^Thursday,? 9 July/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Wednesday,? 8 July/ }));
    expect(screen.getByLabelText('Note for the day')).toHaveValue('Other');
    tap('Save note');
    expect(entries().map((e) => e.freeComment)).toEqual(['Hot day', 'Other']);
  });
});
