import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  Database,
  Plus,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';
import type { MonthMetrics, TabId, Transaction } from '../types/finance';
import { formatBudgetOverText, formatDueBadgeText } from '../utils/calculations';
import {
  formatDisplayDate,
  formatINR,
  formatMonthLong,
  formatShortDate,
  formatSignedINR,
} from '../utils/dates';
import { AlertLabel, CategoryIcon, getCategoryIconTone } from './CategoryMeta';

interface HomeViewProps {
  metrics: MonthMetrics;
  transactions: Transaction[];
  hasAnyData: boolean;
  onEditBudgets: () => void;
  onNavigateTab: (tab: TabId) => void;
  onOpenQuickAdd: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onMarkSubPaid: (subId: string) => void;
  onLoadDemo: () => void;
}

export function HomeView({
  metrics,
  transactions,
  hasAnyData,
  onEditBudgets,
  onNavigateTab,
  onOpenQuickAdd,
  onEditTransaction,
  onMarkSubPaid,
  onLoadDemo,
}: HomeViewProps) {
  if (!hasAnyData) {
    return (
      <div className="mx-auto max-w-xl py-8">
        <div className="rounded-3xl border border-slate-200/70 bg-white p-6 text-center sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECFDF5] text-2xl font-extrabold text-[#045C42]">
            ₹
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900 sm:text-2xl">
            Track every rupee with calm clarity
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Add your first expense or income, set monthly category budgets, or load the
            realistic Oct–Dec 2026 Indian demo dataset to explore Safe-to-Spend, carry-over,
            and UPI AutoPay alerts.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={onOpenQuickAdd}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#045C42] px-5 text-sm font-semibold text-white transition-colors hover:bg-emerald-900"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add First Transaction
            </button>
            <button
              type="button"
              onClick={onLoadDemo}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
            >
              <Database className="h-4 w-4 text-[#045C42]" aria-hidden="true" />
              Load Demo Data
            </button>
          </div>
        </div>
      </div>
    );
  }

  const recentTx = [...transactions]
    .filter((t) => t.date <= metrics.today)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
    .slice(0, 5);

  const safeCardIsBlush = metrics.remaining < 0;
  const safeCardIsAmber =
    !safeCardIsBlush && metrics.shortForBillsBy > 0;

  const forecastOverText = formatBudgetOverText(
    metrics.forecastAlert,
    'allocated budget'
  );
  const forecastBarPct =
    metrics.forecastAlert.percentage ?? (metrics.forecast > 0 ? 100 : 0);
  const budgetProgressPct =
    metrics.overallAlert.percentage ?? (metrics.spentThisMonth > 0 ? 100 : 0);

  return (
    <div className="space-y-4 lg:space-y-5">
      {/* Subtle month heading */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            {formatMonthLong(metrics.currentMonth)}
          </h1>
          <p className="text-xs text-slate-500">
            Day {metrics.dayOfMonth} of {metrics.daysInMonth}
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="tabular-nums">{metrics.daysLeft} days left</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onEditBudgets}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#5B21B6]" aria-hidden="true" />
          <span>Edit Budgets</span>
        </button>
      </div>

      {/* Primary 2-col mobile / 4-col desktop Bento strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {/* Safe-to-Spend Hero Tile (spans 2 cols on mobile & desktop) */}
        <section
          className={`col-span-2 flex flex-col justify-between rounded-3xl border p-5 ${
            safeCardIsBlush
              ? 'border-red-200/70 bg-[#FEF2F2] text-[#991B1B]'
              : safeCardIsAmber
                ? 'border-amber-200/70 bg-[#FFFBEB] text-[#854000]'
                : 'border-emerald-200/70 bg-[#ECFDF5] text-[#045C42]'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold opacity-85">Safe-to-Spend Today</p>
              <p className="tabular-nums mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">
                {formatINR(metrics.safeToSpendToday)}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs font-medium opacity-80">Remaining</p>
              <p className="tabular-nums mt-0.5 text-sm font-bold">
                {formatINR(metrics.remaining)}
              </p>
              <p className="tabular-nums text-[11px] opacity-75">
                {metrics.daysLeft}d left
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-1.5 border-t border-current/10 pt-3 text-xs font-medium">
            {metrics.upcomingBillsTotal > 0 && (
              <p className="tabular-nums">
                {formatINR(metrics.safeToSpendAfterBills)} a day after{' '}
                {formatINR(metrics.upcomingBillsTotal)} upcoming bills
                <span className="opacity-75">
                  {' '}
                  (subs {formatINR(metrics.reserved)}
                  {metrics.expected > 0 ? ` + recurring ${formatINR(metrics.expected)}` : ''})
                </span>
              </p>
            )}

            {metrics.remaining < 0 && (
              <p className="flex items-center gap-1.5 font-bold">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="tabular-nums">
                  Over budget by {formatINR(metrics.overBudgetBy)}
                </span>
              </p>
            )}

            {metrics.remaining >= 0 && metrics.shortForBillsBy > 0 && (
              <p className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="tabular-nums">
                  Short by {formatINR(metrics.shortForBillsBy)} for upcoming bills
                </span>
              </p>
            )}

            {metrics.remaining >= 0 &&
              metrics.shortForBillsBy === 0 &&
              metrics.upcomingBillsTotal === 0 && (
                <p className="opacity-80">No unpaid recurring bills left this month.</p>
              )}
          </div>
        </section>

        {/* Monthly Budget + Carry-over (Lavender) */}
        <section className="col-span-2 flex flex-col justify-between rounded-3xl border border-violet-200/70 bg-[#F5F3FF] p-5 text-[#5B21B6] sm:col-span-1">
          <div>
            <p className="text-xs font-semibold opacity-85">Monthly Budget</p>
            <p className="tabular-nums mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900">
              {formatINR(metrics.effectiveBudget)}
            </p>
            <p className="tabular-nums mt-1 text-xs text-[#5B21B6]/90">
              Base {formatINR(metrics.overallBudget)} · Carry-over{' '}
              <span className="font-bold">{formatSignedINR(metrics.carryOver)}</span>
            </p>
            <div className="mt-2">
              <AlertLabel alert={metrics.overallAlert} targetLabel="budget" showDetailInline />
            </div>
          </div>

          <div className="mt-4">
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/80">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  metrics.overallAlert.status === 'exceeded'
                    ? 'bg-[#991B1B]'
                    : metrics.overallAlert.status === 'warning'
                      ? 'bg-[#854000]'
                      : 'bg-[#045C42]'
                }`}
                style={{ width: `${Math.min(100, budgetProgressPct)}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs font-semibold text-slate-700">
              <span className="tabular-nums">Spent {formatINR(metrics.spentThisMonth)}</span>
              <span className="tabular-nums">
                Left {formatINR(Math.max(0, metrics.remaining))}
              </span>
            </div>
          </div>
        </section>

        {/* Month-End Forecast */}
        <section
          className={`col-span-2 flex flex-col justify-between rounded-3xl border p-5 sm:col-span-1 ${
            metrics.forecastAlert.status === 'exceeded'
              ? 'border-red-200/70 bg-[#FEF2F2] text-[#991B1B]'
              : metrics.forecastAlert.status === 'warning'
                ? 'border-amber-200/70 bg-[#FFFBEB] text-[#854000]'
                : 'border-violet-200/70 bg-[#F5F3FF] text-[#5B21B6]'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold opacity-85">Month-End Forecast</p>
              {metrics.forecastAlert.status === 'exceeded' ? (
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : metrics.forecastAlert.status === 'warning' ? (
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <TrendingUp className="h-4 w-4 shrink-0 opacity-80" aria-hidden="true" />
              )}
            </div>
            <p className="tabular-nums mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900">
              {formatINR(metrics.forecast)}
            </p>
            {metrics.isEarlyMonth ? (
              <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold">
                <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Early-month pace
              </p>
            ) : metrics.effectiveBudget > 0 ? (
              <p className="tabular-nums mt-1 text-xs font-semibold">
                {metrics.forecastAlert.isLimitReached ? (
                  'Exceeded · 100% used (limit reached)'
                ) : forecastOverText ? (
                  forecastOverText
                ) : (
                  <>
                    {formatINR(metrics.effectiveBudget - Math.round(metrics.forecast))} under budget
                    {metrics.forecastAlert.percentage !== null
                      ? ` · ${metrics.forecastAlert.percentage}% used`
                      : ''}
                  </>
                )}
              </p>
            ) : metrics.forecast > 0 ? (
              <p className="mt-1 text-xs font-semibold">Exceeded</p>
            ) : (
              <p className="mt-1 text-xs font-semibold">Set a monthly budget to compare</p>
            )}
          </div>

          <div className="mt-4 space-y-2">
            {metrics.effectiveBudget > 0 && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    metrics.forecastAlert.status === 'exceeded'
                      ? 'bg-[#991B1B]'
                      : metrics.forecastAlert.status === 'warning'
                        ? 'bg-[#854000]'
                        : 'bg-[#045C42]'
                  }`}
                  style={{ width: `${Math.min(100, forecastBarPct)}%` }}
                />
              </div>
            )}
            <div className="border-t border-current/10 pt-2 text-[11px] font-medium text-slate-600">
              <span className="tabular-nums">
                Subs {formatINR(metrics.subscriptionTotal)}
              </span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="tabular-nums">
                Fixed {formatINR(metrics.recurringLogged + metrics.expected)}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Middle row: Upcoming 7-Day Renewals + Category Budgets */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
        {/* Category Budgets (spans 3 cols on lg) */}
        <section className="rounded-3xl border border-slate-200/70 bg-white p-5 lg:col-span-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Category Budgets</h2>
              <p className="text-xs text-slate-500">
                On track &lt;80% · Warning 80–99% · Exceeded at 100% · No carry-over
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="inline-flex min-h-[40px] items-center gap-1 text-xs font-semibold text-[#045C42] hover:underline whitespace-nowrap"
            >
              <span>Analytics</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {metrics.categoryMetrics.map((cat) => {
              const cardSurface =
                cat.alert.status === 'exceeded'
                  ? 'border-red-200/70 bg-[#FEF2F2]'
                  : cat.alert.status === 'warning'
                    ? 'border-amber-200/70 bg-[#FFFBEB]'
                    : 'border-emerald-200/60 bg-[#ECFDF5]';

              const barFill =
                cat.alert.status === 'exceeded'
                  ? 'bg-[#991B1B]'
                  : cat.alert.status === 'warning'
                    ? 'bg-[#854000]'
                    : 'bg-[#045C42]';

              const widthPct = Math.min(
                100,
                cat.alert.percentage ?? (cat.spent > 0 ? 100 : 0)
              );

              return (
                <div
                  key={cat.category}
                  className={`flex flex-col justify-between rounded-2xl border p-3.5 ${cardSurface}`}
                >
                  <div>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/80 text-slate-800">
                        <CategoryIcon category={cat.category} className="h-4 w-4" />
                      </span>
                      <span className="break-words text-sm font-bold text-slate-900">
                        {cat.category}
                      </span>
                    </div>
                    <div className="mt-2">
                      <AlertLabel alert={cat.alert} targetLabel="budget" showDetailInline />
                    </div>
                  </div>

                  <div className="mt-3">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="tabular-nums text-sm font-extrabold text-slate-900">
                        {formatINR(cat.spent)}
                      </span>
                      <span className="tabular-nums text-slate-600">
                        of {formatINR(cat.budget)}
                      </span>
                    </div>

                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/80">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barFill}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 7-Day Upcoming Renewals (Amber) */}
        <section className="flex flex-col rounded-3xl border border-amber-200/70 bg-[#FFFBEB] p-5 text-[#854000] lg:col-span-1">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">Due in 7 Days</h2>
              <p className="tabular-nums text-xs text-[#854000]">
                Reserved {formatINR(metrics.reserved)} · Burn {formatINR(metrics.monthlyBurn)}/mo
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('subs')}
              className="flex min-h-[40px] items-center gap-1 text-xs font-semibold text-[#854000] hover:underline whitespace-nowrap"
            >
              Subs
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {metrics.upcomingRenewals7d.length === 0 ? (
            <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-2xl bg-white/60 p-4 text-center text-xs text-slate-600">
              <p className="font-semibold text-slate-800">All clear this week</p>
              <p className="mt-0.5">No active renewals due in the next 7 days.</p>
            </div>
          ) : (
            <div className="mt-3 space-y-2.5">
              {metrics.upcomingRenewals7d.map((item) => (
                <div
                  key={item.subscription.id}
                  className="rounded-2xl border border-amber-200/80 bg-white/90 p-3 text-slate-900"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{item.subscription.name}</p>
                      <p className="mt-0.5 text-[11px] font-medium text-[#854000]">
                        {formatDueBadgeText(item.daysAway, item.occurrenceDate)}
                      </p>
                    </div>
                    <span className="tabular-nums shrink-0 text-sm font-extrabold text-slate-900">
                      {formatINR(item.subscription.amount)}
                    </span>
                  </div>

                  {(item.subscription.isUpiAutoPay || item.showTrialWarning) && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold">
                      {item.subscription.isUpiAutoPay && (
                        <span className="text-[#5B21B6]">UPI AutoPay</span>
                      )}
                      {item.showTrialWarning && (
                        <span className="text-[#854000]">
                          Free Trial · Cancel / Pause by{' '}
                          {formatShortDate(item.subscription.nextRenewalDate)}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-2.5">
                    {item.isPaid ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#045C42]">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Paid for this cycle
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onMarkSubPaid(item.subscription.id)}
                        className="min-h-[38px] w-full rounded-xl border border-amber-300 bg-[#FFFBEB] text-xs font-semibold text-[#854000] transition-colors hover:bg-amber-100"
                      >
                        Mark as paid
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Transactions */}
      <section className="rounded-3xl border border-slate-200/70 bg-white p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Recent Activity</h2>
            <p className="text-xs text-slate-500">
              Latest entries up to {formatDisplayDate(metrics.today)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('ledger')}
            className="inline-flex min-h-[40px] items-center gap-1 text-xs font-semibold text-[#045C42] hover:underline whitespace-nowrap"
          >
            <span>View Ledger</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {recentTx.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-[#F4F7FA] p-4 text-center text-xs text-slate-500">
            No transactions logged on or before {formatDisplayDate(metrics.today)}.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100">
            {recentTx.map((tx) => (
              <li key={tx.id}>
                <button
                  type="button"
                  onClick={() => onEditTransaction(tx)}
                  className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-xl px-1.5 py-2 text-left transition-colors hover:bg-[#F4F7FA]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${getCategoryIconTone(
                        tx.category
                      )}`}
                    >
                      <CategoryIcon category={tx.category} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{tx.note}</p>
                      <p className="text-xs text-slate-500">
                        {tx.category}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="tabular-nums">{formatShortDate(tx.date)}</span>
                        {tx.isRecurring && (
                          <>
                            <span className="mx-1.5" aria-hidden="true">·</span>
                            <span className="text-[#5B21B6]">Recurring</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`tabular-nums shrink-0 text-sm font-bold ${
                      tx.type === 'income' ? 'text-[#045C42]' : 'text-slate-900'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '−'}
                    {formatINR(tx.amount)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
