import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  type Category,
  type CsvImportSummary,
  type Transaction,
} from '../types/finance';
import {
  exportTransactionsCsv,
  importTransactionsCsv,
  triggerCsvDownload,
} from '../utils/csv';
import { formatDisplayDate, formatINR } from '../utils/dates';
import { CategoryIcon, getCategoryIconTone } from './CategoryMeta';

interface LedgerViewProps {
  transactions: Transaction[];
  today: string;
  onAddTransaction: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onDeleteTransaction: (tx: Transaction) => void;
  onImportTransactions: (rows: Transaction[]) => void;
}

type TypeFilter = 'all' | 'expense' | 'income';

export function LedgerView({
  transactions,
  today,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  onImportTransactions,
}: LedgerViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | Category>('All');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [importSummary, setImportSummary] = useState<CsvImportSummary | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...transactions]
      .filter((t) => {
        if (typeFilter !== 'all' && t.type !== typeFilter) return false;
        if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
        if (dateFrom && t.date < dateFrom) return false;
        if (dateTo && t.date > dateTo) return false;
        if (q) {
          const hitNote = t.note.toLowerCase().includes(q);
          const hitCat = t.category.toLowerCase().includes(q);
          if (!hitNote && !hitCat) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [transactions, search, categoryFilter, typeFilter, dateFrom, dateTo]);

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const t of filtered) {
      if (t.type === 'income') income += t.amount;
      else expense += t.amount;
    }
    return { income, expense, net: income - expense };
  }, [filtered]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    categoryFilter !== 'All' ||
    typeFilter !== 'all' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const handleResetFilters = () => {
    setSearch('');
    setCategoryFilter('All');
    setTypeFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  const handleExport = () => {
    const csv = exportTransactionsCsv(transactions);
    triggerCsvDownload(`rupayflow-transactions-${today}.csv`, csv);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const { newTransactions, summary } = importTransactionsCsv(text, transactions);
      if (newTransactions.length > 0) {
        onImportTransactions(newTransactions);
      }
      setImportSummary(summary);
    } catch {
      setImportSummary({
        imported: 0,
        skipped: 0,
        rejected: 0,
        errors: ['Unable to read the selected CSV file.'],
      });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-4 lg:space-y-5">
      {/* Header & CSV actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            Ledger
          </h1>
          <p className="tabular-nums text-xs text-slate-500">
            {filtered.length} entr{filtered.length === 1 ? 'y' : 'ies'}
            <span className="mx-1.5" aria-hidden="true">·</span>
            Expenses {formatINR(totals.expense)}
            <span className="mx-1.5" aria-hidden="true">·</span>
            Income {formatINR(totals.income)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Import transactions CSV file"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Upload className="h-4 w-4 text-[#5B21B6]" aria-hidden="true" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            disabled={transactions.length === 0}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap"
          >
            <Download className="h-4 w-4 text-[#045C42]" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onAddTransaction}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-[#045C42] px-4 text-xs font-semibold text-white hover:bg-emerald-900 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add</span>
          </button>
        </div>
      </div>

      {/* CSV Import Summary */}
      {importSummary && (
        <div
          className={`rounded-2xl border p-4 text-xs ${
            importSummary.rejected > 0
              ? 'border-amber-200 bg-[#FFFBEB] text-[#854000]'
              : 'border-emerald-200 bg-[#ECFDF5] text-[#045C42]'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2">
              {importSummary.rejected > 0 ? (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <div>
                <p className="font-bold text-slate-900">CSV Import Complete</p>
                <p className="tabular-nums mt-0.5 font-semibold">
                  Imported: {importSummary.imported}
                  <span className="mx-2" aria-hidden="true">·</span>
                  Skipped: {importSummary.skipped}
                  <span className="mx-2" aria-hidden="true">·</span>
                  Rejected: {importSummary.rejected}
                </p>
                {importSummary.errors.length > 0 && (
                  <ul className="mt-2 list-disc space-y-0.5 pl-4 text-slate-700">
                    {importSummary.errors.map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setImportSummary(null)}
              className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-500 hover:bg-white/60 hover:text-slate-900"
              aria-label="Close import summary"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <section className="rounded-3xl border border-slate-200/70 bg-white p-4 space-y-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by note or category..."
            className="min-h-[44px] w-full rounded-2xl border border-slate-200 bg-[#F4F7FA] py-2 pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#045C42] focus:bg-white focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#F4F7FA] p-1">
            {(['all', 'expense', 'income'] as TypeFilter[]).map((tf) => (
              <button
                key={tf}
                type="button"
                onClick={() => setTypeFilter(tf)}
                className={`min-h-[38px] rounded-xl text-xs font-semibold capitalize transition-colors ${
                  typeFilter === tf
                    ? 'border border-slate-200/70 bg-white text-slate-900'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'All' | Category)}
            aria-label="Filter by category"
            className="min-h-[44px] rounded-2xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:border-[#045C42] focus:outline-none"
          >
            <option value="All">All categories</option>
            {EXPENSE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
            <option value="Income">Income</option>
          </select>

          <label className="flex min-h-[44px] items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 text-xs text-slate-500">
            <span className="shrink-0 font-medium">From</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="tabular-nums min-w-0 flex-1 bg-transparent font-semibold text-slate-900 focus:outline-none"
              aria-label="Filter from date"
            />
          </label>

          <label className="flex min-h-[44px] items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 text-xs text-slate-500">
            <span className="shrink-0 font-medium">To</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="tabular-nums min-w-0 flex-1 bg-transparent font-semibold text-slate-900 focus:outline-none"
              aria-label="Filter to date"
            />
          </label>
        </div>

        {hasActiveFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleResetFilters}
              className="min-h-[36px] text-xs font-semibold text-[#5B21B6] hover:underline"
            >
              Reset all filters
            </button>
          </div>
        )}
      </section>

      {/* Transactions List */}
      <section className="rounded-3xl border border-slate-200/70 bg-white p-2 sm:p-4">
        {filtered.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm font-semibold text-slate-700">
              {transactions.length === 0
                ? 'No transactions recorded yet'
                : 'No entries match your filters'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {transactions.length === 0
                ? 'Tap Add to record an expense or income, or import a CSV file.'
                : 'Try clearing search terms or expanding the date range.'}
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-4 min-h-[44px] rounded-2xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Reset Filters
              </button>
            ) : (
              <button
                type="button"
                onClick={onAddTransaction}
                className="mt-4 inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-[#045C42] px-4 text-xs font-semibold text-white hover:bg-emerald-900"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Transaction
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((tx) => (
              <li
                key={tx.id}
                className="flex min-h-[64px] items-center justify-between gap-2 rounded-2xl px-2 py-2.5 transition-colors hover:bg-[#F4F7FA]/80 sm:px-3"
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
                      <span>{tx.category}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDisplayDate(tx.date)}</span>
                      {tx.subscriptionId && (
                        <>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="font-semibold text-[#5B21B6]">Subscription</span>
                        </>
                      )}
                      {!tx.subscriptionId && tx.isRecurring && (
                        <>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className="font-semibold text-[#5B21B6]">Recurring</span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
                  <span
                    className={`tabular-nums text-sm font-extrabold sm:text-base ${
                      tx.type === 'income' ? 'text-[#045C42]' : 'text-slate-900'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '−'}
                    {formatINR(tx.amount)}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditTransaction(tx)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-white hover:text-slate-900"
                      aria-label={`Edit ${tx.note}`}
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(tx)}
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-[#991B1B] transition-colors hover:bg-[#FEF2F2]"
                      aria-label={`Delete ${tx.note}`}
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
