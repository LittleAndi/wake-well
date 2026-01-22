import { DayEntry } from '@/types/sleep';
import { calculateDuration, formatDuration } from '@/lib/storage';
import { Moon, Zap, Brain, TrendingUp, Calendar } from 'lucide-react';

interface WeekStatsProps {
  entries: DayEntry[];
}

export function WeekStats({ entries }: WeekStatsProps) {
  const stats = entries.map(entry => {
    const totalSleep = entry.sleepEpisodes.reduce((sum, ep) => {
      return sum + calculateDuration(ep.startAt, ep.endAt);
    }, 0);

    const avgAlertness = entry.wakeBlocks.length > 0
      ? entry.wakeBlocks.reduce((sum, b) => sum + b.alertness, 0) / entry.wakeBlocks.length
      : null;

    const avgClarity = entry.wakeBlocks.length > 0
      ? entry.wakeBlocks.reduce((sum, b) => sum + b.mentalClarity, 0) / entry.wakeBlocks.length
      : null;

    return {
      date: entry.date,
      totalSleep,
      avgAlertness,
      avgClarity,
      quality: entry.overallDayQuality,
    };
  });

  const avgSleep = stats.reduce((sum, s) => sum + s.totalSleep, 0) / stats.length;
  const avgAlertness = stats.filter(s => s.avgAlertness !== null).reduce((sum, s) => sum + (s.avgAlertness || 0), 0) / stats.filter(s => s.avgAlertness !== null).length;
  const avgClarity = stats.filter(s => s.avgClarity !== null).reduce((sum, s) => sum + (s.avgClarity || 0), 0) / stats.filter(s => s.avgClarity !== null).length;

  const formatDay = (date: string) => {
    return new Date(date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' });
  };

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="stat-card">
          <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
            <Moon className="h-4 w-4" />
            Avg Sleep
          </div>
          <p className="text-2xl font-display font-bold">
            {isNaN(avgSleep) ? '-' : formatDuration(Math.round(avgSleep))}
          </p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
            <Zap className="h-4 w-4" />
            Avg Alert
          </div>
          <p className="text-2xl font-display font-bold">
            {isNaN(avgAlertness) ? '-' : avgAlertness.toFixed(1)}
          </p>
        </div>
        <div className="stat-card">
          <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
            <Brain className="h-4 w-4" />
            Avg Clarity
          </div>
          <p className="text-2xl font-display font-bold">
            {isNaN(avgClarity) ? '-' : avgClarity.toFixed(1)}
          </p>
        </div>
      </div>

      {/* Daily Breakdown */}
      <div className="glass-card p-4">
        <div className="flex items-center gap-2 mb-4">
          <Calendar className="h-5 w-5 text-primary" />
          <h3 className="font-display font-semibold">Daily Breakdown</h3>
        </div>
        
        <div className="space-y-3">
          {stats.map((day, i) => (
            <div 
              key={day.date} 
              className="flex items-center gap-4 p-3 rounded-lg bg-secondary/30 animate-fade-in"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div className="w-12 text-sm font-medium text-muted-foreground">
                {formatDay(day.date)}
              </div>
              
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Moon className="h-3 w-3" />
                  <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-sleep rounded-full transition-all duration-500"
                      style={{ width: `${Math.min((day.totalSleep / 600) * 100, 100)}%` }}
                    />
                  </div>
                  <span className="w-12 text-right">{formatDuration(day.totalSleep)}</span>
                </div>
                
                {day.avgAlertness !== null && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Zap className="h-3 w-3" />
                    <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-alert-mid rounded-full transition-all duration-500"
                        style={{ width: `${(day.avgAlertness / 10) * 100}%` }}
                      />
                    </div>
                    <span className="w-12 text-right">{day.avgAlertness.toFixed(1)}</span>
                  </div>
                )}
              </div>

              {day.quality && (
                <div className="flex items-center gap-1 text-sm">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  <span className="font-medium">{day.quality}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
