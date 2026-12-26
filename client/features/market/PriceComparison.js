import { formatIdr } from '@/lib/format';

// How one average sits against what was paid.
function difference(costIdr, averageIdr) {
  if (costIdr === null) return 'No purchase recorded to compare.';
  const gap = Math.round(Number(costIdr) - Number(averageIdr));
  if (!gap) return 'The same as you paid.';
  return `You paid ${formatIdr(Math.abs(gap))} ${gap < 0 ? 'less' : 'more'}.`;
}

// What was paid against the average of the prices recorded here. Sales and
// asking prices stay apart; only sales count towards the estimated value.
export default function PriceComparison({ costIdr, sold, asking }) {
  if (!sold || !asking) return null;
  const rows = [
    ['Sold', sold, 'sale'],
    ['Asking', asking, 'listing'],
  ];

  return (
    <aside className="rounded-card bg-surface/60 p-4" aria-label="Paid compared with market prices">
      <h3 className="eyebrow text-ocean-ink">Against what you paid</h3>
      <dl className="mt-2 grid gap-4 sm:grid-cols-2">
        {rows.map(([label, { count, averageIdr }, noun]) => (
          <div key={label}>
            <dt className="text-sm font-semibold">{label}, on average</dt>
            <dd>
              {count ? (
                <>
                  <span className="font-display text-lg font-semibold">{formatIdr(averageIdr)}</span>
                  <span className="block text-sm">{difference(costIdr, averageIdr)}</span>
                  <span className="block text-xs text-muted-ink">
                    {count} {noun}
                    {count === 1 ? '' : 's'} in the last 90 days
                  </span>
                </>
              ) : (
                <span className="text-sm text-muted-ink">No {noun}s in the last 90 days.</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}
