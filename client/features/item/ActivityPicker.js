import { ACTIVITY_LABELS } from '@/lib/format';

const HINTS = {
  GROUP: 'From the group’s own releases and events.',
  UNIT: 'From a sub-unit of the group.',
  SOLO: 'From one member’s solo work.',
};

// Which activity a piece comes from.
export default function ActivityPicker({ value, onChange, className = '' }) {
  return (
    <fieldset className={className}>
      <legend className="mb-1 text-sm font-semibold">Activity</legend>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex gap-1 rounded-full bg-sky p-1">
          {Object.entries(ACTIVITY_LABELS).map(([option, text]) => (
            <label
              key={option}
              className="cursor-pointer rounded-full px-4 py-1.5 text-sm font-bold has-checked:bg-sun has-focus-visible:outline-2 has-focus-visible:outline-navy"
            >
              <input
                type="radio"
                name="activity"
                className="sr-only"
                checked={value === option}
                onChange={() => onChange(option)}
              />
              {text}
            </label>
          ))}
        </div>
        <span className="text-xs text-muted-ink">{HINTS[value]}</span>
      </div>
    </fieldset>
  );
}
