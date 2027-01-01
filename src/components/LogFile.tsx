import { ChangeEvent, useEffect, useId, useRef, useState } from 'react';
import { downloadFile, exportToCSV, exportToJSON, exportToMarkdown } from '@/lib/export';
import { importEntries, parseExport } from '@/lib/import';
import { getAllEntries, getEntriesInRange, getStorageData, getToday } from '@/lib/storage';
import { change, say } from '@/lib/store';
import { useSync } from '@/lib/sync';
import { addDays, formatDate, toLocalDate, toTimeInput } from '@/lib/time';
import { DayEntry } from '@/types/sleep';

const LAST_EXPORT = 'wake-well-last-export';
const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

const FORMATS = {
  JSON: { write: (days: DayEntry[], all: boolean) => exportToJSON(days, all ? getStorageData().trials : []), end: 'json', type: 'application/json' },
  Markdown: { write: exportToMarkdown, end: 'md', type: 'text/markdown' },
  CSV: { write: exportToCSV, end: 'csv', type: 'text/csv' },
};

const PROBLEMS = {
  offline: 'The home server can’t be reached right now.',
  'unknown-user': 'The home server doesn’t know who you are. Open the app from a device that is signed in to Tailscale as you.',
  failed: 'The home server could not save the log.',
};

/** Where the log is saved, and whether the server has all of it. */
const Saved = () => {
  const { user, at, problem } = useSync();
  const [kept, setKept] = useState<boolean>();
  useEffect(() => {
    navigator.storage?.persisted?.().then(setKept, () => {});
  }, []);

  const last = at && `${formatDate(toLocalDate(at))} at ${toTimeInput(at)}`;
  if (!problem)
    return <p className="soft">{last ? `Saved on the home server as ${user}, last on ${last}. This browser has a copy, so the app works without a connection.` : 'Saving to the home server…'}</p>;
  return (
    <p className="soft">
      {PROBLEMS[problem]} {last ? `What you changed after ${last} is only in this browser until then.` : 'Until then the log is only in this browser.'}
      {kept === false && ' The browser may clear it if it runs out of space, or if the app is not opened for a while.'}
    </p>
  );
};

/** Where the log is, export and import. */
export const LogFile = () => {
  const id = useId();
  const file = useRef<HTMLInputElement>(null);
  const [all, setAll] = useState(true);
  const [from, setFrom] = useState(addDays(getToday(), -7));
  const [to, setTo] = useState(getToday());
  const [exported, setExported] = useState(() => localStorage.getItem(LAST_EXPORT));

  const save = (format: keyof typeof FORMATS) => {
    const entries = all ? getAllEntries() : getEntriesInRange(from, to);
    if (!entries.length) return say({ text: all ? 'The log is empty.' : 'Nothing is logged on those days.', error: true });
    const { write, end, type } = FORMATS[format];
    downloadFile(write(entries, all), `wake-well-${getToday()}.${end}`, type);
    if (all && format === 'JSON') {
      const at = new Date().toISOString();
      localStorage.setItem(LAST_EXPORT, at);
      setExported(at);
    }
    say({ text: `Exported ${days(entries.length)}` });
  };

  const load = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    const chosen = target.files?.[0];
    if (!chosen) return;
    try {
      const read = parseExport(await chosen.text());
      let text = '';
      const saved = change((log) => {
        const { log: merged, added, updated, unchanged } = importEntries(log, read);
        text = `Imported: ${days(added)} added, ${days(updated)} updated, ${days(unchanged)} unchanged.`;
        return merged;
      }, 'Imported');
      if (saved) say({ text });
    } catch (e) {
      say({ text: e instanceof Error ? e.message : 'The file could not be read.', error: true });
    }
    target.value = ''; // so that the same file can be chosen again
  };

  return (
    <section>
      <h2>Your log</h2>
      <Saved />
      {exported && <p className="soft">All of it was last exported as JSON on {formatDate(toLocalDate(exported))}.</p>}
      <p className="spaced" id={`${id}w`}>What to export</p>
      <div className="chips" role="group" aria-labelledby={`${id}w`}>
        <button aria-pressed={all} onClick={() => setAll(true)}>Everything</button>
        <button aria-pressed={!all} onClick={() => setAll(false)}>Some days</button>
      </div>
      {!all && (
        <div className="pair spaced">
          <div className="field"><label htmlFor={`${id}f`}>From</label><input id={`${id}f`} type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></div>
          <div className="field"><label htmlFor={`${id}t`}>To</label><input id={`${id}t`} type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></div>
        </div>
      )}
      <div className="chips">
        {(Object.keys(FORMATS) as (keyof typeof FORMATS)[]).map((f) => <button key={f} onClick={() => save(f)}>Export {f}</button>)}
        <button onClick={() => file.current?.click()}>Import JSON</button>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={load} aria-label="JSON file to import" />
      </div>
    </section>
  );
};
