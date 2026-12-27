'use client';

import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatIdr, formatIdrShort, formatMonth } from '@/lib/format';
import { t } from '@/lib/i18n';

const axis = { tick: { fill: 'var(--color-muted-ink)', fontSize: 12 } };
const xAxis = <XAxis dataKey="month" tickFormatter={formatMonth} {...axis} stroke="var(--color-line-strong)" minTickGap={16} />;
const yAxis = <YAxis tickFormatter={formatIdrShort} {...axis} axisLine={false} tickLine={false} width={64} />;
const grid = <CartesianGrid stroke="var(--color-line)" vertical={false} />;

function Tip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-input border border-line bg-surface px-3 py-2 text-sm shadow-card">
      <p className="text-muted-ink">{formatMonth(label)}</p>
      {payload.map((entry) => (
        <p key={entry.dataKey}>
          <span className="font-display font-semibold">{formatIdr(entry.value)}</span> {entry.name}
        </p>
      ))}
    </div>
  );
}

const frame = (label, chart) => (
  <div className="h-64" role="img" aria-label={label}>
    <ResponsiveContainer width="100%" height="100%">
      {chart}
    </ResponsiveContainer>
  </div>
);

export function SpendingChart({ rows }) {
  const data = rows.map((row) => ({ month: row.month, amount: Number(row.amountIdr) }));
  return frame(
    t('Spending by month. The table below gives the figures.'),
    <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
      {grid}
      {xAxis}
      {yAxis}
      <Tooltip content={<Tip />} cursor={{ fill: 'var(--color-sky)' }} isAnimationActive={false} />
      <Bar dataKey="amount" name={t('Spent').toLowerCase()} fill="var(--color-chart-spend)" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false} />
    </BarChart>,
  );
}

// Months with nothing to value are gaps, not zeros.
export function ValueChart({ rows }) {
  const data = rows.map((row) => ({
    month: row.month,
    value: row.valueIdr === null ? null : Number(row.valueIdr),
    paid: row.paidIdr === null ? null : Number(row.paidIdr),
  }));
  return (
    <>
      <ul className="mb-2 flex gap-4 text-xs">
        {[
          [t('Estimated value'), 'border-chart-sale'],
          [t('Paid for the same pieces'), 'border-dashed border-chart-paid'],
        ].map(([text, style]) => (
          <li key={text} className="flex items-center gap-1.5">
            <span className={`w-5 border-t-2 ${style}`} aria-hidden="true" />
            {text}
          </li>
        ))}
      </ul>
      {frame(
        t('Estimated value by month end. The table below gives the figures.'),
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          {grid}
          {xAxis}
          {yAxis}
          <Tooltip content={<Tip />} isAnimationActive={false} />
          <Line dataKey="value" name={t('Value').toLowerCase()} stroke="var(--color-chart-sale)" strokeWidth={2} dot={{ r: 4 }} isAnimationActive={false} />
          <Line dataKey="paid" name={t('Paid').toLowerCase()} stroke="var(--color-chart-paid)" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 4 }} isAnimationActive={false} />
        </LineChart>,
      )}
    </>
  );
}
