import { scaleStyle } from '@/lib/scale';
import { useDark } from '@/lib/useDark';

interface ScaleProps {
  label: string;
  value?: number;
  onPick: (value: number) => void;
  low: string;
  high: string;
}

/** Ten buttons, 1 to 10. Nothing is chosen until someone chooses. */
export const Scale = ({ label, value, onPick, low, high }: ScaleProps) => {
  const dark = useDark();
  return (
    <div role="group" aria-label={`${label}, 1 ${low} to 10 ${high}`}>
      <div className="scale">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
          <button key={v} type="button" style={scaleStyle(v, dark)} aria-pressed={v === value} onClick={() => onPick(v)}>
            {v}
          </button>
        ))}
      </div>
      <div className="ends" aria-hidden="true">
        <small>1 {low}</small>
        <small>10 {high}</small>
      </div>
    </div>
  );
};
