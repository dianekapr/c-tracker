'use client';

import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import { formatDate, formatIdr, formatIdrShort, formatMonth } from '@/lib/format';

const SALE = 'var(--color-chart-sale)';
const LISTING = 'var(--color-chart-listing)';
const DAY = 86_400_000;
const tick = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' });

// Sales are filled, listings hollow, so colour is never the only difference.
const SaleDot = ({ cx, cy }) => <circle cx={cx} cy={cy} r={5} fill={SALE} stroke="var(--color-surface)" strokeWidth={2} />;
const ListingDot = ({ cx, cy }) => <circle cx={cx} cy={cy} r={4.5} fill="var(--color-surface)" stroke={LISTING} strokeWidth={2} />;
const MedianMark = ({ cx, cy }) => <rect x={cx - 8} y={cy - 1.5} width={16} height={3} rx={1.5} fill={SALE} />;

function Tip({ active, payload }) {
  const point = active && payload?.[0]?.payload;
  if (!point) return null;
  return (
    <div className="rounded-input border border-line bg-surface px-3 py-2 text-sm shadow-card">
      <p className="font-display font-semibold">{formatIdr(point.y)}</p>
      <p className="text-muted-ink">
        {point.month
          ? `Median sale, ${formatMonth(point.month)}`
          : `${point.type === 'SALE' ? 'Sold' : 'Asking'} · ${formatDate(point.observedOn)} · ${point.source}`}
      </p>
    </div>
  );
}

const Key = ({ children, label }) => (
  <li className="flex items-center gap-1.5">
    <svg width="18" height="12" aria-hidden="true">
      {children}
    </svg>
    {label}
  </li>
);

export default function PriceHistoryChart({ points, months }) {
  const dots = points.map((p) => ({ ...p, x: Date.parse(p.observedOn), y: Number(p.amountIdr) }));
  const sales = dots.filter((p) => p.type === 'SALE');
  const listings = dots.filter((p) => p.type === 'LISTING');
  const medians = months
    .filter((m) => m.type === 'SALE')
    .map((m) => {
      // Centred on that month's sales, so the mark sits with the dots it summarises.
      const days = sales.filter((p) => p.observedOn.startsWith(m.month)).map((p) => p.x);
      const x = days.reduce((total, value) => total + value, 0) / days.length;
      return { month: m.month, x, y: Number(m.medianIdr) };
    })
    .sort((a, b) => a.x - b.x);

  return (
    <figure>
      <ul className="mb-2 flex flex-wrap gap-4 text-xs">
        {sales.length > 0 && (
          <>
            <Key label="Completed sale">
              <SaleDot cx={9} cy={6} />
            </Key>
            <Key label="Monthly median sale">
              <MedianMark cx={9} cy={6} />
            </Key>
          </>
        )}
        {listings.length > 0 && (
          <Key label="Listing (asking price)">
            <ListingDot cx={9} cy={6} />
          </Key>
        )}
      </ul>
      <div className="h-64" role="img" aria-label="Price history. The monthly table below gives the figures.">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid stroke="var(--color-line)" vertical={false} />
            <XAxis
              type="number"
              dataKey="x"
              domain={[(min) => min - 5 * DAY, (max) => max + 5 * DAY]}
              tickFormatter={(value) => tick.format(value)}
              tick={{ fill: 'var(--color-muted-ink)', fontSize: 12 }}
              stroke="var(--color-line-strong)"
              minTickGap={24}
            />
            <YAxis
              type="number"
              dataKey="y"
              domain={[0, 'auto']}
              tickFormatter={formatIdrShort}
              tick={{ fill: 'var(--color-muted-ink)', fontSize: 12 }}
              axisLine={false}
              tickLine={false}
              width={64}
            />
            <Tooltip content={<Tip />} cursor={false} isAnimationActive={false} />
            <Scatter data={medians} line={{ stroke: SALE, strokeWidth: 2 }} shape={<MedianMark />} isAnimationActive={false} />
            <Scatter data={listings} shape={<ListingDot />} isAnimationActive={false} />
            <Scatter data={sales} shape={<SaleDot />} isAnimationActive={false} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
