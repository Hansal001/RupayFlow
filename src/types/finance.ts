export const EXPENSE_CATEGORIES = [
  'Food',
  'Travel',
  'Rent',
  'Shopping',
  'Bills',
  'Other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type Category = ExpenseCategory | 'Income';

export type TransactionType = 'expense' | 'income';

export type BillingCycle = 'Monthly' | 'Yearly';

export type SubscriptionStatus = 'Active' | 'Paused';

export type TabId = 'home' | 'analytics' | 'subs' | 'ledger';

export interface Transaction {
  id: string;
  date: string; // 'YYYY-MM-DD'
  type: TransactionType;
  category: Category;
  amount: number; // strictly > 0
  note: string;
  isRecurring?: boolean;
  subscriptionId?: string;
}

export interface Subscription {
  id: string;
  name: string;
  amount: number; // strictly > 0
  billingCycle: BillingCycle;
  category: ExpenseCategory;
  nextRenewalDate: string; // anchor 'YYYY-MM-DD'
  status: SubscriptionStatus;
  isUpiAutoPay?: boolean;
  isFreeTrial?: boolean;
}

export interface BudgetVersion {
  effectiveMonth: string; // 'YYYY-MM'
  overallMonthly: number;
  byCategory: Record<ExpenseCategory, number>;
}

export interface AppData {
  transactions: Transaction[];
  subscriptions: Subscription[];
  budgetVersions: BudgetVersion[];
}

export type AlertStatus = 'ok' | 'warning' | 'exceeded';

export interface BudgetAlert {
  status: AlertStatus;
  label: 'On track' | 'Warning' | 'Exceeded';
  percentage: number | null; // capped at 100, rounded down below 100; null when budget <= 0
  exactPercentage: number | null;
  isLimitReached: boolean; // true when budget > 0 and spent === budget
  isOverBudget: boolean; // true when spent > budget (or budget <= 0 && spent > 0)
  overAmount: number; // Math.round(spent - budget) when over budget, else 0
  overPct: number | null; // rounded integer when >= 1%, null when < 1% or not over
  overPctLabel: string | null; // '<1%' or '6%' when over budget with budget > 0
}

export interface CategoryBudgetMetric {
  category: ExpenseCategory;
  budget: number;
  spent: number;
  remaining: number;
  alert: BudgetAlert;
}

export interface UpcomingRenewal {
  subscription: Subscription;
  occurrenceDate: string; // 'YYYY-MM-DD'
  daysAway: number;
  isPaid: boolean;
  showTrialWarning: boolean;
}

export interface MonthMetrics {
  today: string;
  currentMonth: string; // 'YYYY-MM'
  prevMonth: string; // 'YYYY-MM'
  dayOfMonth: number;
  daysInMonth: number;
  daysLeft: number;
  budgetVersion: BudgetVersion;
  overallBudget: number;
  carryOver: number;
  effectiveBudget: number;
  incomeThisMonth: number;
  spentThisMonth: number;
  remaining: number;
  reserved: number;
  expected: number;
  expectedItems: Array<{ category: ExpenseCategory; note: string; amount: number }>;
  upcomingBillsTotal: number;
  safeToSpendToday: number;
  safeToSpendAfterBills: number;
  overBudgetBy: number;
  shortForBillsBy: number;
  nonRecurringSoFar: number;
  recurringLogged: number;
  subscriptionTotal: number;
  forecast: number;
  isEarlyMonth: boolean;
  overallAlert: BudgetAlert;
  forecastAlert: BudgetAlert;
  categoryMetrics: CategoryBudgetMetric[];
  upcomingRenewals7d: UpcomingRenewal[];
  monthlyBurn: number;
  annualSavings: number;
  paidSubIdsInCycle: Set<string>;
}

export interface AffordabilityMetricPair {
  before: number;
  after: number;
}

export interface AffordabilityImpact {
  safeToSpendToday: AffordabilityMetricPair;
  safeToSpendAfterBills: AffordabilityMetricPair;
  categoryPct: {
    before: number | null;
    after: number | null;
    beforeStatus: AlertStatus;
    afterStatus: AlertStatus;
    beforeAlert: BudgetAlert;
    afterAlert: BudgetAlert;
    categoryBudget: number;
  };
  forecast: AffordabilityMetricPair;
  remaining: AffordabilityMetricPair;
}

export interface TimelineEntry {
  key: string;
  subscription: Subscription;
  date: string;
  daysAway: number;
  isPaid: boolean;
  isInCrunchWeek: boolean;
}

export interface CrunchWindow {
  startDate: string;
  endDate: string;
  count: number;
  totalAmount: number;
  subscriptionNames: string[];
}

export interface QuickInsight {
  currentSpent: number;
  previousSpent: number;
  diff: number;
  percentChange: number | null; // null if previousSpent === 0
  comparisonLabel: string;
  comparedDays: number;
  prevComparedDays: number;
}

export interface AnalyticsNudge {
  id: string;
  title: string;
  detail: string;
  severity: 'warning' | 'info';
  statLabel: string;
}

export interface ParsedQuickAdd {
  amount: number | null;
  category: ExpenseCategory;
  note: string;
  isMonthlySubscription: boolean;
  suggestedSubName: string;
}

export interface CsvImportSummary {
  imported: number;
  skipped: number;
  rejected: number;
  errors: string[];
}

export interface SubscriptionDraft {
  name: string;
  amount: number;
  billingCycle: BillingCycle;
  category: ExpenseCategory;
  nextRenewalDate: string;
  status: SubscriptionStatus;
  isUpiAutoPay: boolean;
  isFreeTrial: boolean;
}
