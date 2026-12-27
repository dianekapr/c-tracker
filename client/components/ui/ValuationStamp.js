import { CONFIDENCE_LABELS } from '@/lib/format';
import { t } from '@/lib/i18n';

const STYLES = {
  GOOD: 'bg-teal-soft text-teal-ink',
  LOW: 'bg-sun-soft text-ink',
  STALE: 'bg-surface/70 text-muted-ink',
};

export default function ValuationStamp({ confidence }) {
  return (
    <span
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        STYLES[confidence] ?? 'bg-surface/70 text-muted-ink'
      }`}
    >
      {CONFIDENCE_LABELS[confidence] ?? t('Not enough prices')}
    </span>
  );
}
