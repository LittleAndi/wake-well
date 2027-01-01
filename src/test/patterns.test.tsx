import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Shell } from '@/App';
import { byHoursAwake, endTrial, nightPatterns, startTrial, suggestedTime, trialResult } from '@/lib/patterns';
import { getStorageData, saveStorageData } from '@/lib/storage';
import { say } from '@/lib/store';
import { addDays } from '@/lib/time';
import { block, checkIn, day, log, night } from './helpers';

/** A day after a night, with check-ins given as [clock time, alertness] */
const nd = (date: string, asleep: string, woke: string, ...ratings: [string, number][]) =>
  day(date, {
    sleepEpisodes: [night(`${asleep > '12:00' ? addDays(date, -1) : date}T${asleep}`, `${date}T${woke}`)],
    checkIns: ratings.map(([time, value]) => checkIn(`${date}T${time}`, value)),
  });
const dates = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));
const week = dates('2026-01-05', 6).map((d) => nd(d, '23:00', '07:00', ['07:30', 4], ['10:00', 8], ['14:30', 5]));

describe('alertness by hours since waking', () => {
  it('finds the best hours', () => {
    const { best, intervals, days, ratings } = byHoursAwake(log(...week));
    expect(intervals.map((i) => [i.from, i.alertness, i.ratings])).toEqual([[0, 4, 6], [2, 8, 6], [6, 5, 6]]);
    expect(best).toMatchObject({ from: 2, to: 4 });
    expect([days, ratings]).toEqual([6, 18]);
  });
  it('joins neighbours that are as good', () => {
    const even = dates('2026-01-05', 6).map((d) => nd(d, '23:00', '07:00', ['07:30', 4], ['10:00', 8], ['12:00', 7.8], ['14:30', 5]));
    expect(byHoursAwake(log(...even)).best).toEqual({ from: 2, to: 6 });
  });
  it('says nothing from too few days', () => {
    expect(byHoursAwake(log(...week.slice(0, 4))).best).toBeUndefined();
    expect(byHoursAwake(log(...week.slice(0, 2))).intervals).toEqual([]);
  });
  it('counts from the night and not from a nap, and by real hours when the clock changes', () => {
    const nap = week.map((d) => ({ ...d, sleepEpisodes: [...d.sleepEpisodes, night(`${d.date}T13:00`, `${d.date}T13:20`, { type: 'nap' })] }));
    expect(byHoursAwake(log(...nap))).toEqual(byHoursAwake(log(...week)));
    // Awake from 01:00, before summer time starts at 02:00. At 05:30, 3.5 hours have passed.
    const spring = nd('2026-03-29', '20:00', '01:00', ['05:30', 9], ['05:31', 9], ['05:32', 9]);
    expect(byHoursAwake(log(spring)).intervals).toMatchObject([{ from: 2 }]);
  });
  it('counts a wake block in the hours it covers', () => {
    const blocks = dates('2026-01-05', 3).map((d) => ({ ...nd(d, '23:00', '07:00'), wakeBlocks: [block(`${d}T08:00`, `${d}T11:15`)] }));
    expect(byHoursAwake(log(...blocks)).intervals.map((i) => i.from)).toEqual([0, 2]);
  });
  it('leaves out ratings without a night before them', () => {
    expect(byHoursAwake(log(day('2026-01-05', { checkIns: [checkIn('2026-01-05T10:00', 5)] }))).ratings).toBe(0);
  });
});

describe('nights and the day after', () => {
  const long = dates('2026-01-05', 5).map((d) => nd(d, '22:30', '07:00', ['10:00', 8]));
  const short = dates('2026-01-10', 5).map((d) => nd(d, '00:30', '07:00', ['10:00', 5]));
  it('compares long with short, and early with late across midnight', () => {
    const { length, bedtime } = nightPatterns(log(...long, ...short));
    expect(length).toMatchObject({ above: { alertness: 8, days: 5 }, below: { alertness: 5, days: 5 } });
    expect(bedtime).toMatchObject({ above: { alertness: 5, days: 5 }, below: { alertness: 8, days: 5 } });
  });
  it('compares bedtimes near the usual one with those far from it', () => {
    const usual = dates('2026-01-05', 6).map((d) => nd(d, '23:00', '07:00', ['10:00', 8]));
    const off = dates('2026-01-11', 5).map((d, i) => nd(d, i % 2 ? '21:30' : '00:30', '07:00', ['10:00', 5]));
    expect(nightPatterns(log(...usual, ...off)).evenness).toEqual({ split: 90, above: { alertness: 5, days: 5 }, below: { alertness: 8, days: 6 } });
    expect(nightPatterns(log(...usual)).evenness).toBeUndefined();
  });
  it('needs five days on each side', () => {
    expect(nightPatterns(log(...long, ...short.slice(1)))).toMatchObject({ length: undefined, bedtime: undefined, days: 9 });
    expect(nightPatterns(log())).toMatchObject({ length: undefined, rhythm: undefined, days: 0 });
  });
});

describe('a trial', () => {
  const before = dates('2026-01-05', 7).map((d) => nd(d, '23:40', '07:00', ['10:00', 5]));
  const evening = new Date('2026-01-11T20:00:00');
  const started = startTrial(log(...before), 'bedtime', '23:00', evening);

  it('starts from what is usual', () => {
    expect(suggestedTime(log(...before), 'bedtime')).toBe('23:15');
    expect(suggestedTime(log(...before), 'wake')).toBe('07:00');
    expect(started.trials).toMatchObject([{ startsOn: '2026-01-12', time: '23:00' }]);
  });
  it('counts kept, missed and unlogged nights, and does not start over', () => {
    const entries = [...started.entries, nd('2026-01-12', '22:50', '07:00', ['10:00', 7]), nd('2026-01-13', '00:10', '07:00', ['10:00', 7]), nd('2026-01-15', '23:00', '07:00', ['10:00', 7])];
    const result = trialResult({ ...started, entries }, started.trials![0], new Date('2026-01-15T12:00:00'));
    expect(result.nights.map((n) => n.result)).toEqual(['kept', 'missed', 'not logged', 'kept', 'to come', 'to come', 'to come']);
    expect(result).toMatchObject({ kept: 2, over: false, settled: false, during: { alertness: 7, days: 3 }, before: { alertness: 5, days: 7 } });
  });
  it('is settled after seven nights with enough days', () => {
    const entries = [...started.entries, ...dates('2026-01-12', 7).map((d) => nd(d, '22:50', '07:00', ['10:00', 7]))];
    const data = { ...started, entries };
    expect(trialResult(data, data.trials![0], new Date('2026-01-18T20:00:00')).over).toBe(false);
    expect(trialResult(data, data.trials![0], new Date('2026-01-19T08:00:00'))).toMatchObject({ kept: 7, over: true, settled: true });
  });
  it('leaves no trace when stopped the same evening', () => {
    expect(endTrial(started, false, evening).trials).toEqual([]);
    expect(endTrial(started, false, new Date('2026-01-14T12:00:00')).trials).toMatchObject([{ ended: { on: '2026-01-14', kept: false } }]);
  });
});

describe('the page', () => {
  afterEach(() => { act(() => say(null)); vi.useRealTimers(); localStorage.clear(); });
  const open = (path: string) => render(<MemoryRouter initialEntries={[path]}><Shell /></MemoryRouter>);

  it('tells what is missing when the log is empty', () => {
    open('/patterns');
    expect(screen.getByText(/None so far/)).toBeInTheDocument();
  });
  it('shows the finding, and starts a trial that Now shows', () => {
    vi.useFakeTimers({ now: new Date('2026-01-10T20:00:00') });
    saveStorageData(log(...week));
    open('/patterns');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('You are most alert 2 to 4 hours after waking');
    fireEvent.click(screen.getByRole('button', { name: 'Go to sleep earlier' }));
    expect(screen.getByLabelText('Asleep by')).toHaveValue('22:30');
    fireEvent.click(screen.getByRole('button', { name: 'Start tonight' }));
    expect(getStorageData().trials).toMatchObject([{ kind: 'bedtime', time: '22:30', startsOn: '2026-01-11' }]);
    fireEvent.click(screen.getByRole('link', { name: 'Now' }));
    expect(screen.getByText('Asleep by 22:30')).toBeInTheDocument();
    expect(screen.getByText(/Night 1 of 7/)).toBeInTheDocument();
  });
});
