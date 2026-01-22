import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Clock } from 'lucide-react';

interface TimeInputProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  id: string;
}

export function TimeInput({ value, onChange, label, id }: TimeInputProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-sm text-muted-foreground flex items-center gap-2">
        <Clock className="h-3.5 w-3.5" />
        {label}
      </Label>
      <Input
        id={id}
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-secondary/50 border-border/50 focus:border-primary/50 [&::-webkit-calendar-picker-indicator]:invert"
        step="60"
      />
    </div>
  );
}
