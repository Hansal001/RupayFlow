import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  Download,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { MonthMetrics, Subscription, Transaction } from '../types/finance';
import {
  compute30DayTimeline,
  formatDueBadgeText,
  getSubscriptionAnnualValue,
  getSubscriptionMonthlyEquivalent,
} from '../utils/calculations';
import { exportSubscriptionsCsv, triggerCsvDownload } from '../utils/csv';
import {
  diffDays,
  formatINR,
  formatShortDate,
  getNextOccurrenceOnOrAfter,
} from '../utils/dates';
import { CategoryIcon, getCategoryIconTone } from './CategoryMeta';

interface SubsViewProps {
  subscriptions: Subscription[];
  transactions: Transaction[];
  metrics: MonthMetrics;
  today: string;
  onAddSubscription: () => void;
  onEditSubscription: (sub: Subscription) => void;
  onToggleStatus: (subId: string) => void;
  onDeleteSubscription: (sub: Subscription) => void;
  onMarkPaid: (subId: string) => void;
}

type StatusFilter = 'All' | 'Active' | 'Paused';

export function SubsView({
  subscriptions,
  transactions,
  metrics,
  today,
  onAddSubscription,
  onEditSubscription,
  onToggleStatus,
  onDeleteSubscription,
  onMarkPaid,
}: SubsViewProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');

  const { entries: timelineEntries, crunchWindows } = useMemo(
    () => compute30DayTimeline(subscriptions, transactions, today),
    [subscriptions, transactions, today]
  );

  const filteredSubs = useMemo(() => {
    const list =
      statusFilter === 'All'
        ? subscriptions
        : subscriptions.filter((s) => s.status === statusFilter);
    return [...list].sort((a, b) => {
      if (a.status !== b.status) return a.status === 'Active' ? -1 : 1;
      const nextA = getNextOccurrenceOnOrAfter(a.nextRenewalDate, a.billingCycle, today).date;
      const nextB = getNextOccurrenceOnOrAfter(b.nextRenewalDate, b.billingCycle, today).date;
      return nextA.localeCompare(nextB);
    });
  }, [subscriptions, statusFilter, today]);

  const handleExportSubs = () => {
    const csv = exportSubscriptionsCsv(subscriptions);
    triggerCsvDownload(`rupayflow-subscriptions-${today}.csv`, csv);
  };

  return (
    <div className="space-y-4 lg:space-y-5">
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            Subscriptions
          </h1>
          <p className="text-xs text-slate-500">
            Active renewals, UPI AutoPay tracking, and free trial deadlines
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportSubs}
            disabled={subscriptions.length === 0}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onAddSubscription}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-[#045C42] px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-900 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Plan</span>
          </button>
        </div>
      </div>

      {/* Summary Bento strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
        <div className="rounded-3xl border border-violet-200/70 bg-[#F5F3FF] p-4 sm:p-5">
          <p className="text-xs font-semibold text-[#5B21B6]">Total Monthly Burn</p>
          <p className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {formatINR(metrics.monthlyBurn)}
          </p>
          <p className="mt-1 text-[11px] text-[#5B21B6]/90">
            Active plans only · Yearly ÷ 12
          </p>
        </div>

        <div className="rounded-3xl border border-emerald-200/70 bg-[#ECFDF5] p-4 sm:p-5">
          <p className="text-xs font-semibold text-[#045C42]">Annual Savings</p>
          <p className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {formatINR(metrics.annualSavings)}
          </p>
          <p className="mt-1 text-[11px] text-[#045C42]/90">
            Yearly value of paused plans
          </p>
        </div>

        <div className="col-span-2 rounded-3xl border border-amber-200/70 bg-[#FFFBEB] p-4 sm:p-5 lg:col-span-1">
          <p className="text-xs font-semibold text-[#854000]">Due Next 7 Days</p>
          <p className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {metrics.upcomingRenewals7d.length}
            <span className="ml-1.5 text-sm font-semibold text-[#854000]">
              plan{metrics.upcomingRenewals7d.length === 1 ? '' : 's'}
            </span>
          </p>
          <p className="tabular-nums mt-1 text-[11px] text-[#854000]/90">
            Unpaid reserved this month: {formatINR(metrics.reserved)}
          </p>
        </div>
      </div>

      {/* 7-day Upcoming Renewals highlight */}
      {metrics.upcomingRenewals7d.length > 0 && (
        <section className="rounded-3xl border border-amber-200/70 bg-[#FFFBEB] p-5">
          <div className="flex items-center gap-2 text-[#854000]">
            <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              Upcoming Renewals (Today – {formatShortDate(metrics.upcomingRenewals7d[metrics.upcomingRenewals7d.length - 1].occurrenceDate)})
            </h2>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {metrics.upcomingRenewals7d.map((item) => (
              <div
                key={item.subscription.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-white p-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">
                    {item.subscription.name}
                  </p>
                  <p className="text-xs font-medium text-[#854000]">
                    {formatDueBadgeText(item.daysAway, item.occurrenceDate)}
                  </p>
                  {item.showTrialWarning && (
                    <p className="mt-0.5 text-[11px] font-semibold text-[#991B1B]">
                      Cancel / Pause by {formatShortDate(item.subscription.nextRenewalDate)}
                    </p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <p className="tabular-nums text-sm font-extrabold text-slate-900">
                    {formatINR(item.subscription.amount)}
                  </p>
                  {item.isPaid ? (
                    <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#045C42]">
                      <Check className="h-3 w-3" aria-hidden="true" /> Paid
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onMarkPaid(item.subscription.id)}
                      className="mt-1 min-h-[34px] rounded-xl bg-[#854000] px-2.5 text-[11px] font-semibold text-white hover:bg-amber-900"
                    >
                      Mark paid
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 30-day Debit Timeline with Crunch Week detection */}
      <section className="rounded-3xl border border-slate-200/70 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">30-Day Debit Timeline</h2>
            <p className="text-xs text-slate-500">
              Every active debit due over the next 30 days · 2+ debits in 7 days triggers Crunch Week
            </p>
          </div>
          {crunchWindows.length > 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#854000]">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {crunchWindows.length} Crunch Week{crunchWindows.length === 1 ? '' : 's'}
              </span>
            </span>
          )}
        </div>

        {crunchWindows.length > 0 && (
          <div className="mt-3 space-y-2">
            {crunchWindows.map((cw) => (
              <div
                key={`${cw.startDate}-${cw.endDate}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-[#FFFBEB] px-3.5 py-2.5 text-xs text-[#854000]"
              >
                <span className="inline-flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Crunch Week: {formatShortDate(cw.startDate)} – {formatShortDate(cw.endDate)}
                </span>
                <span className="tabular-nums font-semibold">
                  {cw.count} debits · {formatINR(cw.totalAmount)} ({cw.subscriptionNames.join(', ')})
                </span>
              </div>
            ))}
          </div>
        )}

        {timelineEntries.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-[#F4F7FA] p-4 text-center text-xs text-slate-500">
            No active subscription debits scheduled in the next 30 days.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-slate-100">
            {timelineEntries.map((entry) => (
              <div
                key={entry.key}
                className={`flex min-h-[56px] items-center justify-between gap-3 rounded-xl px-2 py-2 ${
                  entry.isInCrunchWeek ? 'bg-[#FFFBEB]/60' : ''
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-[#F4F7FA] text-center">
                    <span className="tabular-nums text-xs font-extrabold text-slate-900">
                      {formatShortDate(entry.date).split(' ')[0]}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500">
                      {formatShortDate(entry.date).split(' ')[1]}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">
                      {entry.subscription.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {entry.daysAway === 0
                        ? 'Today'
                        : entry.daysAway === 1
                          ? 'Tomorrow'
                          : `In ${entry.daysAway} days`}
                      {entry.isInCrunchWeek && (
                        <>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="font-semibold text-[#854000]">Crunch Week</span>
                        </>
                      )}
                      {entry.subscription.isUpiAutoPay && (
                        <>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="font-semibold text-[#5B21B6]">UPI AutoPay</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="tabular-nums text-sm font-extrabold text-slate-900">
                    {formatINR(entry.subscription.amount)}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500">
                    {entry.isPaid ? (
                      <span className="font-semibold text-[#045C42]">Paid</span>
                    ) : (
                      entry.subscription.billingCycle
                    )}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* All Subscriptions List */}
      <section className="rounded-3xl border border-slate-200/70 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">All Plans</h2>

          <div className="flex items-center gap-1 rounded-2xl bg-[#F4F7FA] p-1">
            {(['All', 'Active', 'Paused'] as StatusFilter[]).map((sf) => (
              <button
                key={sf}
                type="button"
                onClick={() => setStatusFilter(sf)}
                className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold transition-colors ${
                  statusFilter === sf
                    ? 'border border-slate-200/70 bg-white text-slate-900'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {sf}
              </button>
            ))}
          </div>
        </div>

        {filteredSubs.length === 0 ? (
          <div className="mt-4 rounded-2xl bg-[#F4F7FA] p-8 text-center">
            <p className="text-sm font-semibold text-slate-700">No subscriptions found</p>
            <p className="mt-1 text-xs text-slate-500">
              Add your streaming, broadband, or app plans to track renewals and burn rate.
            </p>
            <button
              type="button"
              onClick={onAddSubscription}
              className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-[#045C42] px-4 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Subscription
            </button>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
            {filteredSubs.map((sub) => {
              const { date: nextDate } = getNextOccurrenceOnOrAfter(
                sub.nextRenewalDate,
                sub.billingCycle,
                today
              );
              const daysAway = diffDays(today, nextDate);
              const isPaid = metrics.paidSubIdsInCycle.has(sub.id);
              const isDue7d = sub.status === 'Active' && daysAway >= 0 && daysAway <= 7;
              const showTrialWarning = Boolean(sub.isFreeTrial) && today <= sub.nextRenewalDate;

              const isActive = sub.status === 'Active';
              const showUpiTag = Boolean(sub.isUpiAutoPay);
              const showTrialTag = Boolean(sub.isFreeTrial);
              const hasTags = showUpiTag || showTrialTag;
              const nextDueText =
                daysAway <= 0
                  ? `${formatShortDate(nextDate)} · Due today`
                  : daysAway === 1
                    ? `${formatShortDate(nextDate)} · Tomorrow`
                    : `${formatShortDate(nextDate)} · In ${daysAway} days`;

              return (
                <div
                  key={sub.id}
                  className="flex flex-col rounded-2xl border border-slate-200/70 bg-white p-4"
                >
                  {/* Row 1: Top header row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 flex items-center gap-3">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${getCategoryIconTone(
                          sub.category
                        )}`}
                      >
                        <CategoryIcon category={sub.category} className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold text-sm leading-snug text-slate-900 break-words">
                          {sub.name}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {sub.category}
                          {sub.billingCycle === 'Yearly' && (
                            <>
                              <span className="mx-1" aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {formatINR(getSubscriptionMonthlyEquivalent(sub))}/mo equivalent
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={isActive}
                        aria-label={`${sub.name} status: ${isActive ? 'Active' : 'Paused'}`}
                        onClick={() => onToggleStatus(sub.id)}
                        className="flex min-h-[44px] items-center gap-2 rounded-xl px-1 transition-colors"
                      >
                        <span
                          className={`text-xs font-medium ${
                            isActive ? 'text-[#045C42]' : 'text-slate-500'
                          }`}
                        >
                          {isActive ? 'Active' : 'Paused'}
                        </span>
                        <span
                          aria-hidden="true"
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                            isActive ? 'bg-[#045C42]' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`inline-block h-4.5 w-4.5 rounded-full bg-white transition-transform ${
                              isActive ? 'translate-x-[23px]' : 'translate-x-[3px]'
                            }`}
                          />
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Row 2: Optional tags + 2-column info grid */}
                  {hasTags && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-3">
                      {showUpiTag && (
                        <span className="inline-flex items-center rounded-full bg-[#F5F3FF] px-2.5 py-1 text-[11px] font-semibold text-[#5B21B6]">
                          UPI AutoPay
                        </span>
                      )}
                      {showTrialTag && (
                        <span className="inline-flex items-center rounded-full bg-[#FFFBEB] px-2.5 py-1 text-[11px] font-semibold text-[#854000]">
                          {showTrialWarning
                            ? `Free Trial · Cancel by ${formatShortDate(sub.nextRenewalDate)}`
                            : 'Free Trial'}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <div className="rounded-2xl bg-slate-50 px-3 py-2">
                      <p className="text-[11px] font-medium text-slate-500">Billing</p>
                      <p className="mt-0.5 tabular-nums text-xs sm:text-sm font-semibold text-slate-900">
                        {sub.billingCycle} · {formatINR(sub.amount)}
                      </p>
                    </div>

                    {isActive ? (
                      <div
                        className={`rounded-2xl px-3 py-2 ${
                          isDue7d ? 'bg-[#FFFBEB]' : 'bg-slate-50'
                        }`}
                      >
                        <p
                          className={`text-[11px] font-medium ${
                            isDue7d ? 'text-[#854000]' : 'text-slate-500'
                          }`}
                        >
                          Next due
                        </p>
                        <p
                          className={`mt-0.5 tabular-nums text-xs sm:text-sm font-semibold ${
                            isDue7d ? 'text-[#854000]' : 'text-slate-900'
                          }`}
                        >
                          {nextDueText}
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-2xl bg-[#ECFDF5] px-3 py-2">
                        <p className="text-[11px] font-medium text-[#045C42]">
                          Annual savings
                        </p>
                        <p className="mt-0.5 tabular-nums text-xs sm:text-sm font-semibold text-[#045C42]">
                          {formatINR(getSubscriptionAnnualValue(sub))}/yr
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Row 3: Single-row action footer */}
                  <div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-100">
                    <div className="flex-1 min-w-0">
                      {isActive ? (
                        isPaid ? (
                          <button
                            type="button"
                            disabled
                            className="w-full min-h-[44px] rounded-2xl bg-[#ECFDF5]/70 px-3 text-xs sm:text-sm font-medium text-[#045C42]/70 cursor-not-allowed whitespace-nowrap"
                          >
                            Paid this cycle
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onMarkPaid(sub.id)}
                            className="w-full min-h-[44px] rounded-2xl bg-[#ECFDF5] px-3 text-xs sm:text-sm font-medium text-[#045C42] transition-colors hover:bg-emerald-100 whitespace-nowrap"
                          >
                            Mark as paid
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => onToggleStatus(sub.id)}
                          className="w-full min-h-[44px] rounded-2xl bg-[#ECFDF5] px-3 text-xs sm:text-sm font-medium text-[#045C42] transition-colors hover:bg-emerald-100 whitespace-nowrap"
                        >
                          Resume subscription
                        </button>
                      )}
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onEditSubscription(sub)}
                        className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                        title="Edit subscription"
                        aria-label={`Edit ${sub.name}`}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteSubscription(sub)}
                        className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white text-[#991B1B] transition-colors hover:bg-[#FEF2F2]"
                        title="Delete subscription"
                        aria-label={`Delete ${sub.name}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
