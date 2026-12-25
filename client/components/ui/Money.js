import { formatIdr, formatOriginal } from '@/lib/format';

// Rupiah first; the original amount and rate underneath when it was not rupiah.
export default function Money({ value, className = '' }) {
  return (
    <span className={`inline-block ${className}`}>
      <span className="font-display font-semibold">{formatIdr(value.amountIdr)}</span>
      {value.currency !== 'IDR' && (
        <span className="block text-xs text-muted-ink">{formatOriginal(value)}</span>
      )}
    </span>
  );
}
