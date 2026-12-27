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
import { t } from '@/lib/i18n';

const loading = () => <div className="h-64 animate-pulse rounded-xl bg-sky" />;
const SpendingChart = dynamic(() => import('./ReportCharts').then((m) => m.SpendingChart), { ssr: false, loading });
const ValueChart = dynamic(() => import('./ReportCharts').then((m) => m.ValueChart), { ssr: false, loading });

function Figures({ headings, rows }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-semibold text-navy">{t('Show the figures')}</summary>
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
    note: t('{since} to {until}', { since: formatMonth(row.since), until: formatMonth(row.until) }),
    figure: <Delta amount={row.changeIdr} percent={row.changePercent} />,
  }));

export default function ReportsView() {
  const [months, setMonths] = useState('12');
  const categories = useApi('/categories');
  const { data, error, reload, loading: busy } = useApi(`/reports?months=${months}`);

  return (
    <>
      <PageHeader title={t('Reports')}>
        <Select
          label={t('Period')}
          hideLabel
          className="w-48"
          value={months}
          onChange={setMonths}
          options={[['6', t('Last 6 months')], ['12', t('Last 12 months')], ['24', t('Last 24 months')]]}
        />
      </PageHeader>

      {error ? (
        <EmptyState title={t('The reports would not open')} line={error}>
          <button type="button" className={BUTTON.primary} onClick={reload}>
            {t('Try again')}
          </button>
        </EmptyState>
      ) : !data ? (
        <div className="h-96 animate-pulse rounded-card bg-surface" role="status" aria-label={t('Loading')} />
      ) : (
        <div className={`space-y-6 transition-opacity ${busy ? 'opacity-60' : ''}`} aria-busy={busy}>
          <section className={`${PANEL}`} aria-labelledby="spending-heading">
            <SectionHeading id="spending-heading" title={t('Spending')} />
            {data.spending.some((row) => row.purchases) ? (
              <>
                <SpendingChart rows={data.spending} />
                <Figures
                  headings={[t('Month'), t('Purchases'), t('Spent')]}
                  rows={data.spending.map((r) => [r.month, r.purchases, formatIdr(r.amountIdr)])}
                />
              </>
            ) : (
              <p>{t('No purchases recorded in this period.')}</p>
            )}
          </section>

          <section className={`${PANEL}`} aria-labelledby="value-heading">
            <SectionHeading id="value-heading" title={t('Value over time')} className="!mb-2" />
            <p className="mb-3 text-sm text-muted-ink">
              {t('Only pieces with recent prices count.')}
              {data.withoutPurchase > 0 &&
                ` ${t(
                  data.withoutPurchase === 1
                    ? '{count} with no purchase date is left out.'
                    : '{count} with no purchase date are left out.',
                  { count: data.withoutPurchase },
                )}`}
            </p>
            {data.valueHistory.some((row) => row.valueIdr !== null) ? (
              <>
                <ValueChart rows={data.valueHistory} />
                <Figures
                  headings={[t('Month'), t('Pieces valued'), t('Value'), t('Paid')]}
                  rows={data.valueHistory.map((r) => [
                    r.month,
                    t('{valued} of {items}', { valued: r.valued, items: r.items }),
                    formatIdr(r.valueIdr) ?? '—',
                    formatIdr(r.paidIdr) ?? '—',
                  ])}
                />
              </>
            ) : (
              <p>
                {t('Needs items with both a purchase and recorded prices.')}
              </p>
            )}
          </section>

          <div className="grid gap-6 md:grid-cols-2 [&>*]:min-w-0">
            <div className={`${PANEL}`}>
              <ItemList title={t('Biggest rises')} empty={t('Needs prices in two different months.')} rows={movers(data.increases)} />
            </div>
            <div className={`${PANEL}`}>
              <ItemList title={t('Biggest falls')} empty={t('No falls in this period.')} rows={movers(data.decreases)} />
            </div>
            <div className={`${PANEL}`}>
              <Breakdown
                title={t('By category')}
               
                rows={data.categories}
                slugs={Object.fromEntries((categories.data ?? []).map((c) => [c.name, c.slug]))}
              />
              {!data.categories.length && <p className="text-sm">{t('Nothing on file yet.')}</p>}
            </div>
            <div className={`${PANEL}`}>
              <Breakdown title={t('By group')} rows={data.groups} />
              {!data.groups.length && <p className="text-sm">{t('Nothing on file yet.')}</p>}
            </div>
            <div className={`${PANEL} md:col-span-2`}>
              <ItemList
                title={t('Most valuable')}
               
                empty={t('No estimates yet.')}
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
