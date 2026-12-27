/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnalyticsView } from './components/AnalyticsView';
import { BudgetEditorModal } from './components/BudgetEditorModal';
import { ConfirmModal } from './components/ConfirmModal';
import { HomeView } from './components/HomeView';
import { LedgerView } from './components/LedgerView';
import { QuickAddSheet } from './components/QuickAddSheet';
import { Shell } from './components/Shell';
import { SubscriptionModal } from './components/SubscriptionModal';
import { SubsView } from './components/SubsView';
import { Toast, type ToastMessage } from './components/Toast';
import type {
  AppData,
  BudgetVersion,
  Subscription,
  SubscriptionDraft,
  TabId,
  Transaction,
} from './types/finance';
import {
  computeMonthMetrics,
  isSubscriptionPaidForOccurrence,
  upsertBudgetVersion,
} from './utils/calculations';
import {
  formatDisplayDate,
  formatINR,
  formatMonthLong,
  getEffectiveToday,
  getSimulatedDate,
  setSimulatedDate,
} from './utils/dates';
import {
  createDemoData,
  DEMO_SIMULATED_DATE,
  runDevAcceptanceAssertions,
} from './utils/demoData';
import {
  getEmptyAppData,
  hasBeenInitialized,
  loadAppData,
  markInitialized,
  saveAppData,
} from './utils/storage';

function loadInitialState(): { data: AppData; simulatedDate: string | null } {
  if (!hasBeenInitialized()) {
    const demo = createDemoData();
    setSimulatedDate(DEMO_SIMULATED_DATE);
    saveAppData(demo);
    markInitialized();
    runDevAcceptanceAssertions(demo, DEMO_SIMULATED_DATE);
    return { data: demo, simulatedDate: DEMO_SIMULATED_DATE };
  }

  const stored = loadAppData();
  const sim = getSimulatedDate();
  return {
    data: stored ?? getEmptyAppData(),
    simulatedDate: sim,
  };
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export default function App() {
  const initialRef = useRef<{ data: AppData; simulatedDate: string | null } | null>(null);
  if (initialRef.current === null) {
    initialRef.current = loadInitialState();
  }

  const [data, setData] = useState<AppData>(initialRef.current.data);
  const [simulatedDate, setSimDateState] = useState<string | null>(
    initialRef.current.simulatedDate
  );
  const [activeTab, setActiveTab] = useState<TabId>('home');

  // Modals / sheets
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [subDraft, setSubDraft] = useState<SubscriptionDraft | null>(null);
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  // Toast with Undo
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, onUndo?: () => void) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = Date.now();
    setToast({ id, text, onUndo });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, onUndo ? 6000 : 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // Persist app data on every state change
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  // Single source of truth for "today" via getEffectiveToday()
  const effectiveToday = useMemo(() => {
    void simulatedDate;
    return getEffectiveToday();
  }, [simulatedDate]);

  const metrics = useMemo(
    () => computeMonthMetrics(data, effectiveToday),
    [data, effectiveToday]
  );

  const hasAnyData =
    data.transactions.length > 0 ||
    data.subscriptions.length > 0 ||
    data.budgetVersions.length > 0;

  const handleChangeSimulatedDate = useCallback(
    (nextDate: string | null) => {
      setSimulatedDate(nextDate);
      setSimDateState(nextDate);
      if (nextDate) {
        showToast(`Simulated today set to ${formatDisplayDate(nextDate)}`);
      } else {
        showToast('Using real local date');
      }
    },
    [showToast]
  );

  const handleLoadDemo = useCallback(() => {
    const demo = createDemoData();
    setSimulatedDate(DEMO_SIMULATED_DATE);
    setSimDateState(DEMO_SIMULATED_DATE);
    markInitialized();
    setData(demo);
    runDevAcceptanceAssertions(demo, DEMO_SIMULATED_DATE);
    showToast(`Loaded demo data (today set to ${formatDisplayDate(DEMO_SIMULATED_DATE)})`);
  }, [showToast]);

  const handleClearAllConfirmed = useCallback(() => {
    setClearConfirmOpen(false);
    setSimulatedDate(null);
    setSimDateState(null);
    markInitialized();
    setData(getEmptyAppData());
    showToast('All data cleared and date reset');
  }, [showToast]);

  // Transactions CRUD
  const handleSaveTransaction = useCallback(
    (payload: Omit<Transaction, 'id'>, existingId?: string) => {
      if (existingId) {
        setData((prev) => ({
          ...prev,
          transactions: prev.transactions.map((t) =>
            t.id === existingId ? { ...payload, id: existingId } : t
          ),
        }));
        showToast('Transaction updated');
      } else {
        const created: Transaction = { ...payload, id: makeId('tx') };
        setData((prev) => ({
          ...prev,
          transactions: [...prev.transactions, created],
        }));
        showToast(`Added ${payload.note} (${formatINR(payload.amount)})`);
      }
    },
    [showToast]
  );

  const handleDeleteTransaction = useCallback(
    (tx: Transaction) => {
      setData((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== tx.id),
      }));
      showToast(`Deleted "${tx.note}"`, () => {
        setData((prev) => {
          if (prev.transactions.some((t) => t.id === tx.id)) return prev;
          return { ...prev, transactions: [...prev.transactions, tx] };
        });
      });
    },
    [showToast]
  );

  const handleImportTransactions = useCallback(
    (rows: Transaction[]) => {
      setData((prev) => ({
        ...prev,
        transactions: [...prev.transactions, ...rows],
      }));
      showToast(`Imported ${rows.length} transaction${rows.length === 1 ? '' : 's'}`);
    },
    [showToast]
  );

  // Subscriptions CRUD
  const handleSaveSubscription = useCallback(
    (payload: Omit<Subscription, 'id'>, existingId?: string) => {
      if (existingId) {
        setData((prev) => ({
          ...prev,
          subscriptions: prev.subscriptions.map((s) =>
            s.id === existingId ? { ...payload, id: existingId } : s
          ),
        }));
        showToast(`Updated ${payload.name}`);
      } else {
        const created: Subscription = { ...payload, id: makeId('sub') };
        setData((prev) => ({
          ...prev,
          subscriptions: [...prev.subscriptions, created],
        }));
        showToast(`Added subscription ${payload.name}`);
      }
    },
    [showToast]
  );

  const handleToggleSubStatus = useCallback(
    (subId: string) => {
      setData((prev) => {
        const target = prev.subscriptions.find((s) => s.id === subId);
        if (!target) return prev;
        const nextStatus = target.status === 'Active' ? 'Paused' : 'Active';
        showToast(`${target.name} marked ${nextStatus}`);
        return {
          ...prev,
          subscriptions: prev.subscriptions.map((s) =>
            s.id === subId ? { ...s, status: nextStatus } : s
          ),
        };
      });
    },
    [showToast]
  );

  const handleDeleteSubscription = useCallback(
    (sub: Subscription) => {
      setData((prev) => ({
        ...prev,
        subscriptions: prev.subscriptions.filter((s) => s.id !== sub.id),
      }));
      showToast(`Deleted "${sub.name}"`, () => {
        setData((prev) => {
          if (prev.subscriptions.some((s) => s.id === sub.id)) return prev;
          return { ...prev, subscriptions: [...prev.subscriptions, sub] };
        });
      });
    },
    [showToast]
  );

  const handleMarkSubPaid = useCallback(
    (subId: string) => {
      const sub = data.subscriptions.find((s) => s.id === subId);
      if (!sub) return;
      if (isSubscriptionPaidForOccurrence(sub, data.transactions, effectiveToday)) {
        showToast(`${sub.name} is already marked paid for this cycle`);
        return;
      }
      const linkedTx: Transaction = {
        id: makeId('tx_sub'),
        date: effectiveToday,
        type: 'expense',
        category: sub.category,
        amount: sub.amount,
        note: sub.name,
        isRecurring: true,
        subscriptionId: sub.id,
      };
      setData((prev) => ({
        ...prev,
        transactions: [...prev.transactions, linkedTx],
      }));
      showToast(`Marked ${sub.name} (${formatINR(sub.amount)}) as paid`, () => {
        setData((prev) => ({
          ...prev,
          transactions: prev.transactions.filter((t) => t.id !== linkedTx.id),
        }));
      });
    },
    [data.subscriptions, data.transactions, effectiveToday, showToast]
  );

  // Versioned Budget edit (leaves past months untouched)
  const handleSaveBudgetVersion = useCallback(
    (version: BudgetVersion) => {
      setData((prev) => ({
        ...prev,
        budgetVersions: upsertBudgetVersion(prev.budgetVersions, version),
      }));
      showToast(`Saved budgets starting ${formatMonthLong(version.effectiveMonth)}`);
    },
    [showToast]
  );

  // Modal openers
  const openNewQuickAdd = useCallback(() => {
    setEditingTx(null);
    setQuickAddOpen(true);
  }, []);

  const openEditTx = useCallback((tx: Transaction) => {
    setEditingTx(tx);
    setQuickAddOpen(true);
  }, []);

  const openNewSub = useCallback(() => {
    setEditingSub(null);
    setSubDraft(null);
    setSubModalOpen(true);
  }, []);

  const openEditSub = useCallback((sub: Subscription) => {
    setEditingSub(sub);
    setSubDraft(null);
    setSubModalOpen(true);
  }, []);

  const openSubFromDraft = useCallback((draft: SubscriptionDraft) => {
    setEditingSub(null);
    setSubDraft(draft);
    setSubModalOpen(true);
  }, []);

  return (
    <Shell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      onOpenQuickAdd={openNewQuickAdd}
      effectiveToday={effectiveToday}
      isSimulated={simulatedDate !== null}
      onChangeSimulatedDate={handleChangeSimulatedDate}
      onLoadDemo={handleLoadDemo}
      onRequestClearAll={() => setClearConfirmOpen(true)}
      upcomingRenewalCount={metrics.upcomingRenewals7d.filter((r) => !r.isPaid).length}
    >
      {activeTab === 'home' && (
        <HomeView
          metrics={metrics}
          transactions={data.transactions}
          hasAnyData={hasAnyData}
          onEditBudgets={() => setBudgetModalOpen(true)}
          onNavigateTab={setActiveTab}
          onOpenQuickAdd={openNewQuickAdd}
          onEditTransaction={openEditTx}
          onMarkSubPaid={handleMarkSubPaid}
          onLoadDemo={handleLoadDemo}
        />
      )}

      {activeTab === 'analytics' && (
        <AnalyticsView
          metrics={metrics}
          transactions={data.transactions}
          today={effectiveToday}
        />
      )}

      {activeTab === 'subs' && (
        <SubsView
          subscriptions={data.subscriptions}
          transactions={data.transactions}
          metrics={metrics}
          today={effectiveToday}
          onAddSubscription={openNewSub}
          onEditSubscription={openEditSub}
          onToggleStatus={handleToggleSubStatus}
          onDeleteSubscription={handleDeleteSubscription}
          onMarkPaid={handleMarkSubPaid}
        />
      )}

      {activeTab === 'ledger' && (
        <LedgerView
          transactions={data.transactions}
          today={effectiveToday}
          onAddTransaction={openNewQuickAdd}
          onEditTransaction={openEditTx}
          onDeleteTransaction={handleDeleteTransaction}
          onImportTransactions={handleImportTransactions}
        />
      )}

      <QuickAddSheet
        open={quickAddOpen}
        data={data}
        today={effectiveToday}
        editingTransaction={editingTx}
        onClose={() => {
          setQuickAddOpen(false);
          setEditingTx(null);
        }}
        onSaveTransaction={handleSaveTransaction}
        onOpenSubscriptionDraft={openSubFromDraft}
      />

      <SubscriptionModal
        open={subModalOpen}
        today={effectiveToday}
        editingSubscription={editingSub}
        draft={subDraft}
        onClose={() => {
          setSubModalOpen(false);
          setEditingSub(null);
          setSubDraft(null);
        }}
        onSave={handleSaveSubscription}
      />

      <BudgetEditorModal
        open={budgetModalOpen}
        currentMonth={metrics.currentMonth}
        activeBudget={metrics.budgetVersion}
        onClose={() => setBudgetModalOpen(false)}
        onSave={handleSaveBudgetVersion}
      />

      <ConfirmModal
        open={clearConfirmOpen}
        title="Clear all data?"
        description="This permanently removes all transactions, subscriptions, and budget versions stored in this browser, and resets the simulated date to today. Demo data will not reload automatically."
        confirmLabel="Clear All Data"
        destructive
        onConfirm={handleClearAllConfirmed}
        onCancel={() => setClearConfirmOpen(false)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </Shell>
  );
}
