import { ACTIVITY_LABELS } from '@/lib/format';

const COLORS = { UNIT: 'bg-teal text-on-teal', SOLO: 'bg-sun text-on-sun' };

// Marks unit and solo pieces. Group activity is the norm and goes unmarked.
export default function ActivityTag({ activity, className = '' }) {
  if (!COLORS[activity]) return null;
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold ${COLORS[activity]} ${className}`}>
      {ACTIVITY_LABELS[activity]}
    </span>
  );
}
