import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  type BudgetVersion,
  type ExpenseCategory,
} from '../types/finance';
import { formatINR, formatMonthLong } from '../utils/dates';

interface BudgetEditorModalProps {
  open: boolean;
  currentMonth: string;
  activeBudget: BudgetVersion;
  onClose: () => void;
  onSave: (version: BudgetVersion) => void;
}

export function BudgetEditorModal({
  open,
  currentMonth,
  activeBudget,
  onClose,
  onSave,
}: BudgetEditorModalProps) {
  const [overall, setOverall] = useState('');
  const [byCat, setByCat] = useState<Record<ExpenseCategory, string>>({
    Food: '',
    Travel: '',
    Rent: '',
    Shopping: '',
    Bills: '',
    Other: '',
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setOverall(String(activeBudget.overallMonthly));
    setByCat({
      Food: String(activeBudget.byCategory.Food ?? 0),
      Travel: String(activeBudget.byCategory.Travel ?? 0),
      Rent: String(activeBudget.byCategory.Rent ?? 0),
      Shopping: String(activeBudget.byCategory.Shopping ?? 0),
      Bills: String(activeBudget.byCategory.Bills ?? 0),
      Other: String(activeBudget.byCategory.Other ?? 0),
    });
    setError(null);
  }, [open, activeBudget]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const categorySum = EXPENSE_CATEGORIES.reduce(
    (sum, cat) => sum + (Number(byCat[cat]) || 0),
    0
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const overallNum = Number(overall);
    if (!Number.isFinite(overallNum) || overallNum < 0) {
      setError('Overall monthly budget cannot be negative.');
      return;
    }

    const parsedByCat: Record<ExpenseCategory, number> = {
      Food: 0,
      Travel: 0,
      Rent: 0,
      Shopping: 0,
      Bills: 0,
      Other: 0,
    };

    for (const cat of EXPENSE_CATEGORIES) {
      const val = Number(byCat[cat] || 0);
      if (!Number.isFinite(val) || val < 0) {
        setError(`${cat} budget cannot be negative.`);
        return;
      }
      parsedByCat[cat] = val;
    }

    onSave({
      effectiveMonth: currentMonth,
      overallMonthly: overallNum,
      byCategory: parsedByCat,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-xs lg:items-center lg:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="budget-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200/70 bg-white lg:max-w-lg lg:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-2.5 lg:hidden">
          <div className="h-1.5 w-10 rounded-full bg-slate-200" />
        </div>

        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div>
            <h2 id="budget-modal-title" className="text-base font-bold text-slate-900">
              Edit Budgets
            </h2>
            <p className="text-xs text-slate-500">
              Applies from {formatMonthLong(currentMonth)} onward — past months stay unchanged.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close budget editor"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <label className="block rounded-2xl border border-violet-200/70 bg-[#F5F3FF] p-3.5">
            <span className="text-xs font-semibold text-[#5B21B6]">
              Overall Monthly Budget (₹)
            </span>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              value={overall}
              onChange={(e) => {
                setOverall(e.target.value);
                setError(null);
              }}
              className="tabular-nums mt-1.5 min-h-[46px] w-full rounded-2xl border border-violet-200 bg-white px-3.5 text-lg font-bold text-slate-900 focus:border-[#5B21B6] focus:outline-none"
            />
          </label>

          <div>
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">Category Limits (no carry-over)</span>
              <span className="tabular-nums text-slate-500">
                Sum: <strong className="text-slate-800">{formatINR(categorySum)}</strong>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {EXPENSE_CATEGORIES.map((cat) => (
                <label key={cat} className="block">
                  <span className="text-xs font-medium text-slate-600">{cat}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    value={byCat[cat]}
                    onChange={(e) => {
                      setByCat((prev) => ({ ...prev, [cat]: e.target.value }));
                      setError(null);
                    }}
                    className="tabular-nums mt-1 min-h-[44px] w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-[#045C42] focus:outline-none"
                  />
                </label>
              ))}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-2xl border border-red-200 bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center gap-2 pt-1 pb-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] flex-1 rounded-2xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[48px] flex-[2] rounded-2xl bg-[#045C42] text-sm font-semibold text-white hover:bg-emerald-900"
            >
              Save Budget Version
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
