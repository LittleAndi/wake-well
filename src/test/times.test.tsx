import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { SleepForm } from '@/components/SleepForm';
import { WakeBlockForm } from '@/components/WakeBlockForm';
import { DaySummary } from '@/components/DaySummary';
import Today from '@/pages/Today';
import { getDayEntry, getToday, saveStorageData } from '@/lib/storage';
import { DayEntry, SleepEpisode, WakeBlock } from '@/types/sleep';

const save = (name: RegExp = /^save/i) => fireEvent.click(screen.getByRole('button', { name }));
const day = (date: string, rest: Partial<DayEntry> = {}): DayEntry => ({
  id: date, date, sleepEpisodes: [], wakeBlocks: [], createdAt: `${date}T06:00:00.000Z`, updatedAt: `${date}T06:00:00.000Z`, ...rest,
});
const block = (date: string): WakeBlock => ({
  id: `b-${date}`, dayEntryId: date, startAt: `${date}T08:00:00.000Z`, endAt: `${date}T09:00:00.000Z`,
  activityCategory: 'admin', alertness: 5, mentalClarity: 5,
});

beforeEach(() => localStorage.clear());
afterEach(() => vi.useRealTimers());

describe('saving an entry without changes leaves it identical', () => {
  it.each([
    ['winter night', '2026-01-27', '2026-01-26T22:00:00.000Z', '2026-01-27T05:45:00.000Z', '23:00', '06:45'],
    ['summer night', '2026-07-10', '2026-07-09T21:00:00.000Z', '2026-07-10T04:45:00.000Z', '23:00', '06:45'],
    ['night when summer time starts', '2026-03-29', '2026-03-28T22:00:00.000Z', '2026-03-29T05:00:00.000Z', '23:00', '07:00'],
    ['night after midnight', '2026-07-10', '2026-07-09T22:30:00.000Z', '2026-07-10T05:00:00.000Z', '00:30', '07:00'],
  ])('%s', (_, date, startAt, endAt, bedtime, wake) => {
    const episode: SleepEpisode = {
      id: 's', dayEntryId: date, type: 'night', startAt, endAt, estimatedSleepMinutes: 390,
      timeInBedMinutes: (Date.parse(endAt) - Date.parse(startAt)) / 60000,
    };
    const onSave = vi.fn();
    render(<SleepForm dayEntryId={date} date={date} initialData={episode} onSave={onSave} onCancel={() => {}} />);
    expect(screen.getByLabelText('Bedtime')).toHaveValue(bedtime);
    expect(screen.getByLabelText('Wake Time')).toHaveValue(wake);
    save();
    expect(onSave.mock.calls[0][0]).toEqual({ ...episode, awakeningsCount: undefined, notes: undefined });
  });

  it('wake block across midnight', () => {
    const wake = { ...block('2026-07-10'), startAt: '2026-07-10T20:00:00.000Z', endAt: '2026-07-10T22:30:00.000Z' };
    const onSave = vi.fn();
    render(<WakeBlockForm dayEntryId="d" date="2026-07-10" initialData={wake} onSave={onSave} onCancel={() => {}} />);
    save();
    expect(onSave.mock.calls[0][0]).toMatchObject({ startAt: wake.startAt, endAt: wake.endAt });
  });

  it('peak and dip', () => {
    const peak = { startAt: '2026-07-10T07:00:00.000Z', endAt: '2026-07-10T09:00:00.000Z', note: undefined };
    const onSave = vi.fn();
    render(<DaySummary entry={day('2026-07-10', { peak, dip: peak })} onSave={onSave} />);
    save();
    expect(onSave.mock.calls[0][0]).toMatchObject({ peak, dip: peak });
  });
});

describe('the day shown', () => {
  const open = () => render(<MemoryRouter><Today /></MemoryRouter>);

  it('keeps the summaries of two days apart', () => {
    vi.useFakeTimers({ now: new Date('2026-01-28T12:00:00+01:00') });
    saveStorageData({
      entries: [
        day('2026-01-27', { freeComment: 'first', overallDayQuality: 2, wakeBlocks: [block('2026-01-27')] }),
        day('2026-01-28', { freeComment: 'second', overallDayQuality: 9, wakeBlocks: [block('2026-01-28')] }),
      ],
      preferences: { timezone: 'Europe/Stockholm' },
    });
    const { container } = open();
    fireEvent.click(container.querySelector('main button')!);
    expect(screen.getByDisplayValue('first')).toBeInTheDocument();
    save(/save summary/i);
    expect(getDayEntry('2026-01-27')).toMatchObject({ freeComment: 'first', overallDayQuality: 2 });
    expect(getDayEntry('2026-01-28')).toMatchObject({ freeComment: 'second', overallDayQuality: 9 });
  });

  it('is the local date just after midnight', () => {
    vi.useFakeTimers({ now: new Date('2026-07-07T00:30:00+02:00') });
    expect(getToday()).toBe('2026-07-07');
  });

  it('follows along past midnight', () => {
    vi.useFakeTimers({ now: new Date('2026-01-05T23:59:00+01:00') });
    open();
    expect(screen.getByText('Monday, January 5')).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(120_000));
    expect(screen.getByText('Tuesday, January 6')).toBeInTheDocument();
  });
});
