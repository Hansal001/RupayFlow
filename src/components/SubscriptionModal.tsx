import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  type BillingCycle,
  type ExpenseCategory,
  type Subscription,
  type SubscriptionDraft,
  type SubscriptionStatus,
} from '../types/finance';
import { isValidISODate } from '../utils/dates';

interface SubscriptionModalProps {
  open: boolean;
  today: string;
  editingSubscription: Subscription | null;
  draft: SubscriptionDraft | null;
  onClose: () => void;
  onSave: (sub: Omit<Subscription, 'id'>, existingId?: string) => void;
}

export function SubscriptionModal({
  open,
  today,
  editingSubscription,
  draft,
  onClose,
  onSave,
}: SubscriptionModalProps) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('Monthly');
  const [category, setCategory] = useState<ExpenseCategory>('Bills');
  const [nextRenewalDate, setNextRenewalDate] = useState(today);
  const [status, setStatus] = useState<SubscriptionStatus>('Active');
  const [isUpiAutoPay, setIsUpiAutoPay] = useState(false);
  const [isFreeTrial, setIsFreeTrial] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingSubscription) {
      setName(editingSubscription.name);
      setAmount(String(editingSubscription.amount));
      setBillingCycle(editingSubscription.billingCycle);
      setCategory(editingSubscription.category);
      setNextRenewalDate(editingSubscription.nextRenewalDate);
      setStatus(editingSubscription.status);
      setIsUpiAutoPay(Boolean(editingSubscription.isUpiAutoPay));
      setIsFreeTrial(Boolean(editingSubscription.isFreeTrial));
    } else if (draft) {
      setName(draft.name);
      setAmount(String(draft.amount));
      setBillingCycle(draft.billingCycle);
      setCategory(draft.category);
      setNextRenewalDate(draft.nextRenewalDate || today);
      setStatus(draft.status);
      setIsUpiAutoPay(draft.isUpiAutoPay);
      setIsFreeTrial(draft.isFreeTrial);
    } else {
      setName('');
      setAmount('');
      setBillingCycle('Monthly');
      setCategory('Bills');
      setNextRenewalDate(today);
      setStatus('Active');
      setIsUpiAutoPay(false);
      setIsFreeTrial(false);
    }
    setError(null);
  }, [open, editingSubscription, draft, today]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Subscription name is required.');
      return;
    }
    const amt = Number(amount);
    if (!amount.trim() || !Number.isFinite(amt) || amt <= 0) {
      setError('Amount must be greater than ₹0.');
      return;
    }
    if (!isValidISODate(nextRenewalDate)) {
      setError('Please pick a valid anchor renewal date.');
      return;
    }

    onSave(
      {
        name: trimmedName,
        amount: amt,
        billingCycle,
        category,
        nextRenewalDate,
        status,
        ...(isUpiAutoPay ? { isUpiAutoPay: true } : {}),
        ...(isFreeTrial ? { isFreeTrial: true } : {}),
      },
      editingSubscription?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 backdrop-blur-xs lg:items-center lg:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sub-modal-title"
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
          <h2 id="sub-modal-title" className="text-base font-bold text-slate-900">
            {editingSubscription ? 'Edit Subscription' : 'New Subscription'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close subscription modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <label className="block">
            <span className="text-xs font-semibold text-slate-600">Plan Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder="e.g. Netflix India, Spotify Premium"
              className="mt-1.5 min-h-[46px] w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#045C42] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs font-semibold text-slate-600">Amount (₹)</span>
              <input
                type="number"
                inputMode="decimal"
                step="any"
                min="0.01"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  setError(null);
                }}
                placeholder="149"
                className="tabular-nums mt-1.5 min-h-[46px] w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-base font-bold text-slate-900 focus:border-[#045C42] focus:outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs font-semibold text-slate-600">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="mt-1.5 min-h-[46px] w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 focus:border-[#045C42] focus:outline-none"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="text-xs font-semibold text-slate-600">Billing Cycle</span>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-2xl bg-[#F4F7FA] p-1">
                {(['Monthly', 'Yearly'] as BillingCycle[]).map((cycle) => (
                  <button
                    key={cycle}
                    type="button"
                    onClick={() => setBillingCycle(cycle)}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold transition-colors ${
                      billingCycle === cycle
                        ? 'border border-slate-200/70 bg-white text-slate-900'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cycle}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-600">Status</span>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-2xl bg-[#F4F7FA] p-1">
                {(['Active', 'Paused'] as SubscriptionStatus[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatus(st)}
                    className={`min-h-[38px] rounded-xl text-xs font-semibold transition-colors ${
                      status === st
                        ? 'border border-slate-200/70 bg-white text-slate-900'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-semibold text-slate-600">
              Anchor Renewal Date {isFreeTrial ? '(Trial ends on)' : ''}
            </span>
            <input
              type="date"
              value={nextRenewalDate}
              onChange={(e) => {
                setNextRenewalDate(e.target.value);
                setError(null);
              }}
              className="tabular-nums mt-1.5 min-h-[46px] w-full rounded-2xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 focus:border-[#045C42] focus:outline-none"
            />
            <span className="mt-1 block text-[11px] text-slate-500">
              Stored as the billing anchor (keeps day-of-month across 28/29/30/31-day months).
            </span>
          </label>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-2 rounded-2xl border border-slate-200/70 bg-[#F5F3FF] px-3.5 py-2">
              <span className="text-xs font-semibold text-[#5B21B6]">UPI AutoPay</span>
              <input
                type="checkbox"
                checked={isUpiAutoPay}
                onChange={(e) => setIsUpiAutoPay(e.target.checked)}
                className="h-4.5 w-4.5 rounded accent-[#5B21B6]"
              />
            </label>

            <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-2 rounded-2xl border border-slate-200/70 bg-[#FFFBEB] px-3.5 py-2">
              <span className="text-xs font-semibold text-[#854000]">Free Trial</span>
              <input
                type="checkbox"
                checked={isFreeTrial}
                onChange={(e) => setIsFreeTrial(e.target.checked)}
                className="h-4.5 w-4.5 rounded accent-[#854000]"
              />
            </label>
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
              {editingSubscription ? 'Save Subscription' : 'Add Subscription'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
