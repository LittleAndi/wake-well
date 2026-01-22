import { useState, useEffect } from 'react';
import { DayEntry } from '@/types/sleep';
import { Header } from '@/components/Header';
import { Navigation } from '@/components/Navigation';
import { Timeline } from '@/components/Timeline';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { getDayEntry, formatDateForDisplay } from '@/lib/storage';
import { CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { format, addDays, subDays } from 'date-fns';
import { cn } from '@/lib/utils';

export default function TimelineView() {
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [entry, setEntry] = useState<DayEntry | null>(null);

  const dateString = format(selectedDate, 'yyyy-MM-dd');

  useEffect(() => {
    const existing = getDayEntry(dateString);
    setEntry(existing || null);
  }, [dateString]);

  const goToPrevDay = () => setSelectedDate(subDays(selectedDate, 1));
  const goToNextDay = () => {
    const next = addDays(selectedDate, 1);
    if (next <= new Date()) {
      setSelectedDate(next);
    }
  };

  const isToday = format(selectedDate, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');

  return (
    <div className="min-h-screen bg-background pb-24">
      <Header title="Timeline" subtitle="View your daily patterns" />
      
      <main className="max-w-lg mx-auto px-4 py-6 space-y-6">
        {/* Date Navigation */}
        <div className="flex items-center justify-between gap-4">
          <Button variant="ghost" size="icon" onClick={goToPrevDay}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="secondary" className="flex-1 gap-2">
                <CalendarIcon className="h-4 w-4" />
                {formatDateForDisplay(dateString)}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="center">
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={(date) => date && setSelectedDate(date)}
                disabled={(date) => date > new Date()}
                initialFocus
                className={cn("p-3 pointer-events-auto")}
              />
            </PopoverContent>
          </Popover>
          
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={goToNextDay}
            disabled={isToday}
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>

        {/* Timeline */}
        {entry ? (
          <>
            <Timeline entry={entry} />
            
            {/* Summary Info */}
            {(entry.overallDayQuality || entry.peak || entry.dip) && (
              <div className="glass-card p-4 space-y-3">
                {entry.overallDayQuality && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Day Quality</span>
                    <span className="font-semibold">{entry.overallDayQuality}/10</span>
                  </div>
                )}
                {entry.energyProfile && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Energy Profile</span>
                    <span className="font-semibold capitalize">{entry.energyProfile}</span>
                  </div>
                )}
                {entry.freeComment && (
                  <p className="text-sm text-muted-foreground pt-2 border-t border-border/50">
                    {entry.freeComment}
                  </p>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="glass-card p-8 text-center">
            <p className="text-muted-foreground">No entries for this day.</p>
            <p className="text-sm text-muted-foreground/60 mt-1">
              Go to Today to add sleep and wake blocks.
            </p>
          </div>
        )}
      </main>

      <Navigation />
    </div>
  );
}
