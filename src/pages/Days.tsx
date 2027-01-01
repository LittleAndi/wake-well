import { FormEvent, Fragment, useEffect, useState } from 'react';
import { DayStrip } from '@/components/DayStrip';
import { EntryEditor } from '@/components/EntryEditor';
import { LogFile } from '@/components/LogFile';
import { allSleeps, changeDay, dayOf, Entry, findDay, momentOn } from '@/lib/log';
import { scaleStyle } from '@/lib/scale';
import { calculateDuration, formatDuration, generateId, StorageData } from '@/lib/storage';
import { change, useLog, useNow } from '@/lib/store';
import { useDark } from '@/lib/useDark';
import { addDays, atLocal, formatDate, mondayOf, spanEndingOn, toTimeInput } from '@/lib/time';
import { ACTIVITY_CATEGORIES, DayEntry, PeakDip } from '@/types/sleep';

const mean = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : undefined);
const sleepOf = (day?: DayEntry) => day?.sleepEpisodes.reduce((sum, s) => sum + calculateDuration(s.startAt, s.endAt), 0) || undefined;
const rated = (day?: DayEntry) => [...(day?.checkIns ?? []), ...(day?.wakeBlocks ?? [])];
const alertnessOf = (day?: DayEntry) => mean(rated(day).map((i) => i.alertness));
const clarityOf = (day?: DayEntry) => mean(rated(day).map((i) => i.mentalClarity).filter((c) => typeof c === 'number'));
const defined = (values: (number | undefined)[]) => values.filter((v) => v !== undefined);

const entriesOf = (day?: DayEntry): Entry[] =>
  [
    ...(day?.sleepEpisodes ?? []).map((item) => ({ kind: 'sleep', item }) as const),
    ...(day?.wakeBlocks ?? []).map((item) => ({ kind: 'block', item }) as const),
    ...(day?.checkIns ?? []).map((item) => ({ kind: 'checkIn', item }) as const),
  ].sort((a, b) => Date.parse(startOf(a)) - Date.parse(startOf(b)));
const startOf = (e: Entry) => (e.kind === 'checkIn' ? e.item.at : e.item.startAt);

const Row = ({ entry, onEdit }: { entry: Entry; onEdit: () => void }) => {
  const dark = useDark();
  const { kind, item } = entry;
  const times = kind === 'checkIn' ? toTimeInput(item.at) : `${toTimeInput(item.startAt)} to ${toTimeInput(item.endAt)}`;
  const details =
    kind === 'sleep'
      ? [
          item.type === 'nap' ? 'Nap' : 'Night',
          formatDuration(calculateDuration(item.startAt, item.endAt)),
          item.estimatedSleepMinutes && `about ${formatDuration(item.estimatedSleepMinutes)} asleep`,
          item.awakeningsCount && `awake ${item.awakeningsCount} ${item.awakeningsCount === 1 ? 'time' : 'times'}`,
        ]
      : [
          ACTIVITY_CATEGORIES.find((a) => a.value === item.activityCategory)?.label,
          item.activityLabel,
          item.mentalClarity && `clarity ${item.mentalClarity}`,
          kind === 'block' && item.physicalEnergy && `physical energy ${item.physicalEnergy}`,
          kind === 'block' && item.mood && `mood ${item.mood}`,
        ];
  return (
    <button className="entry" onClick={onEdit}>
      {kind === 'sleep' ? <span className="swatch stripes" /> : <span className="swatch" style={scaleStyle(item.alertness, dark)}>{item.alertness}</span>}
      <span>
        {times} <span className="soft">{details.filter(Boolean).join(', ')}</span>
        {item.notes && <span className="note">{item.notes}</span>}
      </span>
      <span className="soft">Edit</span>
    </button>
  );
};

/** Answers from the old day summary. They are no longer asked for, but never hidden. */
const OldSummary = ({ day }: { day: DayEntry }) => {
  const span = (name: string, p?: PeakDip | null) =>
    p && `${name} ${toTimeInput(p.startAt)} to ${toTimeInput(p.endAt)}${p.note ? ` (${p.note})` : ''}`;
  const facts = [
    day.overallDayQuality && `Day quality ${day.overallDayQuality} of 10`,
    day.energyProfile && `${day.energyProfile === 'even' ? 'Even' : 'Uneven'} energy`,
    span('Peak', day.peak),
    span('Dip', day.dip),
  ].filter(Boolean);
  return facts.length ? <p className="soft">{facts.join('. ')}.</p> : null;
};

const DayNote = ({ date, note }: { date: string; note?: string }) => {
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get('note')).trim();
    change((log) => changeDay(log, date, { freeComment: text || undefined }), 'Note saved');
  };
  return (
    <form onSubmit={save} className="field">
      <label htmlFor={`note-${date}`}>Note for the day</label>
      <textarea id={`note-${date}`} name="note" rows={2} defaultValue={note ?? ''} />
      <div className="actions"><button>Save note</button></div>
    </form>
  );
};

const OpenDay = ({ date, day, now, log }: { date: string; day?: DayEntry; now: Date; log: StorageData }) => {
  const [editing, setEditing] = useState<string>();
  const [adding, setAdding] = useState<Entry>();
  const done = () => { setEditing(undefined); setAdding(undefined); };

  const addCheckIn = () => {
    const noon = momentOn(log, date, '12:00');
    setAdding({ kind: 'checkIn', item: { id: generateId(), dayEntryId: '', at: (noon < now ? noon : now).toISOString(), alertness: 0 } });
  };
  const addSleep = () => {
    const nap = day?.sleepEpisodes.some((s) => s.type === 'night');
    setAdding({
      kind: 'sleep',
      item: { id: generateId(), dayEntryId: '', type: nap ? 'nap' : 'night', ...(nap ? spanEndingOn(date, '13:00', '13:30') : spanEndingOn(date, '23:00', '07:00')) },
    });
  };

  return (
    <div className="open">
      {entriesOf(day).map((entry) =>
        editing === entry.item.id
          ? <EntryEditor key={entry.item.id} date={date} entry={entry} onDone={done} />
          : <Row key={entry.item.id} entry={entry} onEdit={() => { setAdding(undefined); setEditing(entry.item.id); }} />,
      )}
      {adding ? (
        <EntryEditor key={adding.item.id} isNew date={date} entry={adding} onDone={done} />
      ) : (
        <div className="chips">
          <button onClick={() => { done(); addCheckIn(); }}>Add check-in</button>
          <button onClick={() => { done(); addSleep(); }}>Add sleep</button>
        </div>
      )}
      {day && <OldSummary day={day} />}
      <DayNote key={`${date}${day?.freeComment ?? ''}`} date={date} note={day?.freeComment} />
    </div>
  );
};

const PAGE = 14;

export default function Days() {
  const log = useLog();
  const now = useNow();
  const today = dayOf(log, now);
  const [open, setOpen] = useState<string>();
  const [shown, setShown] = useState(PAGE);
  const sleeps = allSleeps(log);

  const first = log.entries.reduce((min, e) => (e.date < min ? e.date : min), today);
  const dates = Array.from({ length: shown }, (_, i) => addDays(today, -i));
  const weeks = new Map<string, string[]>();
  for (const date of dates) weeks.set(mondayOf(date), [...(weeks.get(mondayOf(date)) ?? []), date]);

  const goTo = (date: string) => {
    if (!date || date > today) return;
    const back = Math.round((atLocal(today, '12:00').getTime() - atLocal(date, '12:00').getTime()) / 86_400_000);
    setShown((n) => Math.max(n, back + 1));
    setOpen(date);
  };
  useEffect(() => {
    if (open) document.getElementById(`day-${open}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [open]);

  return (
    <main>
      <section>
        <h1>Days</h1>
        <p className="soft">Brighter means more alert. Striped is sleep. Tap a day to change it.</p>
        <div className="field spaced">
          <label htmlFor="go-to">Go to a date</label>
          {/* Starts on today, since iOS shows an empty field as an empty box */}
          <input id="go-to" type="date" defaultValue={today} max={today} onChange={(e) => goTo(e.target.value)} />
        </div>
      </section>

      {[...weeks].map(([monday, inWeek]) => {
        const logged = Array.from({ length: 7 }, (_, i) => findDay(log, addDays(monday, i)));
        const sleep = mean(defined(logged.map(sleepOf)));
        const alert = mean(defined(logged.map(alertnessOf)));
        const clarity = mean(defined(logged.map(clarityOf)));
        return (
          <Fragment key={monday}>
            <section className="week">
              <h2>Week from {formatDate(monday, 'short')}</h2>
              <small>
                {[
                  sleep && `Slept ${formatDuration(Math.round(sleep))} a day`,
                  alert && `${sleep ? 'alertness' : 'Alertness'} ${alert.toFixed(1)}`,
                  clarity && `clarity ${clarity.toFixed(1)}`,
                ].filter(Boolean).join(', ') || 'Nothing logged'}
              </small>
            </section>
            {inWeek.map((date) => {
              const day = findDay(log, date);
              const slept = sleepOf(day);
              const alertness = alertnessOf(day);
              return (
                <article key={date} id={`day-${date}`} className="day">
                  <button className="day-head" aria-expanded={open === date} onClick={() => setOpen(open === date ? undefined : date)}>
                    <span className="row">
                      <b>{date === today ? 'Today' : formatDate(date)}</b>
                      <small>
                        {[slept ? `Slept ${formatDuration(slept)}` : 'No sleep logged', alertness && `alertness ${alertness.toFixed(1)}`].filter(Boolean).join(', ')}
                      </small>
                    </span>
                    <DayStrip date={date} day={day} sleeps={sleeps} now={now} ticks={open === date} />
                  </button>
                  {open === date && <OpenDay date={date} day={day} now={now} log={log} />}
                </article>
              );
            })}
          </Fragment>
        );
      })}
      {(dates[dates.length - 1] > first || shown === PAGE) && (
        <section><button onClick={() => setShown((n) => n + PAGE)}>Show earlier days</button></section>
      )}
      <LogFile />
    </main>
  );
}
