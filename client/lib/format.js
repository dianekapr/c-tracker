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
