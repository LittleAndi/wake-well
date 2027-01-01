import { useState } from 'react';
import {
  activeTrial, byHoursAwake, Comparison, endTrial, fromClockMinutes, goalText, NEEDED, nightPatterns, NightResult, startTrial,
  suggestedTime, trialResult,
} from '@/lib/patterns';
import { scaleStyle } from '@/lib/scale';
import { formatDuration, StorageData } from '@/lib/storage';
import { change, useLog, useNow } from '@/lib/store';
import { useDark } from '@/lib/useDark';
import { formatDate } from '@/lib/time';
import { Trial, TrialKind } from '@/types/sleep';

/** Ratings differ by chance from day to day. Below this, call them the same. */
const SAME = 0.5;

const Bar = ({ label, alertness, days }: { label: string; alertness: number; days: number }) => {
  const dark = useDark();
  return (
    <div>
      <div className="bar-text"><span>{label} <small>{days} {days === 1 ? 'day' : 'days'}</small></span> <b>{alertness.toFixed(1)}</b></div>
      <div className="bar"><div style={{ width: `${alertness * 10}%`, ...scaleStyle(alertness, dark) }} /></div>
    </div>
  );
};

const Hours = ({ log }: { log: StorageData }) => {
  const dark = useDark();
  const { intervals, best, ratings, days } = byHoursAwake(log);
  if (!best)
    return (
      <section>
        <h1>Patterns</h1>
        <p className="soft">
          Your best hours show here after {NEEDED.daysForHours} days with a logged night and a few check-ins spread over the day.{' '}
          {days ? `So far: ${days} ${days === 1 ? 'day' : 'days'}.` : 'None so far.'}
        </p>
      </section>
    );
  // Hours without enough ratings keep their place
  const columns = Array.from({ length: intervals[intervals.length - 1].to / 2 }, (_, i) => intervals.find((h) => h.from === i * 2) ?? { from: i * 2, to: i * 2 + 2, alertness: undefined });
  return (
    <section>
      <h1>You are most alert {best.from} to {best.to} hours after waking</h1>
      <p className="soft">From {ratings} ratings over {days} days.</p>
      <div
        className="columns" role="img"
        aria-label={`Alertness by hours since waking. ${intervals.map((i) => `${i.from} to ${i.to} hours: ${i.alertness.toFixed(1)}`).join(', ')}`}
      >
        {columns.map((i) => (
          <div key={i.from}>
            {i.alertness !== undefined && <div style={{ height: `${i.alertness * 10}%`, ...scaleStyle(i.alertness, dark) }}>{i.alertness.toFixed(1)}</div>}
            <small>{i.from}–{i.to}</small>
          </div>
        ))}
      </div>
      <small>
        Hours since waking. {columns.length > intervals.length && 'Gaps have too few ratings. '}{intervals[0].from === 0 && 'Feeling groggy in the first hour is normal, and lowers the first column.'}
      </small>
    </section>
  );
};

const Compared = ({ title, data, above, below }: { title: (difference: number) => string; data: Comparison; above: string; below: string }) => (
  <section>
    <h2>{title(data.above.alertness - data.below.alertness)}</h2>
    <div className="bars">
      <Bar label={above} {...data.above} />
      <Bar label={below} {...data.below} />
    </div>
  </section>
);

const Nights = ({ log }: { log: StorageData }) => {
  const { days, length, bedtime, evenness, rhythm } = nightPatterns(log);
  return (
    <>
      {length && (
        <Compared
          data={length} above={`${formatDuration(length.split)} or more`} below="Shorter nights"
          title={(d) => Math.abs(d) < SAME ? 'You are about as alert after long and short nights' : `You are more alert after ${d > 0 ? 'longer' : 'shorter'} nights`}
        />
      )}
      {bedtime && (
        <Compared
          data={bedtime} above={`Asleep ${fromClockMinutes(bedtime.split)} or later`} below="Asleep earlier"
          title={(d) => Math.abs(d) < SAME ? 'You are about as alert after early and late nights' : `You are more alert after ${d > 0 ? 'later' : 'earlier'} nights`}
        />
      )}
      {evenness && (
        <Compared
          data={evenness} above={`${formatDuration(evenness.split)} or more from usual`} below="Near your usual bedtime"
          title={(d) => Math.abs(d) < SAME ? 'You are about as alert after even and uneven bedtimes' : `You are more alert when you fall asleep ${d > 0 ? 'away from' : 'near'} your usual time`}
        />
      )}
      {(length || bedtime || evenness) && (
        <section className="close"><small>These happened together. That does not show that one caused the other.</small></section>
      )}
      {!length && !bedtime && !evenness && (
        <section>
          <h2>Nights and the day after</h2>
          <p className="soft">
            Shows when there are at least {NEEDED.daysPerSide} days on each side to compare. You have {days} {days === 1 ? 'day' : 'days'} with both a night and alertness.
          </p>
        </section>
      )}
      {rhythm && (
        <section>
          <h2>Your rhythm</h2>
          <p className="soft">
            On half of your days, you fall asleep within {formatDuration(rhythm.bedtime)} of each other, and wake within {formatDuration(rhythm.waking)}.
          </p>
        </section>
      )}
    </>
  );
};

const MARK: Record<NightResult, string> = { kept: 'Kept', missed: 'Missed', 'not logged': 'Not logged', 'to come': 'To come' };

const TrialCompared = ({ log, trial, now }: { log: StorageData; trial: Trial; now: Date }) => {
  const { during, before, settled, over } = trialResult(log, trial, now);
  if (!during || !before) return <p className="soft">The comparison shows after {NEEDED.daysInTrial} days with check-ins, both before and during.</p>;
  const difference = during.alertness - before.alertness;
  return (
    <>
      <div className="bars">
        <Bar label="During" {...during} />
        <Bar label="Two weeks before" {...before} />
      </div>
      <p className="soft">
        {!over && !trial.ended ? 'Too early to call.'
          : !settled ? 'There are too few days to tell.'
          : Math.abs(difference) < SAME ? 'About the same as before.'
          : `You were ${difference > 0 ? 'more' : 'less'} alert than before. Other things may have changed too.`}
      </p>
    </>
  );
};

const Running = ({ log, trial, now }: { log: StorageData; trial: Trial; now: Date }) => {
  const { nights, kept, over } = trialResult(log, trial, now);
  return (
    <section>
      <h2>{over ? 'Your trial is done' : 'You are trying'}: {goalText(trial).toLowerCase()}</h2>
      <p className="soft">Kept {kept} of {nights.length}. {trial.kind === 'wake' && 'Within 20 minutes counts.'}</p>
      <ol className="nights">
        {nights.map(({ date, result }) => (
          <li key={date} data-result={result}><b>{formatDate(date, 'short')}</b> {MARK[result]}</li>
        ))}
      </ol>
      <TrialCompared log={log} trial={trial} now={now} />
      <div className="chips">
        {over && <button className="primary" onClick={() => change((l) => endTrial(l, true), 'Saved')}>I’ll keep doing this</button>}
        <button onClick={() => change((l) => endTrial(l, false), 'Trial ended')}>{over ? 'Not for me' : 'Stop this trial'}</button>
      </div>
    </section>
  );
};

const KINDS: Record<TrialKind, string> = { bedtime: 'Go to sleep earlier', wake: 'Wake at the same time', nap: 'Take a short nap' };

const Choose = ({ log }: { log: StorageData }) => {
  const [kind, setKind] = useState<TrialKind>();
  const [time, setTime] = useState('');
  const pick = (k: TrialKind) => { setKind(k); setTime(suggestedTime(log, k) ?? ''); };
  return (
    <section>
      <h2>Try one change for 7 nights</h2>
      <p className="soft">Change one thing at a time, and see if your days get brighter.</p>
      <div className="chips">
        {(Object.keys(KINDS) as TrialKind[]).map((k) => <button key={k} aria-pressed={kind === k} onClick={() => pick(k)}>{KINDS[k]}</button>)}
      </div>
      {kind && (
        <form
          className="editor" aria-label="Start a trial"
          onSubmit={(e) => { e.preventDefault(); change((l) => startTrial(l, kind, time || undefined), 'Starts tonight'); }}
        >
          {kind === 'nap' ? <p>{goalText({ kind })}, each day.</p> : (
            <div className="field">
              <label htmlFor="goal">{kind === 'bedtime' ? 'Asleep by' : 'Wake at'}</label>
              <input id="goal" type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
            </div>
          )}
          <div className="actions"><button className="primary">Start tonight</button></div>
        </form>
      )}
    </section>
  );
};

const Earlier = ({ log, now }: { log: StorageData; now: Date }) => {
  const ended = (log.trials ?? []).filter((t) => t.ended).sort((a, b) => b.startsOn.localeCompare(a.startsOn));
  if (!ended.length) return null;
  return (
    <section>
      <h2>Earlier trials</h2>
      {ended.map((trial) => {
        const { kept } = trialResult(log, trial, now);
        return (
          <details key={trial.id}>
            <summary>{goalText(trial)} <small>from {formatDate(trial.startsOn, 'short')}, kept {kept} of 7{trial.ended!.kept ? ', still doing it' : ''}</small></summary>
            <TrialCompared log={log} trial={trial} now={now} />
          </details>
        );
      })}
    </section>
  );
};

export default function Patterns() {
  const log = useLog();
  const now = useNow();
  const trial = activeTrial(log);
  return (
    <main>
      <Hours log={log} />
      {trial ? <Running log={log} trial={trial} now={now} /> : <Choose log={log} />}
      <Nights log={log} />
      <Earlier log={log} now={now} />
    </main>
  );
}
