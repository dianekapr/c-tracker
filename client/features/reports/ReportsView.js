'use client';

import Select from '@/components/ui/Select';
import SectionHeading from '@/components/ui/SectionHeading';
import PageHeader from '@/components/ui/PageHeader';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import Breakdown from '@/components/ui/Breakdown';
import Delta from '@/components/ui/Delta';
import EmptyState from '@/components/ui/EmptyState';
import ItemList from '@/components/ui/ItemList';
import { useApi } from '@/hooks/useApi';
import { formatIdr, formatMonth } from '@/lib/format';
import { BUTTON, PANEL } from '@/lib/styles';

const loading = () => <div className="h-64 animate-pulse rounded-xl bg-sky" />;
const SpendingChart = dynamic(() => import('./ReportCharts').then((m) => m.SpendingChart), { ssr: false, loading });
const ValueChart = dynamic(() => import('./ReportCharts').then((m) => m.ValueChart), { ssr: false, loading });

function Figures({ headings, rows }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-semibold text-navy">Show the figures</summary>
      <div className="overflow-x-auto">
        <table className="mt-2 w-full text-right tabular-nums">
          <thead>
            <tr className="border-b border-line-strong text-xs text-muted-ink">
              {headings.map((heading, i) => (
                <th key={heading} scope="col" className={`py-1.5 pl-3 ${i ? '' : '!pl-0 text-left'}`}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([month, ...cells]) => (
              <tr key={month} className="border-b border-dashed border-line">
                <th scope="row" className="py-1.5 text-left font-semibold">
                  {formatMonth(month)}
                </th>
                {cells.map((cell, i) => (
                  <td key={headings[i + 1]} className="pl-3">
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

const movers = (rows) =>
  rows.map((row) => ({
    key: row.id,
    itemId: row.id,
    name: row.name,
    note: `${formatMonth(row.since)} to ${formatMonth(row.until)}`,
    figure: <Delta amount={row.changeIdr} percent={row.changePercent} />,
  }));

export default function ReportsView() {
  const [months, setMonths] = useState('12');
  const categories = useApi('/categories');
  const { data, error, reload, loading: busy } = useApi(`/reports?months=${months}`);

  return (
    <>
      <PageHeader label="Looking back · Ledger" title="Reports" note="Spending, value and what has moved.">
        <Select
          label="Period"
          hideLabel
          className="w-48"
          value={months}
          onChange={setMonths}
          options={[['6', 'Last 6 months'], ['12', 'Last 12 months'], ['24', 'Last 24 months']]}
        />
      </PageHeader>

      {error ? (
        <EmptyState title="The reports would not open" line={error}>
          <button type="button" className={BUTTON.primary} onClick={reload}>
            Try again
          </button>
        </EmptyState>
      ) : !data ? (
        <div className="h-96 animate-pulse rounded-card bg-surface" role="status" aria-label="Loading" />
      ) : (
        <div className={`space-y-6 transition-opacity ${busy ? 'opacity-60' : ''}`} aria-busy={busy}>
          <section className={`${PANEL} border-t-[6px] !border-t-teal`} aria-labelledby="spending-heading">
            <SectionHeading id="spending-heading" title="Spending" note="Fig. 01" />
            {data.spending.some((row) => row.purchases) ? (
              <>
                <SpendingChart rows={data.spending} />
                <Figures
                  headings={['Month', 'Purchases', 'Spent']}
                  rows={data.spending.map((r) => [r.month, r.purchases, formatIdr(r.amountIdr)])}
                />
              </>
            ) : (
              <p className="font-accent italic">No purchases recorded in this period.</p>
            )}
          </section>

          <section className={`${PANEL} border-t-[6px] !border-t-ocean`} aria-labelledby="value-heading">
            <SectionHeading id="value-heading" title="Value over time" note="Fig. 02" className="!mb-2" />
            <p className="mb-3 text-sm text-muted-ink">
              At each month end: pieces bought by then that had enough recent sales. The number of
              pieces can change from month to month.
              {data.withoutPurchase > 0 &&
                ` ${data.withoutPurchase} with no purchase date ${data.withoutPurchase === 1 ? 'is' : 'are'} left out.`}
            </p>
            {data.valueHistory.some((row) => row.valueIdr !== null) ? (
              <>
                <ValueChart rows={data.valueHistory} />
                <Figures
                  headings={['Month', 'Pieces valued', 'Value', 'Paid']}
                  rows={data.valueHistory.map((r) => [
                    r.month,
                    `${r.valued} of ${r.items}`,
                    formatIdr(r.valueIdr) ?? '—',
                    formatIdr(r.paidIdr) ?? '—',
                  ])}
                />
              </>
            ) : (
              <p className="font-accent italic">
                Needs items with both a purchase and completed sales.
              </p>
            )}
          </section>

          <div className="grid gap-6 md:grid-cols-2 [&>*]:min-w-0">
            <div className={`${PANEL} border-t-[6px] !border-t-teal`}>
              <ItemList title="Biggest rises" note="Fig. 03" empty="Needs sales in two different months." rows={movers(data.increases)} />
            </div>
            <div className={`${PANEL} border-t-[6px] !border-t-coral`}>
              <ItemList title="Biggest falls" note="Fig. 04" empty="No falls in this period." rows={movers(data.decreases)} />
            </div>
            <div className={`${PANEL} border-t-[6px] !border-t-sun`}>
              <Breakdown
                title="By category"
                note="Fig. 05"
                rows={data.categories}
                slugs={Object.fromEntries((categories.data ?? []).map((c) => [c.name, c.slug]))}
              />
              {!data.categories.length && <p className="font-accent text-sm italic">Nothing on file yet.</p>}
            </div>
            <div className={`${PANEL} border-t-[6px] !border-t-ocean`}>
              <Breakdown title="By group" note="Fig. 06" rows={data.groups} />
              {!data.groups.length && <p className="font-accent text-sm italic">Nothing on file yet.</p>}
            </div>
            <div className={`${PANEL} border-t-[6px] !border-t-coral md:col-span-2`}>
              <ItemList
                title="Most valuable"
                note="Fig. 07"
                empty="No estimates yet."
                rows={data.mostValuable.map((item) => ({
                  key: item.id,
                  itemId: item.id,
                  name: item.name,
                  note: item.group.name,
                  figure: <span className="font-display font-semibold">{formatIdr(item.valuation.valueIdr)}</span>,
                }))}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
