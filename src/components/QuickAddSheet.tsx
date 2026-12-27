import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Repeat,
  Sparkles,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  type AppData,
  type ExpenseCategory,
  type SubscriptionDraft,
  type Transaction,
  type TransactionType,
} from '../types/finance';
import {
  computeAffordabilityImpact,
  formatBudgetOverText,
  parseQuickAddText,
} from '../utils/calculations';
import { formatINR, isValidISODate } from '../utils/dates';

interface QuickAddSheetProps {
  open: boolean;
  data: AppData;
  today: string;
  editingTransaction: Transaction | null;
  onClose: () => void;
  onSaveTransaction: (tx: Omit<Transaction, 'id'>, existingId?: string) => void;
  onOpenSubscriptionDraft: (draft: SubscriptionDraft) => void;
}

const AMOUNT_CHIPS = [50, 150, 500];

export function QuickAddSheet({
  open,
  data,
  today,
  editingTransaction,
  onClose,
  onSaveTransaction,
  onOpenSubscriptionDraft,
}: QuickAddSheetProps) {
  const [quickText, setQuickText] = useState('');
  const [type, setType] = useState<TransactionType>('expense');
  const [category, setCategory] = useState<ExpenseCategory>('Food');
  const [amountInput, setAmountInput] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detectedMonthly, setDetectedMonthly] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingTransaction) {
      setQuickText('');
      setType(editingTransaction.type);
      setCategory(
        editingTransaction.category === 'Income'
          ? 'Food'
          : editingTransaction.category
      );
      setAmountInput(String(editingTransaction.amount));
      setDate(editingTransaction.date);
      setNote(editingTransaction.note);
      setIsRecurring(Boolean(editingTransaction.isRecurring));
      setDetectedMonthly(false);
      setError(null);
    } else {
      setQuickText('');
      setType('expense');
      setCategory('Food');
      setAmountInput('');
      setDate(today);
      setNote('');
      setIsRecurring(false);
      setDetectedMonthly(false);
      setError(null);
    }
  }, [open, editingTransaction, today]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const handleQuickTextChange = (val: string) => {
    setQuickText(val);
    setError(null);
    if (!val.trim()) {
      setDetectedMonthly(false);
      return;
    }
    const parsed = parseQuickAddText(val);
    if (parsed.amount !== null) {
      setAmountInput(String(parsed.amount));
    }
    setType('expense');
    setCategory(parsed.category);
    setNote(parsed.note);
    setDetectedMonthly(parsed.isMonthlySubscription);
  };

  const handleSwitchToSubscription = () => {
    const parsed = parseQuickAddText(quickText);
    const amountNum = Number(amountInput);
    onClose();
    onOpenSubscriptionDraft({
      name: parsed.suggestedSubName || note.trim() || 'New Subscription',
      amount: Number.isFinite(amountNum) && amountNum > 0 ? amountNum : parsed.amount ?? 149,
      billingCycle: 'Monthly',
      category: parsed.category !== 'Other' ? parsed.category : category,
      nextRenewalDate: date || today,
      status: 'Active',
      isUpiAutoPay: /\bautopay\b/i.test(quickText),
      isFreeTrial: /\btrial\b/i.test(quickText),
    });
  };

  const parsedAmount = Number(amountInput);

  // Exclude editing transaction when computing before->after affordability preview
  const previewBaseData = useMemo<AppData>(() => {
    if (!editingTransaction) return data;
    return {
      ...data,
      transactions: data.transactions.filter((t) => t.id !== editingTransaction.id),
    };
  }, [data, editingTransaction]);

  const impact = useMemo(() => {
    if (type !== 'expense' || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return null;
    }
    return computeAffordabilityImpact(
      previewBaseData,
      today,
      parsedAmount,
      category,
      date,
      isRecurring
    );
  }, [previewBaseData, today, type, parsedAmount, category, date, isRecurring]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (detectedMonthly && !editingTransaction) {
      handleSwitchToSubscription();
      return;
    }

    if (!isValidISODate(date)) {
      setError('Please pick a valid date.');
      return;
    }

    const amt = Number(amountInput);
    if (!amountInput.trim() || !Number.isFinite(amt) || amt <= 0) {
      setError('Amount must be greater than ₹0.');
      return;
    }

    const trimmedNote = note.trim();
    if (!trimmedNote) {
      setError('Please add a short note or merchant name.');
      return;
    }

    onSaveTransaction(
      {
        date,
        type,
        category: type === 'income' ? 'Income' : category,
        amount: amt,
        note: trimmedNote,
        ...(type === 'expense' && isRecurring ? { isRecurring: true } : {}),
        ...(editingTransaction?.subscriptionId
          ? { subscriptionId: editingTransaction.subscriptionId }
          : {}),
      },
      editingTransaction?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-xs lg:items-center lg:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200/70 bg-white lg:max-w-lg lg:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle on mobile */}
        <div className="flex justify-center pt-2.5 lg:hidden">
          <div className="h-1.5 w-10 rounded-full bg-slate-200" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h2 id="quick-add-title" className="text-base font-bold text-slate-900">
            {editingTransaction ? 'Edit Transaction' : 'Quick Add'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close quick add"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Smart Quick-Add Bar (for new entries) */}
          {!editingTransaction && (
            <div className="space-y-2.5">
              <label className="block">
                <span className="text-xs font-semibold text-slate-600">
                  Smart entry (try &ldquo;180 zomato&rdquo; or &ldquo;149 netflix monthly&rdquo;)
                </span>
                <div className="relative mt-1.5">
                  <Sparkles
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#045C42]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={quickText}
                    onChange={(e) => handleQuickTextChange(e.target.value)}
                    placeholder="e.g. 180 zomato, 60 chai, 149 netflix monthly"
                    className="min-h-[46px] w-full rounded-2xl border border-slate-200 bg-[#F4F7FA] py-2.5 pr-3.5 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#045C42] focus:bg-white focus:outline-none"
                  />
                </div>
              </label>

              {/* Quick chips */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                <span className="text-xs font-medium text-slate-500 shrink-0">Quick amount:</span>
                {AMOUNT_CHIPS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      setAmountInput(String(chip));
                      setError(null);
                    }}
                    className={`min-h-[38px] shrink-0 rounded-2xl border px-3.5 text-xs font-bold tabular-nums transition-colors ${
                      amountInput === String(chip)
                        ? 'border-[#045C42] bg-[#ECFDF5] text-[#045C42]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    ₹{chip}
                  </button>
                ))}
              </div>

              {detectedMonthly && (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-violet-200 bg-[#F5F3FF] px-3.5 py-2.5 text-xs text-[#5B21B6]">
                  <div className="flex items-center gap-2 font-semibold">
                    <Repeat className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Detected &ldquo;monthly&rdquo; — save this as a recurring subscription?</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSwitchToSubscription}
                    className="min-h-[36px] shrink-0 rounded-xl bg-[#5B21B6] px-3 text-xs font-semibold text-white hover:bg-violet-900"
                  >
                    Open Sub Form
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Type segmented toggle */}
          <div className="grid grid-cols-2 gap-1 rounded-2xl bg-[#F4F7FA] p-1">
            <button
              type="button"
              onClick={() => setType('expense')}
              className={`min-h-[42px] rounded-xl text-sm font-semibold transition-colors ${
                type === 'expense'
                  ? 'bg-white text-slate-900 border border-slate-200/70'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => setType('income')}
              className={`min-h-[42px] rounded-xl text-sm font-semibold transition-colors ${
                type === 'income'
                  ? 'bg-white text-[#045C42] border border-slate-200/70'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Income
            </button>
          </div>

          {/* Amount & Date */}
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-slate-600">Amount (₹)</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0.01"
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setError(null);
                }}
                placeholder="0"
                className="tabular-nums mt-1.5 min-h-[46px] w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-base font-bold text-slate-900 focus:border-[#045C42] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-600">Date</span>
              <input
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setError(null);
                }}
                className="tabular-nums mt-1.5 min-h-[46px] w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-[#045C42] focus:outline-none"
              />
            </label>
          </div>

          {/* Category (editable for expenses, locked to Income for income) */}
          {type === 'expense' ? (
            <div>
              <span className="text-xs font-semibold text-slate-600">Category</span>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {EXPENSE_CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`min-h-[44px] rounded-2xl border px-2 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[#045C42] bg-[#ECFDF5] text-[#045C42]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-emerald-200/80 bg-[#ECFDF5] px-3.5 py-2.5 text-xs font-semibold text-[#045C42]">
              Category is automatically set to Income.
            </div>
          )}

          {/* Note */}
          <label className="block">
            <span className="text-xs font-semibold text-slate-600">Note / Merchant</span>
            <input
              type="text"
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                setError(null);
              }}
              placeholder={type === 'income' ? 'e.g. Monthly Salary' : 'e.g. Zomato Dinner'}
              className="mt-1.5 min-h-[46px] w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#045C42] focus:outline-none"
            />
          </label>

          {/* Recurring toggle (expense only) */}
          {type === 'expense' && (
            <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-2xl border border-slate-200/70 bg-[#F4F7FA] px-3.5 py-2">
              <div>
                <span className="block text-sm font-semibold text-slate-800">
                  Recurring monthly expense
                </span>
                <span className="block text-xs text-slate-500">
                  Used to reserve expected bills next month (e.g. rent, Wi-Fi)
                </span>
              </div>
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="h-5 w-5 rounded accent-[#045C42]"
              />
            </label>
          )}

          {/* Can I Afford This? Live preview */}
          {impact && (
            <div
              className={`rounded-2xl border p-3.5 space-y-2 ${
                impact.categoryPct.afterStatus === 'exceeded' ||
                impact.safeToSpendToday.after === 0
                  ? 'border-red-200/80 bg-[#FEF2F2]'
                  : impact.categoryPct.afterStatus === 'warning'
                    ? 'border-amber-200/80 bg-[#FFFBEB]'
                    : 'border-emerald-200/80 bg-[#ECFDF5]'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                {impact.categoryPct.afterStatus === 'exceeded' ? (
                  <AlertCircle className="h-4 w-4 text-[#991B1B]" aria-hidden="true" />
                ) : impact.categoryPct.afterStatus === 'warning' ? (
                  <AlertTriangle className="h-4 w-4 text-[#854000]" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-[#045C42]" aria-hidden="true" />
                )}
                <span>Can I Afford This?</span>
              </div>

              <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-700">
                <div className="flex items-center justify-between gap-2">
                  <span>Safe-to-Spend today</span>
                  <span className="inline-flex items-center gap-1 font-bold tabular-nums text-slate-900">
                    <span>{formatINR(impact.safeToSpendToday.before)}</span>
                    <ArrowRight className="h-3 w-3 text-slate-400" aria-hidden="true" />
                    <span
                      className={
                        impact.safeToSpendToday.after === 0 ? 'text-[#991B1B]' : 'text-[#045C42]'
                      }
                    >
                      {formatINR(impact.safeToSpendToday.after)}
                    </span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                  <span>{category} budget used</span>
                  <span className="inline-flex flex-wrap items-center justify-end gap-1 font-bold tabular-nums text-slate-900">
                    <span>
                      {impact.categoryPct.categoryBudget <= 0
                        ? impact.categoryPct.beforeAlert.isOverBudget
                          ? 'Exceeded'
                          : 'No budget'
                        : formatBudgetOverText(impact.categoryPct.beforeAlert, 'budget') ??
                          `${impact.categoryPct.beforeAlert.percentage}%`}
                    </span>
                    <ArrowRight className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                    <span
                      className={
                        impact.categoryPct.afterStatus === 'exceeded'
                          ? 'text-[#991B1B]'
                          : impact.categoryPct.afterStatus === 'warning'
                            ? 'text-[#854000]'
                            : 'text-[#045C42]'
                      }
                    >
                      {impact.categoryPct.categoryBudget <= 0
                        ? impact.categoryPct.afterAlert.isOverBudget
                          ? 'Exceeded'
                          : 'No budget'
                        : formatBudgetOverText(impact.categoryPct.afterAlert, 'budget') ??
                          `${impact.categoryPct.afterAlert.percentage}%`}
                    </span>
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span>Month-end forecast</span>
                  <span className="inline-flex items-center gap-1 font-bold tabular-nums text-slate-900">
                    <span>{formatINR(impact.forecast.before)}</span>
                    <ArrowRight className="h-3 w-3 text-slate-400" aria-hidden="true" />
                    <span>{formatINR(impact.forecast.after)}</span>
                  </span>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-2xl border border-red-200 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Submit buttons */}
          <div className="flex items-center gap-2 pt-1 pb-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] flex-1 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[48px] flex-[2] rounded-2xl bg-[#045C42] text-sm font-semibold text-white transition-colors hover:bg-emerald-900"
            >
              {editingTransaction
                ? 'Save Changes'
                : detectedMonthly
                  ? 'Continue to Subscription'
                  : type === 'income'
                    ? 'Add Income'
                    : 'Add Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
