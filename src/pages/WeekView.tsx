import { useState, useMemo } from 'react';
import { DayEntry } from '@/types/sleep';
import { Header } from '@/components/Header';
import { Navigation } from '@/components/Navigation';
import { WeekStats } from '@/components/WeekStats';
import { Button } from '@/components/ui/button';
import { getEntriesInRange } from '@/lib/storage';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { format, startOfWeek, endOfWeek, addWeeks, subWeeks, isThisWeek } from 'date-fns';

export default function WeekView() {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  //const [entries, setEntries] = useState<DayEntry[]>([]);

  const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
  const isCurrentWeek = isThisWeek(weekStart, { weekStartsOn: 1 });

  const entries : DayEntry[] = useMemo(() => {
    const from = format(weekStart, 'yyyy-MM-dd');
    const to = format(weekEnd, 'yyyy-MM-dd');
    return getEntriesInRange(from, to);
  }, [weekStart, weekEnd]);

  const goToPrevWeek = () => setWeekStart(subWeeks(weekStart, 1));
  const goToNextWeek = () => {
    const next = addWeeks(weekStart, 1);
    if (next <= new Date()) {
      setWeekStart(next);
    }
  };

  const weekLabel = `${format(weekStart, 'MMM d')} - ${format(weekEnd, 'MMM d, yyyy')}`;

  return (
    <div className="min-h-screen bg-background pb-24">
      <Header title="Week Overview" subtitle={weekLabel} />
      
      <main className="max-w-lg mx-auto px-4 py-6 space-y-6">
        {/* Week Navigation */}
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="icon" onClick={goToPrevWeek}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <Button 
            variant={isCurrentWeek ? 'default' : 'secondary'} 
            size="sm"
            onClick={() => setWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))}
            disabled={isCurrentWeek}
          >
            {isCurrentWeek ? 'This Week' : 'Current Week'}
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={goToNextWeek}
            disabled={isCurrentWeek}
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>

        {/* Stats */}
        {entries.length > 0 ? (
          <WeekStats entries={entries} />
        ) : (
          <div className="glass-card p-8 text-center">
            <p className="text-muted-foreground">No entries for this week yet.</p>
            <p className="text-sm text-muted-foreground/60 mt-1">
              Start logging your sleep and activities!
            </p>
          </div>
        )}
      </main>

      <Navigation />
    </div>
  );
}
