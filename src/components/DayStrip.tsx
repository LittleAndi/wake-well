import { scaleStyle } from '@/lib/scale';
import { useDark } from '@/lib/useDark';
import { atLocal, HOUR, toTimeInput } from '@/lib/time';
import { DayEntry, SleepEpisode } from '@/types/sleep';

// From 20:00 the evening before to 02:00 the night after, so that a night is drawn in one piece
const HOURS = 30;
const TICKS = [0, 6, 12, 18];
/** A check-in colours the time until the next one, but not for longer than this */
const REACH = 2.5 * HOUR;

interface DayStripProps {
  date: string;
  day?: DayEntry;
  /** All sleeps near the day, since the next night starts on this one */
  sleeps: SleepEpisode[];
  now: Date;
  ticks?: boolean;
}

/** A day as a band of colour: brighter is more alert, striped is sleep. */
export const DayStrip = ({ date, day, sleeps, now, ticks }: DayStripProps) => {
  const dark = useDark();
  const left = atLocal(date, '20:00', -1).getTime();
  const at = (t: number) => Math.min(100, Math.max(0, ((t - left) / (HOURS * HOUR)) * 100));
  const place = (from: number, to: number) => ({ left: `${at(from)}%`, width: `${Math.max(0.8, at(to) - at(from))}%` });
  const ms = (s: string) => Date.parse(s);

  const shown = sleeps.filter((s) => ms(s.endAt) > left && ms(s.startAt) < left + HOURS * HOUR);
  const rated = [
    ...(day?.wakeBlocks ?? []).map((b) => ({ id: b.id, from: ms(b.startAt), to: ms(b.endAt), value: b.alertness, label: `${toTimeInput(b.startAt)} to ${toTimeInput(b.endAt)}` })),
    ...(day?.checkIns ?? []).map((c) => ({ id: c.id, from: ms(c.at), to: 0, value: c.alertness, label: toTimeInput(c.at) })),
  ].sort((a, b) => a.from - b.from);
  for (const r of rated) {
    if (r.to) continue;
    const next = [...rated.map((o) => o.from), ...shown.map((s) => ms(s.startAt))].filter((t) => t > r.from);
    r.to = Math.min(...next, r.from + REACH, Math.max(now.getTime(), r.from));
  }

  const description = [
    ...shown.map((s) => `asleep ${toTimeInput(s.startAt)} to ${toTimeInput(s.endAt)}`),
    ...rated.map((r) => `alertness ${r.value} at ${r.label}`),
  ].join(', ');

  return (
    <div>
      <div className="strip" role="img" aria-label={description || 'Nothing logged'}>
        {rated.map((r) => (
          <span key={r.id} style={{ ...place(r.from, r.to), ...scaleStyle(r.value, dark) }}>{r.value}</span>
        ))}
        {shown.map((s) => (
          <span key={s.id} className="stripes" style={place(ms(s.startAt), ms(s.endAt))} />
        ))}
      </div>
      {ticks && (
        <div className="ticks" aria-hidden="true">
          {TICKS.map((h) => (
            <span key={h} style={{ left: `${((h + 4) / HOURS) * 100}%` }}>{String(h).padStart(2, '0')}</span>
          ))}
        </div>
      )}
    </div>
  );
};
