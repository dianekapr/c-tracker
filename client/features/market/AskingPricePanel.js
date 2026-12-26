import { formatIdr } from '@/lib/format';

// Kept visibly apart from the estimated value.
export default function AskingPricePanel({ reference }) {
  if (!reference) return null;
  const { count, medianIdr, minIdr, maxIdr } = reference;

  return (
    <aside className="rounded-card border-2 border-dashed border-dusty bg-surface/60 p-4" aria-label="Asking prices">
      <h3 className="eyebrow text-dusty-ink">
        Asking prices: reference only, not counted
      </h3>
      {count ? (
        <p className="mt-1">
          <span className="font-display text-lg font-semibold">{formatIdr(medianIdr)}</span> median of{' '}
          {count} active {count === 1 ? 'listing' : 'listings'}
          {count > 1 && `, from ${formatIdr(minIdr)} to ${formatIdr(maxIdr)}`}
        </p>
      ) : (
        <p className="mt-1 text-sm">No active listings seen in the last 90 days.</p>
      )}
    </aside>
  );
}
