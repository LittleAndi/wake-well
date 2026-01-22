import { useState } from 'react';
import { DayEntry, EnergyProfile } from '@/types/sleep';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { RatingSlider } from './RatingSlider';
import { TimeInput } from './TimeInput';
import { Star, TrendingUp, TrendingDown, Activity, Save } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DaySummaryProps {
  entry: DayEntry;
  onSave: (updates: Partial<DayEntry>) => void;
}

export function DaySummary({ entry, onSave }: DaySummaryProps) {
  const [quality, setQuality] = useState(entry.overallDayQuality || 5);
  const [energyProfile, setEnergyProfile] = useState<EnergyProfile | undefined>(entry.energyProfile);
  const [peakStart, setPeakStart] = useState(entry.peak?.startAt?.split('T')[1]?.slice(0, 5) || '');
  const [peakEnd, setPeakEnd] = useState(entry.peak?.endAt?.split('T')[1]?.slice(0, 5) || '');
  const [peakNote, setPeakNote] = useState(entry.peak?.note || '');
  const [dipStart, setDipStart] = useState(entry.dip?.startAt?.split('T')[1]?.slice(0, 5) || '');
  const [dipEnd, setDipEnd] = useState(entry.dip?.endAt?.split('T')[1]?.slice(0, 5) || '');
  const [dipNote, setDipNote] = useState(entry.dip?.note || '');
  const [comment, setComment] = useState(entry.freeComment || '');

  const handleSave = () => {
    const updates: Partial<DayEntry> = {
      overallDayQuality: quality,
      energyProfile,
      freeComment: comment || undefined,
    };

    if (peakStart && peakEnd) {
      updates.peak = {
        startAt: new Date(entry.date + 'T' + peakStart + ':00').toISOString(),
        endAt: new Date(entry.date + 'T' + peakEnd + ':00').toISOString(),
        note: peakNote || undefined,
      };
    }

    if (dipStart && dipEnd) {
      updates.dip = {
        startAt: new Date(entry.date + 'T' + dipStart + ':00').toISOString(),
        endAt: new Date(entry.date + 'T' + dipEnd + ':00').toISOString(),
        note: dipNote || undefined,
      };
    }

    onSave(updates);
  };

  return (
    <div className="glass-card p-5 space-y-6">
      <div className="flex items-center gap-2">
        <Star className="h-5 w-5 text-primary" />
        <h3 className="font-display font-semibold text-lg">Day Summary</h3>
      </div>

      <RatingSlider
        value={quality}
        onChange={setQuality}
        label="Overall Day Quality"
        icon={<Star className="h-4 w-4" />}
        color="mood"
      />

      <div className="space-y-2">
        <Label className="text-sm text-muted-foreground flex items-center gap-2">
          <Activity className="h-4 w-4" />
          Energy Profile
        </Label>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={energyProfile === 'even' ? 'default' : 'secondary'}
            onClick={() => setEnergyProfile('even')}
            className={cn('flex-1', energyProfile === 'even' && 'glow-effect')}
          >
            Even & Stable
          </Button>
          <Button
            type="button"
            variant={energyProfile === 'spiky' ? 'default' : 'secondary'}
            onClick={() => setEnergyProfile('spiky')}
            className={cn('flex-1', energyProfile === 'spiky' && 'glow-effect')}
          >
            Spiky & Variable
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        <Label className="text-sm text-muted-foreground flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-alert-high" />
          Peak Period (optional)
        </Label>
        <div className="grid grid-cols-2 gap-3">
          <TimeInput id="peak-start" label="Start" value={peakStart} onChange={setPeakStart} />
          <TimeInput id="peak-end" label="End" value={peakEnd} onChange={setPeakEnd} />
        </div>
        <Textarea
          placeholder="What made this your peak?"
          value={peakNote}
          onChange={(e) => setPeakNote(e.target.value)}
          className="bg-secondary/50 border-border/50 min-h-[60px] resize-none"
        />
      </div>

      <div className="space-y-3">
        <Label className="text-sm text-muted-foreground flex items-center gap-2">
          <TrendingDown className="h-4 w-4 text-alert-low" />
          Dip Period (optional)
        </Label>
        <div className="grid grid-cols-2 gap-3">
          <TimeInput id="dip-start" label="Start" value={dipStart} onChange={setDipStart} />
          <TimeInput id="dip-end" label="End" value={dipEnd} onChange={setDipEnd} />
        </div>
        <Textarea
          placeholder="What caused this dip?"
          value={dipNote}
          onChange={(e) => setDipNote(e.target.value)}
          className="bg-secondary/50 border-border/50 min-h-[60px] resize-none"
        />
      </div>

      <div className="space-y-2">
        <Label className="text-sm text-muted-foreground">
          Reflections & Notes
        </Label>
        <Textarea
          placeholder="Any observations about today's energy patterns..."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="bg-secondary/50 border-border/50 min-h-[80px] resize-none"
        />
      </div>

      <Button onClick={handleSave} className="w-full gap-2 glow-effect">
        <Save className="h-4 w-4" />
        Save Summary
      </Button>
    </div>
  );
}
