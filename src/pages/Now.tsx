import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DayStrip } from '@/components/DayStrip';
import { EntryEditor } from '@/components/EntryEditor';
import { Scale } from '@/components/Scale';
import {
  allSleeps, cancelSleep, checkInNow, dayOf, findDay, lastSleep, latestCheckIn, retime, saveEntry, startSleep, wakeUp,
} from '@/lib/log';
import { activeTrial, goalText, trialDays } from '@/lib/patterns';
import { scaleStyle } from '@/lib/scale';
import { calculateDuration, formatDuration, generateId } from '@/lib/storage';
import { change, useLog, useNow } from '@/lib/store';
import { useDark } from '@/lib/useDark';
import { addDays, HOUR, MINUTE, spanEndingOn, toLocalDate, toTimeInput } from '@/lib/time';
import { ACTIVITY_CATEGORIES, ActivityCategory, CheckIn, SleepEpisode } from '@/types/sleep';

const clock = (at: Date | string) => toTimeInput(at);

const Sleeping = ({ since }: { since: string }) => (
  <main className="sleeping">
    <h1>Sleeping since {clock(since)}</h1>
    <p className="soft">Put the phone down. Press when you wake.</p>
    <button className="wake" onClick={() => change((log) => wakeUp(log), `Awake at ${clock(new Date())}`)}>I’m awake</button>
    <button onClick={() => change(cancelSleep)}>I didn’t go to sleep</button>
  </main>
);

/** Steps for the recorded night, shown until the first check-in of the day. */
const AdjustNight = ({ sleep }: { sleep: SleepEpisode }) => {
  const [exact, setExact] = useState(false);
  const date = toLocalDate(sleep.endAt);
  const move = (start: number, end: number) => {
    const shifted = (at: string, by: number) => new Date(Date.parse(at) + by * MINUTE).toISOString();
    change(
      (log) => saveEntry(log, date, { kind: 'sleep', item: retime(sleep, shifted(sleep.startAt, start), shifted(sleep.endAt, end)) }),
      'Night changed',
    );
  };
  if (exact) return <EntryEditor date={date} entry={{ kind: 'sleep', item: sleep }} onDone={() => setExact(false)} />;
  return (
    <div className="chips">
      <button onClick={() => move(15, 0)}>Fell asleep 15 min later</button>
      <button onClick={() => move(0, -15)}>Woke 15 min earlier</button>
      <button onClick={() => setExact(true)}>Set exact times</button>
    </div>
  );
};

/** For a night that was never recorded, also on the first visit. */
const MissedNight = ({ now, first }: { now: Date; first: boolean }) => {
  const log = useLog();
  const [open, setOpen] = useState(false);
  const today = toLocalDate(now);
  const usual = allSleeps(log).filter((s) => s.type === 'night').sort((a, b) => b.endAt.localeCompare(a.endAt))[0];
  const end = usual ? clock(usual.endAt) : '07:00';
  const span = spanEndingOn(today, usual ? clock(usual.startAt) : '23:00', end > clock(now) ? clock(now) : end);
  if (open)
    return (
      <EntryEditor
        isNew date={today} onDone={() => setOpen(false)}
        entry={{ kind: 'sleep', item: { id: generateId(), dayEntryId: '', type: 'night', ...span } }}
      />
    );
  return (
    <div className="chips">
      <button onClick={() => setOpen(true)}>{first ? 'Add when you slept' : 'Add last night'}</button>
    </div>
  );
};

const AfterCheckIn = ({ item, day }: { item: CheckIn; day: string }) => {
  const log = useLog();
  const [more, setMore] = useState(false);
  const save = (fields: Partial<CheckIn>) => change((l) => saveEntry(l, day, { kind: 'checkIn', item: { ...item, ...fields } }));

  // The activities used most lately come first
  const used = log.entries.flatMap((e) => [...(e.checkIns ?? []), ...e.wakeBlocks]).map((i) => i.activityCategory);
  const count = (a: ActivityCategory) => used.slice(-40).filter((u) => u === a).length;
  const sorted = [...ACTIVITY_CATEGORIES].sort((a, b) => count(b.value) - count(a.value));
  const shown = more ? sorted : sorted.filter((a, i) => i < 4 || a.value === item.activityCategory);

  return (
    <>
      <section>
        <h2>What were you doing? <span className="soft">Optional</span></h2>
        <div className="chips">
          {shown.map((a) => (
            <button
              key={a.value} aria-pressed={item.activityCategory === a.value}
              onClick={() => save({ activityCategory: item.activityCategory === a.value ? undefined : a.value })}
            >
              {a.label}
            </button>
          ))}
          {!more && <button onClick={() => setMore(true)}>More</button>}
        </div>
      </section>
      <section>
        <h2>How clear is your head? <span className="soft">Optional</span></h2>
        <Scale
          label="Mental clarity" low="Foggy" high="Sharp" value={item.mentalClarity}
          onPick={(v) => save({ mentalClarity: item.mentalClarity === v ? undefined : v })}
        />
      </section>
    </>
  );
};

const TrialGoal = ({ today }: { today: string }) => {
  const log = useLog();
  const trial = activeTrial(log);
  if (!trial) return null;
  const dates = trialDays(trial);
  const next = dates.indexOf(addDays(today, 1)) + 1;
  return (
    <section>
      <h2>{next ? goalText(trial) : 'Your trial is done'}</h2>
      <p className="soft">{next ? `Night ${next} of ${dates.length}. ` : ''}<Link to="/patterns">See how it goes</Link></p>
    </section>
  );
};

export default function Now() {
  const log = useLog();
  const now = useNow();
  const dark = useDark();
  if (log.activeSleep) return <Sleeping since={log.activeSleep.startedAt} />;

  const today = dayOf(log, now);
  const day = findDay(log, today);
  const sleep = lastSleep(log, now);
  const awake = sleep ? now.getTime() - Date.parse(sleep.endAt) : undefined;
  const last = latestCheckIn(log);
  const sinceWaking = last && sleep && Date.parse(last.at) >= Date.parse(sleep.endAt);
  const fresh = last && now.getTime() - Date.parse(last.at) < 10 * MINUTE && (!sleep || sinceWaking);
  const justWoke = sleep && awake! < 2 * HOUR && !sinceWaking;
  // Nobody stays up for 20 hours that often. More likely, the night was not recorded.
  const nightMissing = !sleep || (awake! > 20 * HOUR && now.getHours() >= 4);
  const first = log.entries.length === 0;

  const ratings = (day?.checkIns ?? []).map((c) => c.alertness);
  const colour = last && !dark && (sinceWaking || (!sleep && dayOf(log, new Date(last.at)) === today));

  return (
    <>
      <main className="with-action">
        <header className="lead" style={colour ? scaleStyle(last.alertness) : undefined}>
          <h1>
            {nightMissing ? (first ? 'Welcome' : 'Last night is not logged')
              : justWoke ? (sleep.type === 'nap' ? 'Nap done' : 'Good morning')
              : `Awake ${formatDuration(Math.floor(awake! / MINUTE))}`}
          </h1>
          <p>
            {first ? 'Tap a number a few times a day, and the button below when you go to sleep. That shows when you are most alert.'
              : nightMissing ? 'Without it, the hours since waking can’t be counted.'
              : `Slept ${clock(sleep.startAt)} to ${clock(sleep.endAt)}, ${formatDuration(calculateDuration(sleep.startAt, sleep.endAt))}`}
          </p>
          {nightMissing ? <MissedNight now={now} first={first} /> : justWoke && <AdjustNight key={sleep.id} sleep={sleep} />}
        </header>

        <section>
          <h2>How alert are you right now?</h2>
          <Scale
            label="Alertness" low="Fighting sleep" high="Wide awake" value={fresh ? last.alertness : undefined}
            onPick={(v) => change((l) => checkInNow(l, v), `Saved ${v} at ${clock(new Date())}`)}
          />
        </section>

        {fresh && <AfterCheckIn key={last.id} item={last} day={dayOf(log, new Date(last.at))} />}

        <section>
          <div className="row">
            <h2>{today === toLocalDate(now) ? 'Today' : 'Since yesterday morning'}</h2>
            <small>
              {ratings.length
                ? `Average ${(ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)} from ${ratings.length} ${ratings.length === 1 ? 'check-in' : 'check-ins'}`
                : 'No check-ins yet'}
            </small>
          </div>
          <DayStrip
            date={today} day={day} now={now} ticks
            sleeps={allSleeps(log).filter((s) => toLocalDate(s.endAt) >= addDays(today, -1))}
          />
        </section>
        <TrialGoal today={today} />
      </main>
      <div className="action">
        <button className="primary" onClick={() => change((l) => startSleep(l))}>Going to sleep</button>
      </div>
    </>
  );
}
