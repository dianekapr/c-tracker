'use client';

import Select from '@/components/ui/Select';
import SectionHeading from '@/components/ui/SectionHeading';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { useApi } from '@/hooks/useApi';
import { formatIdr, formatMonth } from '@/lib/format';
import { PANEL } from '@/lib/styles';
import { t } from '@/lib/i18n';

// The chart library is only downloaded when there is something to draw.
const Chart = dynamic(() => import('./PriceHistoryChart'), {
  ssr: false,
  loading: () => <div className="h-64 animate-pulse rounded-xl bg-sky" />,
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
    <Select
      label={label}
      hideLabel
      value={filters[key]}
      options={options}
      onChange={(value) => setFilters((f) => ({ ...f, [key]: value }))}
    />
  );

  return (
    <section className={PANEL} aria-labelledby="history-heading">
      <SectionHeading id="history-heading" title={t('Price history')} />
      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        {select('period', t('Period'), Object.entries(PERIODS)
          .sort(([a], [b]) => Number(a) - Number(b))
          .map(([value, text]) => [value, t(text)]))}
        {select('type', t('Type'), [['', t('Sold and on sale')], ['SALE', t('Sold only')], ['LISTING', t('On sale only')]])}
        {select('source', t('Source'), [['', t('All sources')], ...(data?.sources ?? []).map((s) => [s, s])])}
      </div>

      {error ? (
        <p role="alert" className="text-sm">
          {error}{' '}
          <button type="button" className="font-semibold underline" onClick={reload}>
            {t('Try again')}
          </button>
        </p>
      ) : !data ? (
        <div className="h-64 animate-pulse rounded-xl bg-sky" role="status" aria-label={t('Loading')} />
      ) : !data.points.length ? (
        <p className="py-6 text-center ">
          {filtered ? t('No prices match those filters.') : t('No prices recorded yet, so there is nothing to plot.')}
        </p>
      ) : (
        <>
          <Chart points={data.points} months={data.months} />
          <p className="mb-1 mt-4 text-xs text-muted-ink">
            {t('By month. The same link seen more than once in a month is counted once.')}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[32rem] text-right text-sm">
              <caption className="sr-only">{t('Monthly price figures')}</caption>
              <thead>
                <tr className="border-b border-line-strong text-xs text-muted-ink">
                  {[t('Month'), t('Type'), t('Count'), t('Average'), t('Median'), t('Lowest'), t('Highest')].map((title, i) => (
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
                    <td className="text-left">{row.type === 'SALE' ? t('Sold') : t('On sale')}</td>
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
