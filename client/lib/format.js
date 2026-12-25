const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});
const day = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

export const formatIdr = (value) => (value === null ? null : rupiah.format(Number(value)));
export const formatDate = (value) => (value ? day.format(new Date(value)) : null);
export const catalogLabel = (number) => `CA-${String(number).padStart(4, '0')}`;

export const CONDITION_LABELS = {
  MINT: 'Mint',
  NEAR_MINT: 'Near mint',
  GOOD: 'Good',
  FAIR: 'Fair',
  POOR: 'Poor',
  UNSPECIFIED: 'Not graded',
};
export const CONFIDENCE_LABELS = { GOOD: 'Good confidence', LOW: 'Low confidence', STALE: 'Stale' };

const plain = new Intl.NumberFormat('en-US', { maximumFractionDigits: 8 });

// "KRW 15,000 at 11.5": what was actually charged, and the rate used.
export const formatOriginal = ({ amount, currency, fxRate }) =>
  `${currency} ${plain.format(Number(amount))} at ${plain.format(Number(fxRate))}`;

// "11.50000000" shows as "11.5" in inputs.
export const trimDecimal = (value) =>
  value?.includes('.') ? value.replace(/\.?0+$/, '') : (value ?? '');

export const todayDate = () => new Intl.DateTimeFormat('en-CA').format(new Date());

export const WISH_STATUS_LABELS = {
  WANTED: 'Wanted',
  SEARCHING: 'Searching',
  ORDERED: 'Ordered',
  ACQUIRED: 'Acquired',
  DROPPED: 'Dropped',
};
