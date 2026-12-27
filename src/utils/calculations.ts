import {
  EXPENSE_CATEGORIES,
  type AffordabilityImpact,
  type AnalyticsNudge,
  type AppData,
  type BudgetAlert,
  type BudgetVersion,
  type CategoryBudgetMetric,
  type CrunchWindow,
  type ExpenseCategory,
  type MonthMetrics,
  type ParsedQuickAdd,
  type QuickInsight,
  type Subscription,
  type TimelineEntry,
  type Transaction,
  type UpcomingRenewal,
} from '../types/finance';
import {
  addDays,
  addWholeCyclesFromAnchor,
  daysInMonth,
  diffDays,
  formatINR,
  formatMonthShort,
  formatShortDate,
  getBillingCycleWindow,
  getMonthEnd,
  getMonthKey,
  getMonthStart,
  getNextMonthKey,
  getNextOccurrenceOnOrAfter,
  getPrevMonthKey,
  isValidISODate,
  parseLocalDateParts,
  parseMonthKey,
} from './dates';

export const DEFAULT_BUDGET_VERSION: BudgetVersion = {
  effectiveMonth: '2026-01',
  overallMonthly: 0,
  byCategory: {
    Food: 0,
    Travel: 0,
    Rent: 0,
    Shopping: 0,
    Bills: 0,
    Other: 0,
  },
};

export function createEmptyBudgetVersion(effectiveMonth: string): BudgetVersion {
  return {
    effectiveMonth,
    overallMonthly: 0,
    byCategory: {
      Food: 0,
      Travel: 0,
      Rent: 0,
      Shopping: 0,
      Bills: 0,
      Other: 0,
    },
  };
}

/**
 * Returns the budget version effective for `monthKey`:
 * - Latest version with effectiveMonth <= monthKey.
 * - If monthKey precedes all versions, returns the earliest version.
 */
export function getBudgetForMonth(
  versions: BudgetVersion[],
  monthKey: string
): BudgetVersion {
  if (!versions || versions.length === 0) {
    return { ...DEFAULT_BUDGET_VERSION, effectiveMonth: monthKey, byCategory: { ...DEFAULT_BUDGET_VERSION.byCategory } };
  }
  const sorted = [...versions].sort((a, b) =>
    a.effectiveMonth.localeCompare(b.effectiveMonth)
  );
  let chosen: BudgetVersion | null = null;
  for (const v of sorted) {
    if (v.effectiveMonth <= monthKey) {
      chosen = v;
    } else {
      break;
    }
  }
  return chosen ?? sorted[0];
}

/**
 * Upserts a BudgetVersion for `effectiveMonth` without mutating any other month's version.
 */
export function upsertBudgetVersion(
  versions: BudgetVersion[],
  nextVersion: BudgetVersion
): BudgetVersion[] {
  const filtered = versions.filter((v) => v.effectiveMonth !== nextVersion.effectiveMonth);
  return [...filtered, nextVersion].sort((a, b) =>
    a.effectiveMonth.localeCompare(b.effectiveMonth)
  );
}

/**
 * Pure month-by-month carry-over calculation. Never stored.
 * Starts from the earliest transaction month up to targetMonth (exclusive of targetMonth's own carry).
 * Formula: carry(next) = budget(month) + carry(month) - expenses(month)
 */
export function computeCarryOver(
  transactions: Transaction[],
  versions: BudgetVersion[],
  targetMonth: string
): number {
  if (transactions.length === 0) return 0;

  let earliestMonth: string | null = null;
  for (const t of transactions) {
    if (!isValidISODate(t.date)) continue;
    const mk = getMonthKey(t.date);
    if (!earliestMonth || mk < earliestMonth) {
      earliestMonth = mk;
    }
  }

  if (!earliestMonth || earliestMonth >= targetMonth) {
    return 0;
  }

  // Group expenses by month for O(n) aggregation
  const expensesByMonth = new Map<string, number>();
  for (const t of transactions) {
    if (t.type !== 'expense' || !isValidISODate(t.date)) continue;
    const mk = getMonthKey(t.date);
    expensesByMonth.set(mk, (expensesByMonth.get(mk) ?? 0) + t.amount);
  }

  let carry = 0;
  let cursor = earliestMonth;
  let guard = 0;
  while (cursor < targetMonth && guard < 1200) {
    const budget = getBudgetForMonth(versions, cursor).overallMonthly;
    const expenses = expensesByMonth.get(cursor) ?? 0;
    carry = budget + carry - expenses;
    cursor = getNextMonthKey(cursor);
    guard += 1;
  }

  return carry;
}

export function evaluateBudgetAlert(spent: number, budget: number): BudgetAlert {
  if (budget <= 0) {
    if (spent > 0) {
      return {
        status: 'exceeded',
        label: 'Exceeded',
        percentage: null,
        exactPercentage: null,
        isLimitReached: false,
        isOverBudget: true,
        overAmount: Math.round(spent),
        overPct: null,
        overPctLabel: null,
      };
    }
    return {
      status: 'ok',
      label: 'On track',
      percentage: null,
      exactPercentage: null,
      isLimitReached: false,
      isOverBudget: false,
      overAmount: 0,
      overPct: null,
      overPctLabel: null,
    };
  }

  const exactPct = (spent / budget) * 100;

  if (spent === budget) {
    return {
      status: 'exceeded',
      label: 'Exceeded',
      percentage: 100,
      exactPercentage: 100,
      isLimitReached: true,
      isOverBudget: false,
      overAmount: 0,
      overPct: null,
      overPctLabel: null,
    };
  }

  if (spent > budget) {
    const excess = spent - budget;
    const rawOverPct = (excess / budget) * 100;
    const isSubOnePct = rawOverPct < 1;
    const overPct = isSubOnePct ? null : Math.round(rawOverPct);
    const overPctLabel = isSubOnePct ? '<1%' : `${overPct}%`;
    return {
      status: 'exceeded',
      label: 'Exceeded',
      percentage: 100,
      exactPercentage: exactPct,
      isLimitReached: false,
      isOverBudget: true,
      overAmount: Math.round(excess),
      overPct,
      overPctLabel,
    };
  }

  // Strictly below budget: round usage percentage down, capped at 99%
  const flooredPct = Math.min(99, Math.floor(exactPct));

  if (exactPct >= 80) {
    return {
      status: 'warning',
      label: 'Warning',
      percentage: flooredPct,
      exactPercentage: exactPct,
      isLimitReached: false,
      isOverBudget: false,
      overAmount: 0,
      overPct: null,
      overPctLabel: null,
    };
  }

  return {
    status: 'ok',
    label: 'On track',
    percentage: flooredPct,
    exactPercentage: exactPct,
    isLimitReached: false,
    isOverBudget: false,
    overAmount: 0,
    overPct: null,
    overPctLabel: null,
  };
}

export function formatBudgetOverText(
  alert: BudgetAlert,
  targetLabel = 'budget'
): string | null {
  if (alert.isLimitReached) {
    return '100% used (limit reached)';
  }
  if (alert.isOverBudget && alert.overPctLabel !== null) {
    return `${alert.overPctLabel} over ${targetLabel} (+${formatINR(alert.overAmount)})`;
  }
  return null;
}

export function isSubscriptionPaidForOccurrence(
  subscription: Subscription,
  transactions: Transaction[],
  refDateStr: string
): boolean {
  const { prevOccurrence, occurrence } = getBillingCycleWindow(
    subscription.nextRenewalDate,
    subscription.billingCycle,
    refDateStr
  );
  return transactions.some(
    (t) =>
      t.type === 'expense' &&
      t.subscriptionId === subscription.id &&
      t.date > prevOccurrence &&
      t.date <= occurrence
  );
}

/**
 * Checks whether a specific occurrence date `occurrenceDate` has a linked payment
 * within its (prevCycle, occurrenceDate] window.
 */
export function isSubscriptionOccurrencePaid(
  subscription: Subscription,
  transactions: Transaction[],
  occurrenceDate: string,
  cycleOffset: number
): boolean {
  const prevOccurrence = addWholeCyclesFromAnchor(
    subscription.nextRenewalDate,
    subscription.billingCycle,
    cycleOffset - 1
  );
  return transactions.some(
    (t) =>
      t.type === 'expense' &&
      t.subscriptionId === subscription.id &&
      t.date > prevOccurrence &&
      t.date <= occurrenceDate
  );
}

export function getSubscriptionMonthlyEquivalent(sub: Subscription): number {
  return sub.billingCycle === 'Monthly' ? sub.amount : sub.amount / 12;
}

export function getSubscriptionAnnualValue(sub: Subscription): number {
  return sub.billingCycle === 'Yearly' ? sub.amount : sub.amount * 12;
}

export function getTrialCancelDate(sub: Subscription): string | null {
  if (!sub.isFreeTrial) return null;
  return sub.nextRenewalDate;
}

export function computeMonthlyBurn(subscriptions: Subscription[]): number {
  return subscriptions
    .filter((s) => s.status === 'Active')
    .reduce((sum, s) => sum + getSubscriptionMonthlyEquivalent(s), 0);
}

export function computeAnnualSavings(subscriptions: Subscription[]): number {
  return subscriptions
    .filter((s) => s.status === 'Paused')
    .reduce((sum, s) => sum + getSubscriptionAnnualValue(s), 0);
}

function normalizeNoteKey(note: string): string {
  return note.trim().toLowerCase();
}

export function computeMonthMetrics(data: AppData, today: string): MonthMetrics {
  const { transactions, subscriptions, budgetVersions } = data;
  const currentMonth = getMonthKey(today);
  const prevMonth = getPrevMonthKey(today);
  const monthStart = getMonthStart(currentMonth);
  const monthEnd = getMonthEnd(currentMonth);
  const prevMonthStart = getMonthStart(prevMonth);
  const prevMonthEnd = getMonthEnd(prevMonth);

  const { year, month, day: dayOfMonth } = parseLocalDateParts(today);
  const totalDays = daysInMonth(year, month);
  const daysLeft = totalDays - dayOfMonth + 1;

  const budgetVersion = getBudgetForMonth(budgetVersions, currentMonth);
  const overallBudget = budgetVersion.overallMonthly;
  const carryOver = computeCarryOver(transactions, budgetVersions, currentMonth);
  const effectiveBudget = overallBudget + carryOver;

  // This month's transactions up to today
  const thisMonthExpenses = transactions.filter(
    (t) => t.type === 'expense' && t.date >= monthStart && t.date <= today
  );
  const incomeThisMonth = transactions
    .filter((t) => t.type === 'income' && t.date >= monthStart && t.date <= today)
    .reduce((sum, t) => sum + t.amount, 0);

  const spentThisMonth = thisMonthExpenses.reduce((sum, t) => sum + t.amount, 0);
  const remaining = effectiveBudget - spentThisMonth;

  // Category breakdown (no carry-over for categories)
  const spentByCategory = new Map<ExpenseCategory, number>();
  for (const cat of EXPENSE_CATEGORIES) {
    spentByCategory.set(cat, 0);
  }
  for (const t of thisMonthExpenses) {
    if (t.category !== 'Income') {
      spentByCategory.set(t.category, (spentByCategory.get(t.category) ?? 0) + t.amount);
    }
  }

  const categoryMetrics: CategoryBudgetMetric[] = EXPENSE_CATEGORIES.map((category) => {
    const budget = budgetVersion.byCategory[category] ?? 0;
    const spent = spentByCategory.get(category) ?? 0;
    return {
      category,
      budget,
      spent,
      remaining: budget - spent,
      alert: evaluateBudgetAlert(spent, budget),
    };
  });

  // Track which subscriptions are paid for their current cycle
  const paidSubIdsInCycle = new Set<string>();
  for (const sub of subscriptions) {
    if (isSubscriptionPaidForOccurrence(sub, transactions, today)) {
      paidSubIdsInCycle.add(sub.id);
    }
  }

  // Reserved: active subscriptions due from today to month end with no linked payment for that cycle
  let reserved = 0;
  for (const sub of subscriptions) {
    if (sub.status !== 'Active') continue;
    const { date: occ } = getNextOccurrenceOnOrAfter(
      sub.nextRenewalDate,
      sub.billingCycle,
      today
    );
    if (occ >= today && occ <= monthEnd && !paidSubIdsInCycle.has(sub.id)) {
      reserved += sub.amount;
    }
  }

  // Expected: recurring expenses without subscriptionId logged last month
  // with no match (same category and note) this month
  const matchedThisMonthKeys = new Set<string>();
  for (const t of thisMonthExpenses) {
    if (t.isRecurring && !t.subscriptionId && t.category !== 'Income') {
      matchedThisMonthKeys.add(`${t.category}|${normalizeNoteKey(t.note)}`);
    }
  }

  // Also allow matching against any expense this month with same category and note if recurring
  const lastMonthRecurring = transactions.filter(
    (t) =>
      t.type === 'expense' &&
      t.isRecurring &&
      !t.subscriptionId &&
      t.category !== 'Income' &&
      t.date >= prevMonthStart &&
      t.date <= prevMonthEnd
  );

  // Deduplicate by category|note keeping the latest amount if logged multiple times last month
  const seenExpected = new Set<string>();
  const expectedItems: Array<{ category: ExpenseCategory; note: string; amount: number }> = [];
  let expected = 0;
  for (const t of lastMonthRecurring) {
    if (t.category === 'Income') continue;
    const key = `${t.category}|${normalizeNoteKey(t.note)}`;
    if (!matchedThisMonthKeys.has(key) && !seenExpected.has(key)) {
      seenExpected.add(key);
      expected += t.amount;
      expectedItems.push({
        category: t.category,
        note: t.note,
        amount: t.amount,
      });
    }
  }

  const upcomingBillsTotal = reserved + expected;
  const safeToSpendToday = Math.floor(Math.max(0, remaining) / daysLeft);
  const safeToSpendAfterBills = Math.floor(
    Math.max(0, remaining - upcomingBillsTotal) / daysLeft
  );
  const overBudgetBy = remaining < 0 ? Math.abs(remaining) : 0;
  const shortForBillsBy =
    remaining >= 0 && upcomingBillsTotal > remaining
      ? upcomingBillsTotal - remaining
      : 0;

  // Month-end forecast components
  const nonRecurringSoFar = thisMonthExpenses
    .filter((t) => !t.isRecurring && !t.subscriptionId)
    .reduce((sum, t) => sum + t.amount, 0);

  const recurringLogged = thisMonthExpenses
    .filter((t) => Boolean(t.isRecurring) && !t.subscriptionId)
    .reduce((sum, t) => sum + t.amount, 0);

  // subscriptionTotal: each subscription counted exactly once.
  // Use linked payment this month if any (even if now Paused).
  // Otherwise, if Active, use amount (Monthly) or amount / 12 (Yearly).
  let subscriptionTotal = 0;
  for (const sub of subscriptions) {
    const linkedThisMonth = thisMonthExpenses.filter(
      (t) => t.subscriptionId === sub.id
    );
    if (linkedThisMonth.length > 0) {
      subscriptionTotal += linkedThisMonth.reduce((sum, t) => sum + t.amount, 0);
    } else if (sub.status === 'Active') {
      subscriptionTotal += getSubscriptionMonthlyEquivalent(sub);
    }
  }

  const forecast =
    (nonRecurringSoFar / dayOfMonth) * totalDays +
    recurringLogged +
    expected +
    subscriptionTotal;

  const isEarlyMonth = dayOfMonth <= 3;

  const overallAlert = evaluateBudgetAlert(spentThisMonth, effectiveBudget);
  const forecastAlert = evaluateBudgetAlert(Math.round(forecast), Math.round(effectiveBudget));

  // Active renewals from today through today + 7
  const sevenDaysOut = addDays(today, 7);
  const upcomingRenewals7d: UpcomingRenewal[] = subscriptions
    .filter((s) => s.status === 'Active')
    .map((subscription) => {
      const { date: occurrenceDate } = getNextOccurrenceOnOrAfter(
        subscription.nextRenewalDate,
        subscription.billingCycle,
        today
      );
      return {
        subscription,
        occurrenceDate,
        daysAway: diffDays(today, occurrenceDate),
        isPaid: paidSubIdsInCycle.has(subscription.id),
        showTrialWarning:
          Boolean(subscription.isFreeTrial) && today <= subscription.nextRenewalDate,
      };
    })
    .filter((item) => item.occurrenceDate >= today && item.occurrenceDate <= sevenDaysOut)
    .sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate));

  const monthlyBurn = computeMonthlyBurn(subscriptions);
  const annualSavings = computeAnnualSavings(subscriptions);

  return {
    today,
    currentMonth,
    prevMonth,
    dayOfMonth,
    daysInMonth: totalDays,
    daysLeft,
    budgetVersion,
    overallBudget,
    carryOver,
    effectiveBudget,
    incomeThisMonth,
    spentThisMonth,
    remaining,
    reserved,
    expected,
    expectedItems,
    upcomingBillsTotal,
    safeToSpendToday,
    safeToSpendAfterBills,
    overBudgetBy,
    shortForBillsBy,
    nonRecurringSoFar,
    recurringLogged,
    subscriptionTotal,
    forecast,
    isEarlyMonth,
    overallAlert,
    forecastAlert,
    categoryMetrics,
    upcomingRenewals7d,
    monthlyBurn,
    annualSavings,
    paidSubIdsInCycle,
  };
}

/**
 * Pure "Can I Afford This?" calculator using the exact same computeMonthMetrics function.
 */
export function computeAffordabilityImpact(
  data: AppData,
  today: string,
  amount: number,
  category: ExpenseCategory,
  date: string,
  isRecurring = false
): AffordabilityImpact | null {
  if (!Number.isFinite(amount) || amount <= 0) return null;

  const before = computeMonthMetrics(data, today);
  const hypotheticalTx: Transaction = {
    id: '__hypothetical__',
    date: isValidISODate(date) ? date : today,
    type: 'expense',
    category,
    amount,
    note: 'Preview',
    isRecurring: isRecurring || undefined,
  };
  const after = computeMonthMetrics(
    {
      ...data,
      transactions: [...data.transactions, hypotheticalTx],
    },
    today
  );

  const beforeCat = before.categoryMetrics.find((c) => c.category === category)!;
  const afterCat = after.categoryMetrics.find((c) => c.category === category)!;

  return {
    safeToSpendToday: {
      before: before.safeToSpendToday,
      after: after.safeToSpendToday,
    },
    safeToSpendAfterBills: {
      before: before.safeToSpendAfterBills,
      after: after.safeToSpendAfterBills,
    },
    categoryPct: {
      before: beforeCat.alert.percentage,
      after: afterCat.alert.percentage,
      beforeStatus: beforeCat.alert.status,
      afterStatus: afterCat.alert.status,
      beforeAlert: beforeCat.alert,
      afterAlert: afterCat.alert,
      categoryBudget: beforeCat.budget,
    },
    forecast: {
      before: Math.round(before.forecast),
      after: Math.round(after.forecast),
    },
    remaining: {
      before: Math.round(before.remaining),
      after: Math.round(after.remaining),
    },
  };
}

/**
 * Computes every active debit occurrence from today through today + 30
 * and identifies any 7-day rolling window with 2 or more debits ("Crunch Week").
 */
export function compute30DayTimeline(
  subscriptions: Subscription[],
  transactions: Transaction[],
  today: string
): { entries: TimelineEntry[]; crunchWindows: CrunchWindow[]; crunchEntryKeys: Set<string> } {
  const endDate = addDays(today, 30);
  const rawEntries: Array<{
    key: string;
    subscription: Subscription;
    date: string;
    daysAway: number;
    isPaid: boolean;
  }> = [];

  for (const sub of subscriptions) {
    if (sub.status !== 'Active') continue;
    let { date, cycleOffset } = getNextOccurrenceOnOrAfter(
      sub.nextRenewalDate,
      sub.billingCycle,
      today
    );
    let safety = 0;
    while (date <= endDate && safety < 24) {
      rawEntries.push({
        key: `${sub.id}|${date}`,
        subscription: sub,
        date,
        daysAway: diffDays(today, date),
        isPaid: isSubscriptionOccurrencePaid(sub, transactions, date, cycleOffset),
      });
      cycleOffset += 1;
      date = addWholeCyclesFromAnchor(sub.nextRenewalDate, sub.billingCycle, cycleOffset);
      safety += 1;
    }
  }

  rawEntries.sort((a, b) => a.date.localeCompare(b.date) || b.subscription.amount - a.subscription.amount);

  const crunchEntryKeys = new Set<string>();
  const crunchWindows: CrunchWindow[] = [];

  // Identify 7-day windows (inclusive span <= 6 days) with >= 2 debits
  let i = 0;
  while (i < rawEntries.length) {
    const start = rawEntries[i].date;
    const windowEnd = addDays(start, 6);
    const inWindow = rawEntries.filter((e) => e.date >= start && e.date <= windowEnd);
    if (inWindow.length >= 2) {
      const actualEnd = inWindow[inWindow.length - 1].date;
      for (const e of inWindow) {
        crunchEntryKeys.add(e.key);
      }
      // Avoid duplicating identical or fully covered windows
      const alreadyCovered = crunchWindows.some(
        (w) => start >= w.startDate && actualEnd <= w.endDate
      );
      if (!alreadyCovered) {
        crunchWindows.push({
          startDate: start,
          endDate: actualEnd,
          count: inWindow.length,
          totalAmount: inWindow.reduce((sum, e) => sum + e.subscription.amount, 0),
          subscriptionNames: inWindow.map((e) => e.subscription.name),
        });
      }
    }
    i += 1;
  }

  const entries: TimelineEntry[] = rawEntries.map((e) => ({
    ...e,
    isInCrunchWeek: crunchEntryKeys.has(e.key),
  }));

  return { entries, crunchWindows, crunchEntryKeys };
}

/**
 * Compares this month up to today with the same days of the previous month
 * (capped at previous month's length). Never produces NaN% or Infinity%.
 */
export function computeQuickInsight(
  transactions: Transaction[],
  today: string
): QuickInsight {
  const currentMonth = getMonthKey(today);
  const prevMonth = getPrevMonthKey(today);
  const { day: dayOfMonth } = parseLocalDateParts(today);
  const { year: prevY, month: prevM } = parseMonthKey(prevMonth);
  const prevMonthMaxDays = daysInMonth(prevY, prevM);
  const prevComparedDays = Math.min(dayOfMonth, prevMonthMaxDays);

  const curStart = getMonthStart(currentMonth);
  const prevStart = getMonthStart(prevMonth);
  const prevCutoff = `${prevMonth}-${String(prevComparedDays).padStart(2, '0')}`;

  const currentSpent = transactions
    .filter((t) => t.type === 'expense' && t.date >= curStart && t.date <= today)
    .reduce((sum, t) => sum + t.amount, 0);

  const previousSpent = transactions
    .filter((t) => t.type === 'expense' && t.date >= prevStart && t.date <= prevCutoff)
    .reduce((sum, t) => sum + t.amount, 0);

  const diff = currentSpent - previousSpent;
  const percentChange =
    previousSpent > 0 ? Math.round((diff / previousSpent) * 100) : null;

  const comparisonLabel =
    `vs 1–${prevComparedDays} ${formatMonthShort(prevMonth)}`;

  return {
    currentSpent,
    previousSpent,
    diff,
    percentChange,
    comparisonLabel,
    comparedDays: dayOfMonth,
    prevComparedDays,
  };
}

export function computeAnalyticsSeries(transactions: Transaction[], today: string) {
  const currentMonth = getMonthKey(today);
  const monthStart = getMonthStart(currentMonth);

  // Category donut & horizontal bars for current month up to today
  const catTotals = new Map<ExpenseCategory, number>();
  for (const cat of EXPENSE_CATEGORIES) {
    catTotals.set(cat, 0);
  }
  for (const t of transactions) {
    if (
      t.type === 'expense' &&
      t.category !== 'Income' &&
      t.date >= monthStart &&
      t.date <= today
    ) {
      catTotals.set(t.category, (catTotals.get(t.category) ?? 0) + t.amount);
    }
  }

  const categoryPalette: Record<ExpenseCategory, string> = {
    Food: '#059669',
    Rent: '#6D28D9',
    Shopping: '#DC2626',
    Travel: '#0284C7',
    Bills: '#D97706',
    Other: '#64748B',
  };

  const categoryBreakdown = EXPENSE_CATEGORIES.map((category) => ({
    category,
    amount: catTotals.get(category) ?? 0,
    color: categoryPalette[category],
  }))
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const totalCategorySpend = categoryBreakdown.reduce((sum, c) => sum + c.amount, 0);

  // Monthly Income vs Expense grouped bars (all months with data up to currentMonth, at least last 3 months)
  const monthSet = new Set<string>();
  monthSet.add(currentMonth);
  monthSet.add(getPrevMonthKey(currentMonth));
  monthSet.add(getPrevMonthKey(getPrevMonthKey(currentMonth)));
  for (const t of transactions) {
    if (isValidISODate(t.date)) {
      const mk = getMonthKey(t.date);
      if (mk <= currentMonth) {
        monthSet.add(mk);
      }
    }
  }

  const sortedMonths = Array.from(monthSet).sort().slice(-6);
  const monthlySeries = sortedMonths.map((monthKey) => {
    const start = getMonthStart(monthKey);
    const end = monthKey === currentMonth ? today : getMonthEnd(monthKey);
    let income = 0;
    let expense = 0;
    for (const t of transactions) {
      if (t.date >= start && t.date <= end) {
        if (t.type === 'income') income += t.amount;
        else expense += t.amount;
      }
    }
    return {
      monthKey,
      label: formatMonthShort(monthKey),
      income,
      expense,
    };
  });

  return {
    categoryBreakdown,
    totalCategorySpend,
    monthlySeries,
  };
}

/**
 * Nudges on Analytics:
 * 1) Non-recurring daily pace > 1.5 × (overall budget / days in month)
 * 2) Food expenses of ₹300 or less exceed 25% of the month's Food spend
 */
export function computeNudges(
  metrics: MonthMetrics,
  transactions: Transaction[],
  today: string
): AnalyticsNudge[] {
  const nudges: AnalyticsNudge[] = [];
  const currentMonth = getMonthKey(today);
  const monthStart = getMonthStart(currentMonth);

  // 1) Daily non-recurring pace check
  const dailyBudgetPace =
    metrics.overallBudget > 0 ? metrics.overallBudget / metrics.daysInMonth : 0;
  const nonRecurringDailyPace = metrics.nonRecurringSoFar / Math.max(1, metrics.dayOfMonth);
  if (dailyBudgetPace > 0 && nonRecurringDailyPace > 1.5 * dailyBudgetPace) {
    const ratio = (nonRecurringDailyPace / dailyBudgetPace).toFixed(1);
    nudges.push({
      id: 'pace-nudge',
      title: 'Spending pace is running hot',
      detail: `Your non-recurring daily average is ${formatINR(nonRecurringDailyPace)}/day against a planned daily budget of ${formatINR(dailyBudgetPace)}/day (${ratio}× target). Consider pausing impulse spends for a few days.`,
      severity: 'warning',
      statLabel: `${ratio}× daily pace`,
    });
  }

  // 2) Small Food orders <= ₹300 exceeding 25% of Food spend
  const foodExpenses = transactions.filter(
    (t) =>
      t.type === 'expense' &&
      t.category === 'Food' &&
      t.date >= monthStart &&
      t.date <= today
  );
  const totalFood = foodExpenses.reduce((sum, t) => sum + t.amount, 0);
  const smallFood = foodExpenses
    .filter((t) => t.amount <= 300)
    .reduce((sum, t) => sum + t.amount, 0);
  if (totalFood > 0 && smallFood > totalFood * 0.25) {
    const sharePct = Math.round((smallFood / totalFood) * 100);
    nudges.push({
      id: 'small-food-nudge',
      title: 'Small food orders are adding up',
      detail: `Orders of ₹300 or less total ${formatINR(smallFood)} — that is ${sharePct}% of your ${formatINR(totalFood)} Food spend so far this month. Batching grocery orders can help curb delivery fees.`,
      severity: 'info',
      statLabel: `${sharePct}% of Food`,
    });
  }

  return nudges;
}

const KEYWORD_GROUPS: Array<{ category: ExpenseCategory; keywords: string[] }> = [
  { category: 'Food', keywords: ['zomato', 'swiggy', 'blinkit', 'zepto', 'chai'] },
  { category: 'Travel', keywords: ['rapido', 'ola', 'uber', 'metro', 'auto'] },
  {
    category: 'Bills',
    keywords: [
      'jio',
      'jiofiber',
      'jiohotstar',
      'airtel',
      'electricity',
      'wifi',
      'netflix',
      'spotify',
      'youtube',
    ],
  },
  { category: 'Shopping', keywords: ['amazon', 'myntra', 'flipkart'] },
];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function titleCase(text: string): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/**
 * Whole-word Quick-Add parser.
 * Example: "180 zomato" -> amount 180, category Food, note "Zomato"
 * Example: "149 netflix monthly" -> opens pre-filled subscription form
 * Whole-word matching guarantees "autopay" never matches "auto".
 */
export function parseQuickAddText(raw: string): ParsedQuickAdd {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      amount: null,
      category: 'Other',
      note: '',
      isMonthlySubscription: false,
      suggestedSubName: '',
    };
  }

  // Extract first positive amount (handles ₹180, Rs 180, 1,250, 149.50)
  const amountRegex = /(?:₹|rs\.?\s*)?(\d{1,3}(?:,\d{2,3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/i;
  const amountMatch = amountRegex.exec(trimmed);
  let amount: number | null = null;
  if (amountMatch) {
    const parsed = Number(amountMatch[1].replace(/,/g, ''));
    if (Number.isFinite(parsed) && parsed > 0) {
      amount = parsed;
    }
  }

  // Check whole word "monthly"
  const isMonthlySubscription = /\bmonthly\b/i.test(trimmed);

  // Match category by whole words only
  let category: ExpenseCategory = 'Other';
  outer: for (const group of KEYWORD_GROUPS) {
    for (const kw of group.keywords) {
      const re = new RegExp(`\\b${escapeRegExp(kw)}\\b`, 'i');
      if (re.test(trimmed)) {
        category = group.category;
        break outer;
      }
    }
  }

  // Build readable note by stripping amount token and "monthly"
  let cleaned = trimmed;
  if (amountMatch) {
    cleaned = cleaned.replace(amountMatch[0], ' ');
  }
  cleaned = cleaned.replace(/\bmonthly\b/gi, ' ').replace(/\s+/g, ' ').trim();
  const note = cleaned ? titleCase(cleaned) : category;

  return {
    amount,
    category,
    note,
    isMonthlySubscription,
    suggestedSubName: cleaned ? titleCase(cleaned) : '',
  };
}

export function formatDueBadgeText(daysAway: number, occurrenceDate: string): string {
  if (daysAway <= 0) return 'Due today';
  if (daysAway === 1) return 'Due tomorrow';
  return `In ${daysAway} days · ${formatShortDate(occurrenceDate)}`;
}
