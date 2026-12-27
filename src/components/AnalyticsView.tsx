import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Lightbulb,
  Minus,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { MonthMetrics, Transaction } from '../types/finance';
import {
  computeAnalyticsSeries,
  computeNudges,
  computeQuickInsight,
} from '../utils/calculations';
import { formatINR, formatMonthLong } from '../utils/dates';

interface AnalyticsViewProps {
  metrics: MonthMetrics;
  transactions: Transaction[];
  today: string;
}

export function AnalyticsView({ metrics, transactions, today }: AnalyticsViewProps) {
  const { categoryBreakdown, totalCategorySpend, monthlySeries } = useMemo(
    () => computeAnalyticsSeries(transactions, today),
    [transactions, today]
  );

  const quickInsight = useMemo(
    () => computeQuickInsight(transactions, today),
    [transactions, today]
  );

  const nudges = useMemo(
    () => computeNudges(metrics, transactions, today),
    [metrics, transactions, today]
  );

  const isHigher = quickInsight.diff > 0;
  const isLower = quickInsight.diff < 0;

  return (
    <div className="space-y-4 lg:space-y-5">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
          Analytics
        </h1>
        <p className="text-xs text-slate-500">
          Insights for {formatMonthLong(metrics.currentMonth)} up to day {metrics.dayOfMonth}
        </p>
      </div>

      {/* Top row: Quick Insight + Nudges */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Quick Insight */}
        <section className="rounded-3xl border border-violet-200/70 bg-[#F5F3FF] p-5 text-[#5B21B6]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold opacity-85">Quick Insight</p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                1–{quickInsight.comparedDays} {formatMonthLong(metrics.currentMonth)}{' '}
                <span className="font-normal text-slate-600">{quickInsight.comparisonLabel}</span>
              </p>
            </div>
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                isHigher
                  ? 'bg-[#FEF2F2] text-[#991B1B]'
                  : isLower
                    ? 'bg-[#ECFDF5] text-[#045C42]'
                    : 'bg-white text-slate-600'
              }`}
            >
              {isHigher ? (
                <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
              ) : isLower ? (
                <ArrowDownRight className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Minus className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="tabular-nums text-2xl font-extrabold text-slate-900">
              {formatINR(quickInsight.currentSpent)}
            </span>
            <span className="tabular-nums text-sm font-semibold text-slate-600">
              vs {formatINR(quickInsight.previousSpent)}
            </span>
          </div>

          <p
            className={`tabular-nums mt-2 text-xs font-bold ${
              isHigher
                ? 'text-[#991B1B]'
                : isLower
                  ? 'text-[#045C42]'
                  : 'text-slate-600'
            }`}
          >
            {quickInsight.previousSpent === 0 ? (
              <>
                {quickInsight.diff === 0
                  ? 'No spending in either period'
                  : `${quickInsight.diff > 0 ? '+' : '−'}${formatINR(
                      Math.abs(quickInsight.diff)
                    )} vs ₹0 earlier period`}
              </>
            ) : quickInsight.diff === 0 ? (
              'Exact same spend as last month'
            ) : (
              <>
                {quickInsight.diff > 0 ? 'Up' : 'Down'} {formatINR(Math.abs(quickInsight.diff))} (
                {quickInsight.percentChange !== null && quickInsight.percentChange > 0 ? '+' : ''}
                {quickInsight.percentChange}%)
              </>
            )}
          </p>
        </section>

        {/* Smart Nudges */}
        <section className="rounded-3xl border border-slate-200/70 bg-white p-5">
          <div className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-[#854000]" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">Spending Nudges</h2>
          </div>

          {nudges.length === 0 ? (
            <div className="mt-3 flex items-start gap-3 rounded-2xl border border-emerald-200/70 bg-[#ECFDF5] p-3.5 text-[#045C42]">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="text-xs leading-relaxed">
                <p className="font-bold">Steady habits this month</p>
                <p className="mt-0.5 opacity-90">
                  Your non-recurring daily pace and small Food orders are both within healthy
                  ranges.
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-3 space-y-2.5">
              {nudges.map((nudge) => (
                <div
                  key={nudge.id}
                  className={`rounded-2xl border p-3.5 ${
                    nudge.severity === 'warning'
                      ? 'border-amber-200/80 bg-[#FFFBEB] text-[#854000]'
                      : 'border-violet-200/80 bg-[#F5F3FF] text-[#5B21B6]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#854000]" aria-hidden="true" />
                      {nudge.title}
                    </span>
                    <span className="tabular-nums shrink-0 text-xs font-bold">
                      {nudge.statLabel}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-700">{nudge.detail}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Category Donut with center total */}
        <section className="rounded-3xl border border-slate-200/70 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">Category Split</h2>
          <p className="text-xs text-slate-500">
            Expenses in {formatMonthLong(metrics.currentMonth)} up to today
          </p>

          {categoryBreakdown.length === 0 ? (
            <div className="mt-4 flex h-[240px] items-center justify-center rounded-2xl bg-[#F4F7FA] text-xs text-slate-500">
              Add expenses this month to see the category donut.
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-1 items-center gap-4 sm:grid-cols-2">
              <div className="relative h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryBreakdown}
                      dataKey="amount"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      innerRadius={62}
                      outerRadius={88}
                      paddingAngle={2}
                    >
                      {categoryBreakdown.map((entry) => (
                        <Cell key={entry.category} fill={entry.color} stroke="#FFFFFF" strokeWidth={2} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatINR(Number(value ?? 0))}
                      contentStyle={{
                        borderRadius: '16px',
                        border: '1px solid #E2E8F0',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-[11px] font-medium text-slate-500">Total</span>
                  <span className="tabular-nums text-lg font-extrabold text-slate-900">
                    {formatINR(totalCategorySpend)}
                  </span>
                </div>
              </div>

              <ul className="space-y-2">
                {categoryBreakdown.map((item) => {
                  const pct =
                    totalCategorySpend > 0
                      ? Math.round((item.amount / totalCategorySpend) * 100)
                      : 0;
                  return (
                    <li
                      key={item.category}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="flex items-center gap-2 font-semibold text-slate-700">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        {item.category}
                      </span>
                      <span className="tabular-nums text-slate-900 font-bold">
                        {formatINR(item.amount)}{' '}
                        <span className="font-medium text-slate-500">({pct}%)</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        {/* Top Categories Horizontal Bars */}
        <section className="rounded-3xl border border-slate-200/70 bg-white p-5">
          <h2 className="text-base font-bold text-slate-900">Top Categories</h2>
          <p className="text-xs text-slate-500">
            Ranked by spending this month
          </p>

          {categoryBreakdown.length === 0 ? (
            <div className="mt-4 flex h-[240px] items-center justify-center rounded-2xl bg-[#F4F7FA] text-xs text-slate-500">
              No category spend recorded this month yet.
            </div>
          ) : (
            <div className="mt-3 h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryBreakdown}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={66}
                    tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    formatter={(value) => [formatINR(Number(value ?? 0)), 'Spent']}
                    contentStyle={{
                      borderRadius: '16px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="amount" radius={[0, 10, 10, 0]} barSize={22}>
                    {categoryBreakdown.map((entry) => (
                      <Cell key={entry.category} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Monthly Income vs Expense Grouped Bars */}
      <section className="rounded-3xl border border-slate-200/70 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">Monthly Income vs Expense</h2>
        <p className="text-xs text-slate-500">
          Grouped comparison across recent months (current month shows spend up to today)
        </p>

        {monthlySeries.every((m) => m.income === 0 && m.expense === 0) ? (
          <div className="mt-4 flex h-[260px] items-center justify-center rounded-2xl bg-[#F4F7FA] text-xs text-slate-500">
            Add income and expenses to see the monthly trend.
          </div>
        ) : (
          <div className="mt-4 h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlySeries}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: '#334155', fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
                  tick={{ fontSize: 11, fill: '#64748B' }}
                  axisLine={false}
                  tickLine={false}
                  width={48}
                />
                <Tooltip
                  formatter={(value, name) => [
                    formatINR(Number(value ?? 0)),
                    name === 'income' ? 'Income' : 'Expense',
                  ]}
                  contentStyle={{
                    borderRadius: '16px',
                    border: '1px solid #E2E8F0',
                    fontSize: '12px',
                  }}
                />
                <Legend
                  formatter={(value) => (value === 'income' ? 'Income' : 'Expense')}
                  wrapperStyle={{ fontSize: '12px' }}
                />
                <Bar dataKey="income" fill="#045C42" radius={[8, 8, 0, 0]} maxBarSize={38} />
                <Bar dataKey="expense" fill="#5B21B6" radius={[8, 8, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
