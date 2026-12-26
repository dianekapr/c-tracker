import ArchiveLabel from '@/components/ui/ArchiveLabel';
import { formatIdr } from '@/lib/format';
import { PANEL } from '@/lib/styles';

// Positive when the average is above what was paid: a gain for the owner.
function gapOf(costIdr, reference) {
  if (costIdr === null || !reference?.count) return null;
  return Math.round(Number(reference.averageIdr) - Number(costIdr));
}

const TONES = {
  gain: ['text-success-ink', 'Profit: you paid less than the average.'],
  loss: ['text-danger-ink', 'Loss: you paid more than the average.'],
  even: ['text-navy', 'Break even: you paid the average.'],
};

function signed(gap) {
  const sign = gap > 0 ? '+' : gap < 0 ? '−' : '';
  return `${sign}${formatIdr(Math.abs(gap))}`;
}

// The difference between what was paid and the average of the recorded prices.
// Sales lead; asking prices stand in only while there is no sale.
export default function PriceComparison({ costIdr, sold, asking }) {
  if (!sold || !asking) return null;
  const fromSales = sold.count > 0;
  const reference = fromSales ? sold : asking;
  const gap = gapOf(costIdr, reference);
  const [tone, verdict] = TONES[gap > 0 ? 'gain' : gap < 0 ? 'loss' : 'even'];
  const noun = fromSales ? 'sale' : 'listing';
  const askingGap = fromSales ? gapOf(costIdr, asking) : null;
  const percent = gap !== null && Number(costIdr) ? Math.round((gap / Number(costIdr)) * 100) : null;

  return (
    <div className={`${PANEL} sm:col-span-2`}>
      <ArchiveLabel>Profit or loss</ArchiveLabel>
      {gap === null ? (
        <p className="text-sm text-muted-ink">
          {costIdr === null ? 'Add a purchase to see it.' : 'Record a price to see it.'}
        </p>
      ) : (
        <>
          <p className={`font-display text-3xl font-semibold ${tone}`}>
            {signed(gap)}
            {percent !== null && <span className="ml-2 text-lg">({percent > 0 ? '+' : ''}{percent}%)</span>}
          </p>
          <p className="text-sm font-semibold">{verdict}</p>
          <p className="text-sm text-muted-ink">
            Average {fromSales ? 'sold' : 'asking'} price {formatIdr(reference.averageIdr)}, from {reference.count}{' '}
            {noun}
            {reference.count === 1 ? '' : 's'} in the last 90 days.
            {!fromSales && ' No sales yet, so treat this as a rough guide.'}
          </p>
          {askingGap !== null && (
            <p className="mt-1 text-sm text-muted-ink">
              Against asking prices ({formatIdr(asking.averageIdr)}): {signed(askingGap)}
            </p>
          )}
        </>
      )}
    </div>
  );
}
