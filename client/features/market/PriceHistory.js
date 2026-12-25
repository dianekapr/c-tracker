'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { formatIdr, formatMonth } from '@/lib/format';
import { INPUT, PANEL } from '@/lib/styles';

// The chart library is only downloaded when there is something to draw.
const Chart = dynamic(() => import('./PriceHistoryChart'), {
  ssr: false,
  loading: () => <div className="h-64 animate-pulse rounded-xl bg-line" />,
});

const PERIODS = { '': 'All time', 3: 'Last 3 months', 6: 'Last 6 months', 12: 'Last 12 months' };

function monthsAgo(count) {
  const date = new Date();
  date.setMonth(date.getMonth() - count);
  return new Intl.DateTimeFormat('en-CA').format(date);
}

// `version` changes when a price is added, edited or voided.
export default function PriceHistory({ itemId, version }) {
  const [filters, setFilters] = useState({ period: '', type: '', source: '' });
  const query = new URLSearchParams({
    ...(filters.period && { from: monthsAgo(Number(filters.period)) }),
    ...(filters.type && { type: filters.type }),
    ...(filters.source && { source: filters.source }),
    v: version,
  });
  const { data, error, reload } = useApi(`/items/${itemId}/price-stats?${query}`);
  const filtered = Object.values(filters).some(Boolean);

  const select = (key, label, options) => (
    <select
      aria-label={label}
      className={INPUT}
      value={filters[key]}
      onChange={(e) => setFilters((f) => ({ ...f, [key]: e.target.value }))}
    >
      {options.map(([value, text]) => (
        <option key={value} value={value}>
          {text}
        </option>
      ))}
    </select>
  );

  return (
    <section className={PANEL} aria-labelledby="history-heading">
      <h2 id="history-heading" className="mb-3 font-display text-xl font-semibold text-navy">
        Price history
      </h2>
      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        {select('period', 'Period', Object.entries(PERIODS).sort(([a], [b]) => Number(a) - Number(b)))}
        {select('type', 'Type', [['', 'Sales and listings'], ['SALE', 'Sales only'], ['LISTING', 'Listings only']])}
        {select('source', 'Source', [['', 'All sources'], ...(data?.sources ?? []).map((s) => [s, s])])}
      </div>

      {error ? (
        <p role="alert" className="text-sm">
          {error}{' '}
          <button type="button" className="font-semibold underline" onClick={reload}>
            Try again
          </button>
        </p>
      ) : !data ? (
        <div className="h-64 animate-pulse rounded-xl bg-line" role="status" aria-label="Loading" />
      ) : !data.points.length ? (
        <p className="py-6 text-center font-accent italic">
          {filtered ? 'No prices match those filters.' : 'No prices recorded yet, so there is nothing to plot.'}
        </p>
      ) : (
        <>
          <Chart points={data.points} months={data.months} />
          <p className="mb-1 mt-4 text-xs text-muted-ink">
            By month. A listing seen more than once in a month is counted once.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-right text-sm">
              <caption className="sr-only">Monthly price figures</caption>
              <thead>
                <tr className="border-b border-line-strong text-xs text-muted-ink">
                  {['Month', 'Type', 'Count', 'Average', 'Median', 'Lowest', 'Highest'].map((title, i) => (
                    <th key={title} scope="col" className={`py-1.5 font-semibold ${i < 2 ? 'text-left' : ''}`}>
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {data.months.map((row) => (
                  <tr key={`${row.month}${row.type}`} className="border-b border-dashed border-line">
                    <th scope="row" className="py-1.5 text-left font-semibold">
                      {formatMonth(row.month)}
                    </th>
                    <td className="text-left">{row.type === 'SALE' ? 'Sales' : 'Listings'}</td>
                    <td>{row.count}</td>
                    <td>{formatIdr(row.averageIdr)}</td>
                    <td className="font-semibold">{formatIdr(row.medianIdr)}</td>
                    <td>{formatIdr(row.minIdr)}</td>
                    <td>{formatIdr(row.maxIdr)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
