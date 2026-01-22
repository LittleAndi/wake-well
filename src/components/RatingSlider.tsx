import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';

interface RatingSliderProps {
  value: number;
  onChange: (value: number) => void;
  label: string;
  icon?: React.ReactNode;
  color?: 'alertness' | 'clarity' | 'energy' | 'mood';
}

const colorClasses = {
  alertness: {
    low: 'bg-alert-low',
    mid: 'bg-alert-mid',
    high: 'bg-alert-high',
  },
  clarity: {
    low: 'bg-alert-low',
    mid: 'bg-clarity/60',
    high: 'bg-clarity',
  },
  energy: {
    low: 'bg-alert-low',
    mid: 'bg-alert-mid',
    high: 'bg-alert-high',
  },
  mood: {
    low: 'bg-alert-low',
    mid: 'bg-primary/60',
    high: 'bg-primary',
  },
};

export function RatingSlider({ value, onChange, label, icon, color = 'alertness' }: RatingSliderProps) {
  const getColorClass = () => {
    const colors = colorClasses[color];
    if (value <= 3) return colors.low;
    if (value <= 6) return colors.mid;
    return colors.high;
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {icon}
          <span>{label}</span>
        </div>
        <span className={cn(
          'text-lg font-semibold tabular-nums transition-colors duration-200',
          value <= 3 && 'text-alert-low',
          value > 3 && value <= 6 && (color === 'clarity' ? 'text-clarity' : 'text-alert-mid'),
          value > 6 && (color === 'clarity' ? 'text-clarity' : 'text-alert-high'),
        )}>
          {value}
        </span>
      </div>
      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <div 
            className={cn('h-2 rounded-full transition-all duration-200', getColorClass())}
            style={{ width: `${(value / 10) * 100}%` }}
          />
        </div>
        <Slider
          value={[value]}
          onValueChange={([v]) => onChange(v)}
          min={1}
          max={10}
          step={1}
          className="relative"
        />
      </div>
      <div className="flex justify-between text-xs text-muted-foreground/50">
        <span>Low</span>
        <span>High</span>
      </div>
    </div>
  );
}
