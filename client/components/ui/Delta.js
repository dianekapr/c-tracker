import { formatIdr } from '@/lib/format';

// Sign, arrow and colour together, so direction never depends on colour.
export default function Delta({ amount, percent, className = '' }) {
  const value = Number(amount);
  const [arrow, sign, tone] =
    value > 0 ? ['▲', '+', 'text-success-ink'] : value < 0 ? ['▼', '−', 'text-danger-ink'] : ['■', '', ''];
  return (
    <span className={`font-display font-semibold ${tone} ${className}`}>
      <span aria-hidden="true">{arrow} </span>
      {sign}
      {formatIdr(Math.abs(value))}
      {percent !== null && percent !== undefined && ` (${sign}${Math.abs(Number(percent))}%)`}
    </span>
  );
}
