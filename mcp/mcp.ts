import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { dayOf } from '@/lib/log';
import { byHoursAwake, dayAlertness, fromClockMinutes, goalText, nightPatterns, trialResult, Comparison, NEEDED } from '@/lib/patterns';
import { calculateDuration, StorageData } from '@/lib/storage';
import { addDays, toLocalDate, toTimeInput } from '@/lib/time';
import { DayEntry } from '@/types/sleep';

// Lets Claude read the log. It only ever asks the server with GET, so nothing can be changed from here.
// There is no sign-in of its own: the computer's Tailscale says who is asking, as it does in the browser.

/** The address as someone would write it, with or without https:// and a path. */
export const logAddress = (address: string | undefined): URL => {
  const text = address?.trim();
  if (!text) throw new Error('WAKE_WELL_URL is not set. It is the address of Wake Well, as in the browser.');
  return new URL('/api/log', /^https?:\/\//.test(text) ? text : `https://${text}`);
};

const fetchLog = async (address: string | undefined): Promise<StorageData> => {
  const url = logAddress(address);
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  } catch (e) {
    const { cause, message } = e as Error & { cause?: { code?: string } };
    throw new Error(`Wake Well did not answer (${cause?.code ?? message}). Is Tailscale on, on this computer?`, { cause: e });
  }
  if (response.status === 403) throw new Error('Wake Well does not know who is asking. This computer must be signed in to Tailscale as a person, not with a tag.');
  const body = response.ok ? await response.json().catch(() => null) : null;
  if (!body || !('log' in body)) throw new Error(`Wake Well answered ${response.status}, but not with a log. Is the address right?`);
  const log: StorageData | null = body.log;
  if (!log) return { entries: [], preferences: { timezone: zone() } };
  followZone(log.preferences?.timezone);
  return log;
};

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Days and clock times are the person's, also when this computer is set to another time zone. */
const followZone = (timezone?: string) => {
  try {
    if (!timezone) return;
    Intl.DateTimeFormat('en', { timeZone: timezone });
    process.env.TZ = timezone;
  } catch {
    // A zone that this computer doesn't know: its own has to do
  }
};

const local = (at: string) => `${toLocalDate(at)} ${toTimeInput(at)}`;
const round = (value: number) => Math.round(value * 10) / 10;
const byStart = (a: { start: string }, b: { start: string }) => a.start.localeCompare(b.start);

const readable = (day: DayEntry) => {
  const alertness = dayAlertness(day);
  const span = ({ startAt, endAt }: { startAt: string; endAt: string }) => ({
    start: local(startAt), end: local(endAt), minutes: calculateDuration(startAt, endAt),
  });
  return {
    date: day.date,
    averageAlertness: alertness === undefined ? undefined : round(alertness),
    sleep: day.sleepEpisodes
      .map((s) => ({ type: s.type, ...span(s), estimatedSleepMinutes: s.estimatedSleepMinutes, awakenings: s.awakeningsCount, notes: s.notes }))
      .sort(byStart),
    checkIns: (day.checkIns ?? [])
      .map((c) => ({
        start: local(c.at), alertness: c.alertness, mentalClarity: c.mentalClarity,
        category: c.activityCategory, activity: c.activityLabel, notes: c.notes,
      }))
      .sort(byStart)
      .map(({ start, ...rest }) => ({ at: start, ...rest })),
    wakeBlocks: day.wakeBlocks
      .map((b) => ({
        ...span(b), category: b.activityCategory, activity: b.activityLabel, alertness: b.alertness,
        mentalClarity: b.mentalClarity, physicalEnergy: b.physicalEnergy, mood: b.mood, notes: b.notes,
      }))
      .sort(byStart),
    dayQuality: day.overallDayQuality,
    energyProfile: day.energyProfile,
    peak: day.peak && { ...span(day.peak), note: day.peak.note },
    dip: day.dip && { ...span(day.dip), note: day.dip.note },
    comment: day.freeComment,
  };
};

const DAYS = 30;

export const readLog = (log: StorageData, from: string | undefined, to: string | undefined, now: Date) => {
  const last = to ?? dayOf(log, now);
  const first = from ?? addDays(last, 1 - DAYS);
  const dates = log.entries.map((e) => e.date).sort();
  return {
    timezone: zone(),
    now: local(now.toISOString()),
    wholeLog: { days: dates.length, first: dates[0], last: dates[dates.length - 1] },
    asleepSince: log.activeSleep && local(log.activeSleep.startedAt),
    from: first,
    to: last,
    days: log.entries
      .filter((e) => e.date >= first && e.date <= last)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(readable),
  };
};

const sides = (comparison: Comparison | undefined, above: string, below: string, split: (value: number) => string | number) =>
  comparison
    ? {
        split: split(comparison.split),
        [above]: { ...comparison.above, alertness: round(comparison.above.alertness) },
        [below]: { ...comparison.below, alertness: round(comparison.below.alertness) },
      }
    : 'too few days';

export const readPatterns = (log: StorageData, now: Date) => {
  const hours = byHoursAwake(log);
  const nights = nightPatterns(log);
  const side = (s?: { alertness: number; days: number }) => s && { ...s, alertness: round(s.alertness) };
  return {
    hoursSinceWaking: {
      daysWithRatings: hours.days,
      ratings: hours.ratings,
      intervals: hours.intervals.map((i) => ({ ...i, alertness: round(i.alertness) })),
      best: hours.best ?? 'too few days',
    },
    nightAndDayAfter: {
      daysWithBoth: nights.days,
      sleepMinutes: sides(nights.length, 'atLeast', 'lessThan', (v) => v),
      bedtime: sides(nights.bedtime, 'atOrAfter', 'before', fromClockMinutes),
      minutesFromUsualBedtime: sides(nights.evenness, 'atLeast', 'lessThan', (v) => v),
      // The middle half of the nights lies within this many minutes
      spreadMinutes: nights.rhythm ?? 'too few days',
    },
    trials: (log.trials ?? []).map((trial) => {
      const result = trialResult(log, trial, now);
      return {
        goal: goalText(trial), firstDay: trial.startsOn, ended: trial.ended,
        nights: result.nights, kept: result.kept, sevenNightsOver: result.over,
        during: side(result.during), fourteenDaysBefore: side(result.before), enoughDaysToCompare: result.settled,
      };
    }),
    needed: { ratingsPerInterval: NEEDED.perInterval, daysForBestHours: NEEDED.daysForHours, daysOnEachSide: NEEDED.daysPerSide },
  };
};

const date = z.iso.date().optional();

export const createMcp = (address: string | undefined): McpServer => {
  const server = new McpServer({ name: 'wake-well', version: '1.0.0' });
  const answer = async (read: (log: StorageData) => unknown) => {
    try {
      return { content: [{ type: 'text' as const, text: JSON.stringify(read(await fetchLog(address))) }] };
    } catch (e) {
      return { content: [{ type: 'text' as const, text: (e as Error).message }], isError: true };
    }
  };
  const annotations = { readOnlyHint: true, openWorldHint: false };

  server.registerTool(
    'get_sleep_log',
    {
      title: 'Read the sleep log',
      description:
        'The person’s own log of sleep and alertness from Wake Well, day by day: nights and naps, check-ins (alertness at one moment), ' +
        'wake blocks (alertness during an activity) and comments. Ratings go from 1 to 10, where 10 is most alert. Times are local. ' +
        'Sleep belongs to the day it ends on, and a check-in before 04:00 to the day before if the person had not slept yet. ' +
        `Without dates it gives the last ${DAYS} days; wholeLog says how far back the log goes. Days that are missing were not logged.`,
      inputSchema: z.object({
        from: date.describe('First day, YYYY-MM-DD'),
        to: date.describe('Last day, YYYY-MM-DD. Today if left out.'),
      }),
      annotations,
    },
    ({ from, to }) => answer((log) => readLog(log, from, to, new Date())),
  );

  server.registerTool(
    'get_patterns',
    {
      title: 'Read the patterns',
      description:
        'What Wake Well itself works out from the whole log, with the same rules as its Patterns page: alertness by hours since waking, ' +
        'alertness on the day after longer or shorter, earlier or later, and even or uneven nights, and the results of seven-night trials. ' +
        'These are things that happened together, not causes. “Too few days” means that nothing can be said yet.',
      inputSchema: z.object({}),
      annotations,
    },
    () => answer((log) => readPatterns(log, new Date())),
  );

  return server;
};
