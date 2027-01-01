import { FormEvent, ReactNode, useId, useState } from 'react';
import { Entry, guessType, momentOn, removeEntry, retime, saveEntry } from '@/lib/log';
import { change, getLog } from '@/lib/store';
import { atLocal, spanEndingOn, toTimeInput } from '@/lib/time';
import { ACTIVITY_CATEGORIES, ActivityCategory } from '@/types/sleep';

const Field = ({ label, children }: { label: string; children: (id: string) => ReactNode }) => {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children(id)}
    </div>
  );
};

const Rating = ({ name, label, value, optional }: { name: string; label: string; value?: number | null; optional?: boolean }) => (
  <Field label={label}>
    {(id) => (
      <select id={id} name={name} defaultValue={value ?? ''} required={!optional}>
        <option value="" disabled={!optional}>{optional ? 'Not rated' : 'Choose'}</option>
        {Array.from({ length: 10 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
      </select>
    )}
  </Field>
);

const Time = ({ name, label, value }: { name: string; label: string; value: string }) => (
  <Field label={label}>{(id) => <input id={id} name={name} type="time" defaultValue={value} required />}</Field>
);

interface EntryEditorProps {
  date: string;
  entry: Entry;
  isNew?: boolean;
  onDone: () => void;
}

/** Changes or adds one entry on a day. Fields it does not show are kept as they are. */
export const EntryEditor = ({ date, entry, isNew, onDone }: EntryEditorProps) => {
  const { kind, item } = entry;
  const [type, setType] = useState(kind === 'sleep' ? item.type : undefined);

  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim() || undefined;
    const number = (name: string) => (text(name) === undefined ? undefined : Number(text(name)));
    // A recorded time has seconds that the form doesn't show, so only a changed time is read from it
    const kept = (name: string, original: string) => !isNew && text(name) === toTimeInput(original);

    const read = (): Entry => {
      const notes = text('notes');
      if (kind === 'sleep') {
        const span = spanEndingOn(date, text('start')!, text('end')!);
        const startAt = kept('start', item.startAt) && kept('end', item.endAt) ? item.startAt : span.startAt;
        const endAt = kept('end', item.endAt) ? item.endAt : span.endAt;
        const hours = number('estimated');
        return {
          kind,
          item: {
            ...(startAt === item.startAt && endAt === item.endAt && !isNew ? item : retime(item, startAt, endAt)),
            type: type ?? guessType(startAt, endAt),
            estimatedSleepMinutes: hours === undefined ? undefined : Math.round(hours * 60),
            awakeningsCount: number('awakenings'),
            notes,
          },
        };
      }
      const shared = {
        alertness: number('alertness')!,
        activityCategory: text('activity') as ActivityCategory,
        activityLabel: text('label'),
        notes,
      };
      if (kind === 'checkIn') {
        const at = kept('at', item.at) ? item.at : momentOn(getLog(), date, text('at')!).toISOString();
        return { kind, item: { ...item, ...shared, at, mentalClarity: number('clarity') } };
      }
      const startAt = kept('start', item.startAt) ? item.startAt : momentOn(getLog(), date, text('start')!).toISOString();
      const sameTimes = kept('start', item.startAt) && kept('end', item.endAt);
      const end = atLocal(date, text('end')!);
      if (end.getTime() < Date.parse(startAt)) end.setDate(end.getDate() + 1);
      return {
        kind,
        item: { ...item, ...shared, startAt, endAt: sameTimes ? item.endAt : end.toISOString(), mentalClarity: number('clarity')! },
      };
    };

    if (change((log) => saveEntry(log, date, read()), isNew ? 'Added' : 'Saved')) onDone();
  };

  const remove = () => {
    if (change((log) => removeEntry(log, kind, item.id), 'Deleted')) onDone();
  };

  return (
    <form className="editor" onSubmit={save} aria-label={isNew ? 'Add entry' : 'Change entry'}>
      {kind === 'checkIn' ? (
        <div className="pair">
          <Time name="at" label="Time" value={toTimeInput(item.at)} />
          <Rating name="alertness" label="Alertness" value={isNew ? undefined : item.alertness} />
        </div>
      ) : (
        <div className="pair">
          <Time name="start" label={kind === 'sleep' ? 'Fell asleep' : 'Start'} value={toTimeInput(item.startAt)} />
          <Time name="end" label={kind === 'sleep' ? 'Woke up' : 'End'} value={toTimeInput(item.endAt)} />
        </div>
      )}

      {kind === 'sleep' ? (
        <>
          <div className="pair" role="group" aria-label="Kind of sleep">
            <button type="button" aria-pressed={type === 'night'} onClick={() => setType('night')}>Night</button>
            <button type="button" aria-pressed={type === 'nap'} onClick={() => setType('nap')}>Nap</button>
          </div>
          <div className="pair">
            <Field label="Times awake">
              {(id) => <input id={id} name="awakenings" type="number" min="0" max="50" inputMode="numeric" placeholder="Optional" defaultValue={item.awakeningsCount ?? ''} />}
            </Field>
            <Field label="Hours really asleep">
              {(id) => (
                <input
                  id={id} name="estimated" type="number" min="0" max="24" step="any" inputMode="decimal" placeholder="Optional"
                  defaultValue={item.estimatedSleepMinutes ? item.estimatedSleepMinutes / 60 : ''}
                />
              )}
            </Field>
          </div>
        </>
      ) : (
        <>
          <div className="pair">
            {kind === 'block' && <Rating name="alertness" label="Alertness" value={item.alertness} />}
            <Rating name="clarity" label="Mental clarity" value={item.mentalClarity} optional={kind === 'checkIn'} />
            <Field label="Activity">
              {(id) => (
                <select id={id} name="activity" defaultValue={item.activityCategory ?? ''} required={kind === 'block'}>
                  {kind === 'checkIn' && <option value="">None</option>}
                  {ACTIVITY_CATEGORIES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
                </select>
              )}
            </Field>
          </div>
          <Field label="What, more exactly">
            {(id) => <input id={id} name="label" placeholder="Optional" defaultValue={item.activityLabel ?? ''} />}
          </Field>
        </>
      )}

      <Field label="Note">{(id) => <textarea id={id} name="notes" rows={2} placeholder="Optional" defaultValue={item.notes ?? ''} />}</Field>

      <div className="actions">
        <button type="submit" className="primary">{isNew ? 'Add' : 'Save changes'}</button>
        <button type="button" onClick={onDone}>Cancel</button>
        {!isNew && <button type="button" className="danger" onClick={remove}>Delete</button>}
      </div>
    </form>
  );
};
