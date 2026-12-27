import {
  EXPENSE_CATEGORIES,
  type AppData,
  type BudgetVersion,
  type Category,
  type ExpenseCategory,
  type Subscription,
  type Transaction,
} from '../types/finance';
import { isValidISODate, isValidMonthKey } from './dates';

const DATA_STORAGE_KEY = 'rupayflow_data_v1';
const INITIALIZED_FLAG_KEY = 'rupayflow_initialized_v1';

const VALID_EXPENSE_CATS = new Set<string>(EXPENSE_CATEGORIES);

function isValidTransaction(raw: unknown): raw is Transaction {
  if (!raw || typeof raw !== 'object') return false;
  const t = raw as Record<string, unknown>;
  if (typeof t.id !== 'string' || !t.id) return false;
  if (typeof t.date !== 'string' || !isValidISODate(t.date)) return false;
  if (t.type !== 'expense' && t.type !== 'income') return false;
  if (typeof t.amount !== 'number' || !Number.isFinite(t.amount) || t.amount <= 0) return false;
  if (typeof t.note !== 'string') return false;
  if (t.type === 'income' && t.category !== 'Income') return false;
  if (t.type === 'expense' && (typeof t.category !== 'string' || !VALID_EXPENSE_CATS.has(t.category))) {
    return false;
  }
  return true;
}

function isValidSubscription(raw: unknown): raw is Subscription {
  if (!raw || typeof raw !== 'object') return false;
  const s = raw as Record<string, unknown>;
  if (typeof s.id !== 'string' || !s.id) return false;
  if (typeof s.name !== 'string' || !s.name.trim()) return false;
  if (typeof s.amount !== 'number' || !Number.isFinite(s.amount) || s.amount <= 0) return false;
  if (s.billingCycle !== 'Monthly' && s.billingCycle !== 'Yearly') return false;
  if (typeof s.category !== 'string' || !VALID_EXPENSE_CATS.has(s.category)) return false;
  if (typeof s.nextRenewalDate !== 'string' || !isValidISODate(s.nextRenewalDate)) return false;
  if (s.status !== 'Active' && s.status !== 'Paused') return false;
  return true;
}

function isValidBudgetVersion(raw: unknown): raw is BudgetVersion {
  if (!raw || typeof raw !== 'object') return false;
  const b = raw as Record<string, unknown>;
  if (typeof b.effectiveMonth !== 'string' || !isValidMonthKey(b.effectiveMonth)) return false;
  if (typeof b.overallMonthly !== 'number' || !Number.isFinite(b.overallMonthly) || b.overallMonthly < 0) {
    return false;
  }
  if (!b.byCategory || typeof b.byCategory !== 'object') return false;
  const byCat = b.byCategory as Record<string, unknown>;
  for (const cat of EXPENSE_CATEGORIES) {
    const val = byCat[cat];
    if (val !== undefined && (typeof val !== 'number' || !Number.isFinite(val) || val < 0)) {
      return false;
    }
  }
  return true;
}

export function normalizeBudgetVersion(b: BudgetVersion): BudgetVersion {
  const byCategory: Record<ExpenseCategory, number> = {
    Food: b.byCategory.Food ?? 0,
    Travel: b.byCategory.Travel ?? 0,
    Rent: b.byCategory.Rent ?? 0,
    Shopping: b.byCategory.Shopping ?? 0,
    Bills: b.byCategory.Bills ?? 0,
    Other: b.byCategory.Other ?? 0,
  };
  return {
    effectiveMonth: b.effectiveMonth,
    overallMonthly: b.overallMonthly,
    byCategory,
  };
}

export function getEmptyAppData(): AppData {
  return {
    transactions: [],
    subscriptions: [],
    budgetVersions: [],
  };
}

export function hasBeenInitialized(): boolean {
  try {
    return window.localStorage.getItem(INITIALIZED_FLAG_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markInitialized(): void {
  try {
    window.localStorage.setItem(INITIALIZED_FLAG_KEY, 'true');
  } catch {
    // Ignore storage failures
  }
}

export function loadAppData(): AppData | null {
  try {
    const raw = window.localStorage.getItem(DATA_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const obj = parsed as Record<string, unknown>;

    const transactions = Array.isArray(obj.transactions)
      ? obj.transactions.filter(isValidTransaction).map((t) => ({
          id: t.id,
          date: t.date,
          type: t.type,
          category: t.category as Category,
          amount: t.amount,
          note: t.note,
          ...(t.isRecurring ? { isRecurring: true } : {}),
          ...(typeof t.subscriptionId === 'string' && t.subscriptionId
            ? { subscriptionId: t.subscriptionId }
            : {}),
        }))
      : [];

    const subscriptions = Array.isArray(obj.subscriptions)
      ? obj.subscriptions.filter(isValidSubscription).map((s) => ({
          id: s.id,
          name: s.name,
          amount: s.amount,
          billingCycle: s.billingCycle,
          category: s.category,
          nextRenewalDate: s.nextRenewalDate,
          status: s.status,
          ...(s.isUpiAutoPay ? { isUpiAutoPay: true } : {}),
          ...(s.isFreeTrial ? { isFreeTrial: true } : {}),
        }))
      : [];

    const budgetVersions = Array.isArray(obj.budgetVersions)
      ? obj.budgetVersions
          .filter(isValidBudgetVersion)
          .map(normalizeBudgetVersion)
          .sort((a, b) => a.effectiveMonth.localeCompare(b.effectiveMonth))
      : [];

    return { transactions, subscriptions, budgetVersions };
  } catch {
    return null;
  }
}

export function saveAppData(data: AppData): void {
  try {
    window.localStorage.setItem(DATA_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private mode failures
  }
}
