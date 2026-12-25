import { CONFIDENCE_LABELS } from '@/lib/format';

const STYLES = {
  GOOD: 'border-success text-success-ink',
  LOW: 'border-butter text-ink',
  STALE: 'border-line-strong text-muted-ink',
};

export default function ValuationStamp({ confidence }) {
  return (
    <span
      className={`inline-block -rotate-2 rounded border-2 px-2 py-0.5 font-display text-[11px] font-semibold uppercase tracking-wider ${
        STYLES[confidence] ?? 'border-dashed border-line-strong text-muted-ink'
      }`}
    >
      {CONFIDENCE_LABELS[confidence] ?? 'Not enough sales'}
    </span>
  );
}
