import { dateLocale, labels, t } from './i18n';

const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});
export const formatIdr = (value) => (value === null ? null : rupiah.format(Number(value)));
const format = (options) => (value) =>
  new Intl.DateTimeFormat(dateLocale(), { timeZone: 'UTC', ...options }).format(new Date(value));
const day = format({ day: 'numeric', month: 'short', year: 'numeric' });
export const formatDate = (value) => (value ? day(value) : null);
export const catalogLabel = (number) => `CA-${String(number).padStart(4, '0')}`;

export const CONDITION_LABELS = labels({
  MINT: 'Mint',
  NEAR_MINT: 'Near mint',
  GOOD: 'Good',
  FAIR: 'Fair',
  POOR: 'Poor',
  UNSPECIFIED: 'Not graded',
});
export const ACTIVITY_LABELS = labels({ GROUP: 'Group', UNIT: 'Unit', SOLO: 'Solo' });
export const CONFIDENCE_LABELS = labels({ GOOD: 'Good confidence', LOW: 'Low confidence', STALE: 'Stale' });

const plain = new Intl.NumberFormat('en-US', { maximumFractionDigits: 8 });

// "KRW 15,000 at 11.5": what was actually charged, and the rate used.
export const formatOriginal = ({ amount, currency, fxRate }) =>
  t('{currency} {amount} at {rate}', {
    currency,
    amount: plain.format(Number(amount)),
    rate: plain.format(Number(fxRate)),
  });

// "11.50000000" shows as "11.5" in inputs.
export const trimDecimal = (value) =>
  value?.includes('.') ? value.replace(/\.?0+$/, '') : (value ?? '');

export const todayDate = () => new Intl.DateTimeFormat('en-CA').format(new Date());

export const WISH_STATUS_LABELS = labels({
  WANTED: 'Wanted',
  SEARCHING: 'Searching',
  ORDERED: 'Ordered',
  ACQUIRED: 'Acquired',
  DROPPED: 'Dropped',
});

const month = format({ month: 'short', year: 'numeric' });
export const formatShortDate = format({ day: 'numeric', month: 'short', year: '2-digit' });
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

export const formatMonth = (value) => month(`${value}-01`);
// A non-breaking space keeps chart axis labels on one line.
export const formatIdrShort = (value) => `Rp\u00a0${compact.format(Number(value))}`;
