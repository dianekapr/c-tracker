import ArchiveLabel from '@/components/ui/ArchiveLabel';
import { formatIdr } from '@/lib/format';
import { PANEL } from '@/lib/styles';
import { t } from '@/lib/i18n';

const TONES = {
  gain: ['text-success-ink', 'Profit: you paid less than the estimated value.'],
  loss: ['text-danger-ink', 'Loss: you paid more than the estimated value.'],
  even: ['text-navy', 'Break even: you paid the estimated value.'],
};

function signed(gap) {
  const sign = gap > 0 ? '+' : gap < 0 ? '−' : '';
  return `${sign}${formatIdr(Math.abs(gap))}`;
}

// The estimated value against what was paid: the same figures the dashboard uses.
export default function PriceComparison({ costIdr, valueIdr }) {
  const gap = costIdr === null || valueIdr === null ? null : Math.round(Number(valueIdr) - Number(costIdr));
  const [tone, verdict] = TONES[gap > 0 ? 'gain' : gap < 0 ? 'loss' : 'even'];
  const percent = gap !== null && Number(costIdr) ? Math.round((gap / Number(costIdr)) * 100) : null;

  return (
    <div className={`${PANEL} sm:col-span-2`}>
      <ArchiveLabel>{t('Profit or loss')}</ArchiveLabel>
      {gap === null ? (
        <p className="text-sm text-muted-ink">
          {costIdr === null ? t('Add a purchase to see it.') : t('Record a recent price to see it.')}
        </p>
      ) : (
        <>
          <p className={`font-display text-3xl font-semibold ${tone}`}>
            {signed(gap)}
            {percent !== null && <span className="ml-2 text-lg">({percent > 0 ? '+' : ''}{percent}%)</span>}
          </p>
          <p className="text-sm font-semibold">{t(verdict)}</p>
        </>
      )}
    </div>
  );
}
