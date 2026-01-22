import { DayEntry, SleepEpisode, WakeBlock, ACTIVITY_CATEGORIES } from '@/types/sleep';
import { formatTime, formatDuration, calculateDuration } from '@/lib/storage';
import { cn } from '@/lib/utils';
import { Moon, Zap, Brain, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface TimelineProps {
  entry: DayEntry;
  onEditSleep?: (episode: SleepEpisode) => void;
  onDeleteSleep?: (id: string) => void;
  onEditBlock?: (block: WakeBlock) => void;
  onDeleteBlock?: (id: string) => void;
}

export function Timeline({ entry, onEditSleep, onDeleteSleep, onEditBlock, onDeleteBlock }: TimelineProps) {
  const allItems = [
    ...entry.sleepEpisodes.map(e => ({ ...e, itemType: 'sleep' as const })),
    ...entry.wakeBlocks.map(b => ({ ...b, itemType: 'wake' as const })),
  ].sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime());

  if (allItems.length === 0) {
    return (
      <div className="glass-card p-8 text-center">
        <p className="text-muted-foreground">No entries yet. Add sleep or wake blocks to see your timeline.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {allItems.map((item, index) => {
        const duration = calculateDuration(item.startAt, item.endAt);
        
        if (item.itemType === 'sleep') {
          const sleep = item as SleepEpisode & { itemType: 'sleep' };
          return (
            <div 
              key={sleep.id} 
              className="sleep-block p-4 animate-fade-in"
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-sleep-deep/50 flex items-center justify-center">
                    <Moon className="h-5 w-5 text-foreground" />
                  </div>
                  <div>
                    <p className="font-medium">
                      {sleep.type === 'night' ? 'Night Sleep' : 'Nap'}
                    </p>
                    <p className="text-sm text-foreground/70">
                      {formatTime(sleep.startAt)} - {formatTime(sleep.endAt)}
                    </p>
                  </div>
                </div>
                <div className="text-right flex items-start gap-2">
                  <div>
                    <p className="font-semibold">{formatDuration(duration)}</p>
                    {sleep.estimatedSleepMinutes && (
                      <p className="text-xs text-foreground/60">
                        ~{formatDuration(sleep.estimatedSleepMinutes)} actual
                      </p>
                    )}
                  </div>
                  {(onEditSleep || onDeleteSleep) && (
                    <div className="flex gap-1">
                      {onEditSleep && (
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-7 w-7 text-foreground/60 hover:text-foreground"
                          onClick={() => onEditSleep(sleep)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {onDeleteSleep && (
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-7 w-7 text-foreground/60 hover:text-destructive"
                          onClick={() => onDeleteSleep(sleep.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </div>
              {sleep.notes && (
                <p className="mt-2 text-sm text-foreground/70 pl-13">{sleep.notes}</p>
              )}
            </div>
          );
        }

        const block = item as WakeBlock & { itemType: 'wake' };
        const category = ACTIVITY_CATEGORIES.find(c => c.value === block.activityCategory);
        
        return (
          <div 
            key={block.id} 
            className="wake-block p-4 animate-fade-in"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center text-xl">
                  {category?.emoji || '📌'}
                </div>
                <div>
                  <p className="font-medium">
                    {category?.label || block.activityCategory}
                    {block.activityLabel && (
                      <span className="text-muted-foreground font-normal"> · {block.activityLabel}</span>
                    )}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {formatTime(block.startAt)} - {formatTime(block.endAt)}
                  </p>
                </div>
              </div>
              <div className="text-right flex items-start gap-2">
                <div>
                  <p className="font-semibold">{formatDuration(duration)}</p>
                </div>
                {(onEditBlock || onDeleteBlock) && (
                  <div className="flex gap-1">
                    {onEditBlock && (
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-7 w-7 text-muted-foreground hover:text-foreground"
                        onClick={() => onEditBlock(block)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    )}
                    {onDeleteBlock && (
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => onDeleteBlock(block.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="mt-3 flex gap-4 pl-13">
              <div className="flex items-center gap-2 text-sm">
                <Zap className={cn(
                  'h-4 w-4',
                  block.alertness <= 3 && 'text-alert-low',
                  block.alertness > 3 && block.alertness <= 6 && 'text-alert-mid',
                  block.alertness > 6 && 'text-alert-high',
                )} />
                <span className="text-muted-foreground">Alertness:</span>
                <span className="font-medium">{block.alertness}/10</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Brain className={cn(
                  'h-4 w-4',
                  block.mentalClarity <= 3 && 'text-alert-low',
                  block.mentalClarity > 3 && block.mentalClarity <= 6 && 'text-clarity/60',
                  block.mentalClarity > 6 && 'text-clarity',
                )} />
                <span className="text-muted-foreground">Clarity:</span>
                <span className="font-medium">{block.mentalClarity}/10</span>
              </div>
            </div>
            {block.notes && (
              <p className="mt-2 text-sm text-muted-foreground pl-13">{block.notes}</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
