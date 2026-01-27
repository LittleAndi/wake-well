import { useState } from 'react';
import { WakeBlock, ActivityCategory, ACTIVITY_CATEGORIES } from '@/types/sleep';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { TimeInput } from './TimeInput';
import { RatingSlider } from './RatingSlider';
import { generateId } from '@/lib/storage';
import { Brain, Zap, Plus, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface WakeBlockFormProps {
  dayEntryId: string;
  date: string;
  onSave: (block: WakeBlock) => void;
  onCancel: () => void;
  initialData?: Partial<WakeBlock>;
  defaultStartTime?: string;
}

// Helper to get current time as HH:MM
const getCurrentTime = () => {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
};

// Helper to add hours to a time string
const addHours = (time: string, hours: number): string => {
  const [h, m] = time.split(':').map(Number);
  const totalMinutes = h * 60 + m + hours * 60;
  const newHours = Math.floor(totalMinutes / 60) % 24;
  const newMins = totalMinutes % 60;
  return `${String(newHours).padStart(2, '0')}:${String(newMins).padStart(2, '0')}`;
};

export function WakeBlockForm({ dayEntryId, date, onSave, onCancel, initialData, defaultStartTime }: WakeBlockFormProps) {
  const now = getCurrentTime();
  const defaultStart = initialData?.startAt?.split('T')[1]?.slice(0, 5) || defaultStartTime || now;
  const defaultEnd = initialData?.endAt?.split('T')[1]?.slice(0, 5) || addHours(defaultStart, 3);

  const [startTime, setStartTime] = useState(defaultStart);
  const [endTime, setEndTime] = useState(defaultEnd);
  const [category, setCategory] = useState<ActivityCategory>(initialData?.activityCategory || 'deep_work');
  const [activityLabel, setActivityLabel] = useState(initialData?.activityLabel || '');
  const [alertness, setAlertness] = useState(initialData?.alertness || 5);
  const [mentalClarity, setMentalClarity] = useState(initialData?.mentalClarity || 5);
  const [notes, setNotes] = useState(initialData?.notes || '');

  const handleSave = () => {
    const [startHour, startMin] = startTime.split(':').map(Number);
    const [endHour, endMin] = endTime.split(':').map(Number);
    
    const startAt = new Date(date + 'T00:00:00');
    const endAt = new Date(date + 'T00:00:00');
    
    // If end time is before start time, the block crosses midnight
    if (endHour < startHour || (endHour === startHour && endMin < startMin)) {
      endAt.setDate(endAt.getDate() + 1);
    }
    
    startAt.setHours(startHour, startMin, 0, 0);
    endAt.setHours(endHour, endMin, 0, 0);

    const block: WakeBlock = {
      id: initialData?.id || generateId(),
      dayEntryId,
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
      activityCategory: category,
      activityLabel: activityLabel || undefined,
      alertness,
      mentalClarity,
      notes: notes || undefined,
    };

    onSave(block);
  };

  return (
    <div className="glass-card p-5 space-y-5 animate-slide-up">
      <div className="flex items-center justify-between">
        <h3 className="font-display font-semibold text-lg">
          {initialData?.id ? 'Edit' : 'Add'} Wake Block
        </h3>
        <Button variant="ghost" size="icon" onClick={onCancel} className="h-8 w-8">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <TimeInput
          id="block-start"
          label="Start Time"
          value={startTime}
          onChange={setStartTime}
        />
        <TimeInput
          id="block-end"
          label="End Time"
          value={endTime}
          onChange={setEndTime}
        />
      </div>

      <div className="space-y-2">
        <Label className="text-sm text-muted-foreground">Activity</Label>
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {ACTIVITY_CATEGORIES.map((cat) => (
            <Button
              key={cat.value}
              type="button"
              variant={category === cat.value ? 'default' : 'secondary'}
              onClick={() => setCategory(cat.value)}
              className={cn(
                'flex flex-col h-auto py-2 px-2 gap-1 text-xs',
                category === cat.value && 'glow-effect'
              )}
            >
              <span className="text-lg">{cat.emoji}</span>
              <span className="truncate w-full text-center">{cat.label}</span>
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="activity-label" className="text-sm text-muted-foreground">
          Activity Label (optional)
        </Label>
        <Input
          id="activity-label"
          placeholder="e.g., 'Working on project X'"
          value={activityLabel}
          onChange={(e) => setActivityLabel(e.target.value)}
          className="bg-secondary/50 border-border/50"
        />
      </div>

      <div className="space-y-4">
        <RatingSlider
          value={alertness}
          onChange={setAlertness}
          label="Alertness"
          icon={<Zap className="h-4 w-4" />}
          color="alertness"
        />
        <RatingSlider
          value={mentalClarity}
          onChange={setMentalClarity}
          label="Mental Clarity"
          icon={<Brain className="h-4 w-4" />}
          color="clarity"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="block-notes" className="text-sm text-muted-foreground">
          Notes
        </Label>
        <Textarea
          id="block-notes"
          placeholder="How did this block feel?"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="bg-secondary/50 border-border/50 min-h-[60px] resize-none"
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
