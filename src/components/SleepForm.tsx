import { useState } from 'react';
import { SleepEpisode, SleepType } from '@/types/sleep';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { TimeInput } from './TimeInput';
import { generateId } from '@/lib/storage';
import { Moon, Sun, Plus, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SleepFormProps {
  dayEntryId: string;
  date: string;
  onSave: (episode: SleepEpisode) => void;
  onCancel: () => void;
  initialData?: Partial<SleepEpisode>;
}

// Helper to get current time as HH:MM
const getCurrentTime = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

// Helper to subtract hours from a time string
const subtractHours = (time: string, hours: number): string => {
  const [h, m] = time.split(':').map(Number);
  const totalMinutes = h * 60 + m - hours * 60;
  const adjustedMinutes = totalMinutes < 0 ? totalMinutes + 24 * 60 : totalMinutes;
  const newHours = Math.floor(adjustedMinutes / 60) % 24;
  const newMins = adjustedMinutes % 60;
  return `${String(newHours).padStart(2, '0')}:${String(newMins).padStart(2, '0')}`;
};

// Helper to add minutes to a time string
const addMinutes = (time: string, minutes: number): string => {
  const [h, m] = time.split(':').map(Number);
  const totalMinutes = h * 60 + m + minutes;
  const newHours = Math.floor(totalMinutes / 60) % 24;
  const newMins = totalMinutes % 60;
  return `${String(newHours).padStart(2, '0')}:${String(newMins).padStart(2, '0')}`;
};

export function SleepForm({ dayEntryId, date, onSave, onCancel, initialData }: SleepFormProps) {
  const defaultWakeTime = getCurrentTime();
  const defaultNightBedtime = subtractHours(defaultWakeTime, 6); // 6h before now
  const defaultNapStart = subtractHours(defaultWakeTime, 0); // now - 30min would be odd, use now
  const defaultNapEnd = addMinutes(defaultNapStart, 30); // 30 min nap

  const [type, setType] = useState<SleepType>(initialData?.type || 'night');
  const [bedtime, setBedtime] = useState(
    initialData?.startAt?.split('T')[1]?.slice(0, 5) || 
    (initialData?.type === 'nap' ? subtractHours(defaultWakeTime, 0.5) : defaultNightBedtime)
  );
  const [wakeTime, setWakeTime] = useState(
    initialData?.endAt?.split('T')[1]?.slice(0, 5) || 
    (initialData?.type === 'nap' ? defaultWakeTime : defaultWakeTime)
  );
  const [estimatedSleep, setEstimatedSleep] = useState<string>(
    initialData?.estimatedSleepMinutes ? String(Math.floor(initialData.estimatedSleepMinutes / 60)) : ''
  );
  const [awakenings, setAwakenings] = useState<string>(
    initialData?.awakeningsCount?.toString() || ''
  );
  const [notes, setNotes] = useState(initialData?.notes || '');

  // Update defaults when type changes
  const handleTypeChange = (newType: SleepType) => {
    setType(newType);
    if (!initialData?.id) {
      const now = getCurrentTime();
      if (newType === 'night') {
        setBedtime(subtractHours(now, 6));
        setWakeTime(now);
      } else {
        setBedtime(subtractHours(now, 0.5));
        setWakeTime(now);
      }
    }
  };

  const handleSave = () => {
    const bedDate = type === 'night' ? 
      new Date(date + 'T00:00:00').setDate(new Date(date).getDate() - 1) :
      new Date(date + 'T00:00:00');
    
    const startAt = new Date(bedDate);
    const [startHour, startMin] = bedtime.split(':').map(Number);
    startAt.setHours(startHour, startMin, 0, 0);
    
    const endAt = new Date(date + 'T00:00:00');
    const [endHour, endMin] = wakeTime.split(':').map(Number);
    endAt.setHours(endHour, endMin, 0, 0);

    // For naps, if end time is before start time, they're on the same day
    if (type === 'nap') {
      startAt.setTime(new Date(date + 'T00:00:00').getTime());
      startAt.setHours(startHour, startMin, 0, 0);
    }

    const timeInBedMinutes = Math.round((endAt.getTime() - startAt.getTime()) / (1000 * 60));

    const episode: SleepEpisode = {
      id: initialData?.id || generateId(),
      dayEntryId,
      type,
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
      timeInBedMinutes: timeInBedMinutes > 0 ? timeInBedMinutes : timeInBedMinutes + 24 * 60,
      estimatedSleepMinutes: estimatedSleep ? parseInt(estimatedSleep) * 60 : undefined,
      awakeningsCount: awakenings ? parseInt(awakenings) : undefined,
      notes: notes || undefined,
    };

    onSave(episode);
  };

  return (
    <div className="glass-card p-5 space-y-5 animate-slide-up">
      <div className="flex items-center justify-between">
        <h3 className="font-display font-semibold text-lg">
          {initialData?.id ? 'Edit' : 'Add'} Sleep
        </h3>
        <Button variant="ghost" size="icon" onClick={onCancel} className="h-8 w-8">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="flex gap-2">
        <Button
          type="button"
          variant={type === 'night' ? 'default' : 'secondary'}
          onClick={() => handleTypeChange('night')}
          className={cn('flex-1 gap-2', type === 'night' && 'glow-effect')}
        >
          <Moon className="h-4 w-4" />
          Night Sleep
        </Button>
        <Button
          type="button"
          variant={type === 'nap' ? 'default' : 'secondary'}
          onClick={() => handleTypeChange('nap')}
          className={cn('flex-1 gap-2', type === 'nap' && 'glow-effect')}
        >
          <Sun className="h-4 w-4" />
          Nap
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <TimeInput
          id="bedtime"
          label={type === 'night' ? 'Bedtime' : 'Nap Start'}
          value={bedtime}
          onChange={setBedtime}
        />
        <TimeInput
          id="waketime"
          label={type === 'night' ? 'Wake Time' : 'Nap End'}
          value={wakeTime}
          onChange={setWakeTime}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="estimated" className="text-sm text-muted-foreground">
            Est. Sleep (hours)
          </Label>
          <Input
            id="estimated"
            type="number"
            min="0"
            max="24"
            step="0.5"
            placeholder="Optional"
            value={estimatedSleep}
            onChange={(e) => setEstimatedSleep(e.target.value)}
            className="bg-secondary/50 border-border/50"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="awakenings" className="text-sm text-muted-foreground">
            Awakenings
          </Label>
          <Input
            id="awakenings"
            type="number"
            min="0"
            max="20"
            placeholder="Optional"
            value={awakenings}
            onChange={(e) => setAwakenings(e.target.value)}
            className="bg-secondary/50 border-border/50"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="notes" className="text-sm text-muted-foreground">
          Notes
        </Label>
        <Textarea
          id="notes"
          placeholder="Any observations about your sleep..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="bg-secondary/50 border-border/50 min-h-[80px] resize-none"
        />
      </div>

      <div className="flex gap-3">
        <Button variant="secondary" onClick={onCancel} className="flex-1">
          Cancel
        </Button>
        <Button onClick={handleSave} className="flex-1 gap-2 glow-effect">
          <Plus className="h-4 w-4" />
          Save
        </Button>
      </div>
    </div>
  );
}
