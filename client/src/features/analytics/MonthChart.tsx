import type { AnalyticsDto } from '@memorymap/shared';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { inputClass } from '../../components/common/Field';
import { formatMonth, plural } from '../../utils/format';

type ByMonth = AnalyticsDto['byMonth'];

/** All twelve months of a year, so quiet months show as gaps and not as missing time. */
function monthsOf(year: string, byMonth: ByMonth) {
  const counts = new Map(byMonth.map((item) => [item.month, item.count]));
  return Array.from({ length: 12 }, (_, index) => {
    const month = `${year}-${String(index + 1).padStart(2, '0')}`;
    return {
      key: month,
      label: formatMonth(month, { month: 'short', year: undefined }),
      count: counts.get(month) ?? 0,
    };
  });
}

function totalsByYear(byMonth: ByMonth) {
  const totals = new Map<string, number>();
  for (const { month, count } of byMonth) {
    const year = month.slice(0, 4);
    totals.set(year, (totals.get(year) ?? 0) + count);
  }
  return [...totals].map(([year, count]) => ({ key: year, label: year, count }));
}

export function MonthChart({ byMonth }: { byMonth: ByMonth }) {
  const years = totalsByYear(byMonth);
  const [year, setYear] = useState(years.at(-1)?.key ?? '');
  const data = year === 'all' ? years : monthsOf(year, byMonth);

  return (
    <section aria-labelledby="by-month">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <h2 id="by-month" className="text-2xl font-semibold">
          When you took photographs
        </h2>
        <label className="text-sm">
          Period
          <select
            value={year}
            onChange={(event) => setYear(event.target.value)}
            className={`${inputClass} mt-1`}
          >
            <option value="all">Every year</option>
            {years.map((item) => (
              <option key={item.key}>{item.key}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="h-72" aria-hidden>
        <ResponsiveContainer>
          <BarChart data={data} margin={{ left: -20, right: 0, top: 8 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="#dcdfd5" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: '#74847c' }}
              tick={{ fill: '#55645d', fontSize: 14 }}
            />
            <YAxis
              allowDecimals={false}
              tickLine={false}
              axisLine={false}
              tick={{ fill: '#55645d', fontSize: 14 }}
            />
            <Tooltip
              cursor={{ fill: '#ebede4' }}
              content={({ active, payload }) => {
                const item = payload?.[0]?.payload as (typeof data)[number] | undefined;
                if (!active || !item) return null;
                return (
                  <p className="rounded-md bg-ink px-3 py-2 text-sm text-white">
                    <strong>{plural(item.count, 'photograph')}</strong>
                    <span className="block">
                      {item.key.length === 7 ? formatMonth(item.key) : item.key}
                    </span>
                  </p>
                );
              }}
            />
            <Bar
              dataKey="count"
              fill="#356859"
              radius={[4, 4, 0, 0]}
              maxBarSize={36}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3">
        <summary className="w-fit text-sm font-medium text-sage-deep underline">
          Show as a table
        </summary>
        <table className="mt-3 text-left">
          <thead>
            <tr className="text-sm text-soft">
              <th className="pr-10 font-medium">Period</th>
              <th className="font-medium">Photographs</th>
            </tr>
          </thead>
          <tbody>
            {data.map((item) => (
              <tr key={item.key}>
                <td className="pr-10">{item.label}</td>
                <td className="tabular-nums">{item.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
