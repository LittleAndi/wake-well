import { useState, useCallback, useEffect, useRef } from 'react';
import { DayEntry, SleepEpisode, WakeBlock } from '@/types/sleep';
import { Header } from '@/components/Header';
import { Navigation } from '@/components/Navigation';
import { Timeline } from '@/components/Timeline';
import { SleepForm } from '@/components/SleepForm';
import { WakeBlockForm } from '@/components/WakeBlockForm';
import { DaySummary } from '@/components/DaySummary';
import { Button } from '@/components/ui/button';
import { 
  getDayEntry, 
  saveDayEntry, 
  createEmptyDayEntry, 
  getToday, 
  formatDateForDisplay,
  formatTime,
} from '@/lib/storage';
import { Moon, Sun, Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import { format, addDays, subDays } from 'date-fns';

type FormState = 'none' | 'sleep' | 'wake' | 'edit-sleep' | 'edit-wake';

function loadOrCreate(date: string): DayEntry {
  return getDayEntry(date) ?? createEmptyDayEntry(date);
}

export default function Today() {
  const [currentDate, setCurrentDate] = useState(getToday());
  const [entry, setEntry] = useState<DayEntry | null>(() => loadOrCreate(getToday()));
  const [formState, setFormState] = useState<FormState>('none');
  const [editingSleep, setEditingSleep] = useState<SleepEpisode | undefined>();
  const [editingWake, setEditingWake] = useState<WakeBlock | undefined>();

  const setDate = useCallback((date: string) => {
    setCurrentDate(date);
    setEntry(loadOrCreate(date));
    setFormState("none");
    setEditingSleep(undefined);
    setEditingWake(undefined);
  }, []);

  const saveEntry = (updated: DayEntry) => {
    saveDayEntry(updated);
    setEntry(updated);
  };

  const handleSaveSleep = (episode: SleepEpisode) => {
    const exists = entry.sleepEpisodes.find(e => e.id === episode.id);
    const updated = exists
      ? { ...entry, sleepEpisodes: entry.sleepEpisodes.map(e => e.id === episode.id ? episode : e) }
      : { ...entry, sleepEpisodes: [...entry.sleepEpisodes, episode] };
    saveEntry(updated);
    setFormState('none');
    setEditingSleep(undefined);
  };

  const handleDeleteSleep = (id: string) => {
    const updated = { ...entry, sleepEpisodes: entry.sleepEpisodes.filter(e => e.id !== id) };
    saveEntry(updated);
  };

  const handleSaveWakeBlock = (block: WakeBlock) => {
    const exists = entry.wakeBlocks.find(b => b.id === block.id);
    const updated = exists
      ? { ...entry, wakeBlocks: entry.wakeBlocks.map(b => b.id === block.id ? block : b) }
      : { ...entry, wakeBlocks: [...entry.wakeBlocks, block] };
    saveEntry(updated);
    setFormState('none');
    setEditingWake(undefined);
  };

  const handleDeleteWakeBlock = (id: string) => {
    const updated = { ...entry, wakeBlocks: entry.wakeBlocks.filter(b => b.id !== id) };
    saveEntry(updated);
  };

  const handleSaveSummary = (updates: Partial<DayEntry>) => {
    saveEntry({ ...entry, ...updates });
  };

  const handleEditSleep = (episode: SleepEpisode) => {
    setEditingSleep(episode);
    setFormState('edit-sleep');
  };

  const handleEditWake = (block: WakeBlock) => {
    setEditingWake(block);
    setFormState('edit-wake');
  };

  const getDefaultStartTime = (): string => {
    if (entry.wakeBlocks.length === 0) {
      const nightSleep = entry?.sleepEpisodes.find(e => e.type === 'night');
      if (nightSleep) {
        return formatTime(nightSleep.endAt);
      }
      return '09:00';
    }
    const lastBlock = entry.wakeBlocks.sort((a, b) => 
      new Date(b.endAt).getTime() - new Date(a.endAt).getTime()
    )[0];
    return formatTime(lastBlock.endAt);
  };

  const goToPrevDay = () => {
    const prev = format(subDays(new Date(currentDate), 1), "yyyy-MM-dd");
    setDate(prev);
  };

  const goToNextDay = () => {
    const next = format(addDays(new Date(currentDate), 1), "yyyy-MM-dd");
    if (next <= getToday()) setDate(next);
  };

  const goToToday = () => setDate(getToday());

  const isToday = currentDate === getToday();

  // A page left open past midnight moves on to the new day, unless something is being filled in
  const shownToday = useRef(getToday());
  useEffect(() => {
    const followDate = () => {
      const today = getToday();
      if (today === shownToday.current || formState !== 'none') return;
      if (currentDate === shownToday.current) setDate(today);
      shownToday.current = today;
    };
    const timer = setInterval(followDate, 30_000);
    document.addEventListener('visibilitychange', followDate);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', followDate);
    };
  }, [currentDate, formState, setDate]);

  return (
    <div className="min-h-screen bg-background pb-24">
      <Header 
        title="Daily Log" 
        subtitle={formatDateForDisplay(currentDate)}
      />
      
      <main className="max-w-lg mx-auto px-4 py-6 space-y-6">
        {/* Date Navigation */}
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="icon" onClick={goToPrevDay}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <Button 
            variant={isToday ? 'default' : 'secondary'} 
            size="sm"
            onClick={goToToday}
            disabled={isToday}
          >
            {isToday ? 'Today' : 'Go to Today'}
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={goToNextDay}
            disabled={isToday}
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>

        {/* Quick Actions */}
        {formState === 'none' && (
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="secondary"
              onClick={() => setFormState('sleep')}
              className="h-auto py-4 flex flex-col gap-2"
            >
              <Moon className="h-6 w-6 text-sleep" />
              <span>Add Sleep</span>
            </Button>
            <Button
              variant="secondary"
              onClick={() => setFormState('wake')}
              className="h-auto py-4 flex flex-col gap-2"
            >
              <Sun className="h-6 w-6 text-primary" />
              <span>Add Wake Block</span>
            </Button>
          </div>
        )}

        {/* Forms */}
        {(formState === 'sleep' || formState === 'edit-sleep') && (
          <SleepForm
            dayEntryId={entry.id}
            date={currentDate}
            onSave={handleSaveSleep}
            onCancel={() => { setFormState('none'); setEditingSleep(undefined); }}
            initialData={editingSleep}
          />
        )}

        {(formState === 'wake' || formState === 'edit-wake') && (
          <WakeBlockForm
            dayEntryId={entry.id}
            date={currentDate}
            onSave={handleSaveWakeBlock}
            onCancel={() => { setFormState('none'); setEditingWake(undefined); }}
            initialData={editingWake}
            defaultStartTime={getDefaultStartTime()}
          />
        )}

        {/* Timeline */}
        {formState === 'none' && (
          <>
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-lg">Timeline</h2>
              {(entry.sleepEpisodes.length > 0 || entry.wakeBlocks.length > 0) && (
                <div className="flex gap-2">
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => setFormState('sleep')}
                    className="gap-1 text-muted-foreground"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Sleep
                  </Button>
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => setFormState('wake')}
                    className="gap-1 text-muted-foreground"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Block
                  </Button>
                </div>
              )}
            </div>
            
            <Timeline 
              entry={entry}
              onEditSleep={handleEditSleep}
              onDeleteSleep={handleDeleteSleep}
              onEditBlock={handleEditWake}
              onDeleteBlock={handleDeleteWakeBlock}
            />

            {/* Summary */}
            {(entry.sleepEpisodes.length > 0 || entry.wakeBlocks.length > 0) && (
              <DaySummary key={entry.date} entry={entry} onSave={handleSaveSummary} />
            )}
          </>
        )}
      </main>

      <Navigation />
    </div>
  );
}
