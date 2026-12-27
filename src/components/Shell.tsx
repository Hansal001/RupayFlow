import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  Calendar,
  Database,
  Home,
  List,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Repeat,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { TabId } from '../types/finance';
import { formatShortDate } from '../utils/dates';

interface ShellProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenQuickAdd: () => void;
  effectiveToday: string;
  isSimulated: boolean;
  onChangeSimulatedDate: (date: string | null) => void;
  onLoadDemo: () => void;
  onRequestClearAll: () => void;
  upcomingRenewalCount: number;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'subs', label: 'Subs', icon: Repeat },
  { id: 'ledger', label: 'Ledger', icon: List },
];

export function Shell({
  activeTab,
  onSelectTab,
  onOpenQuickAdd,
  effectiveToday,
  isSimulated,
  onChangeSimulatedDate,
  onLoadDemo,
  onRequestClearAll,
  upcomingRenewalCount,
  children,
}: ShellProps) {
  const [railCollapsed, setRailCollapsed] = useState(false);

  return (
    <div className="flex min-h-dvh w-full bg-[#F4F7FA] text-slate-900">
      {/* Desktop collapsible left rail (>= 1024px) */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-dvh border-r border-slate-200/70 bg-white transition-[width] duration-200 ${
          railCollapsed ? 'lg:w-[76px]' : 'lg:w-[236px]'
        }`}
      >
        <div
          className={`flex h-16 items-center border-b border-slate-200/60 px-4 ${
            railCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {!railCollapsed && (
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ECFDF5] text-sm font-extrabold text-[#045C42]">
                ₹
              </span>
              <span>RupayFlow</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setRailCollapsed((c) => !c)}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={railCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {railCollapsed ? (
              <PanelLeftOpen className="h-5 w-5" />
            ) : (
              <PanelLeftClose className="h-5 w-5" />
            )}
          </button>
        </div>

        <nav className="flex flex-1 flex-col gap-1.5 p-3" aria-label="Main navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                title={railCollapsed ? label : undefined}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                  railCollapsed ? 'justify-center px-0' : ''
                } ${
                  active
                    ? 'bg-[#ECFDF5] text-[#045C42]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {!railCollapsed && (
                  <span className="flex flex-1 items-center justify-between">
                    <span>{label}</span>
                    {id === 'subs' && upcomingRenewalCount > 0 && (
                      <span className="tabular-nums text-xs font-bold text-[#854000]">
                        {upcomingRenewalCount} due
                      </span>
                    )}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-3">
            <button
              type="button"
              onClick={onOpenQuickAdd}
              title={railCollapsed ? 'Quick Add' : undefined}
              className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#045C42] text-sm font-semibold text-white transition-colors hover:bg-emerald-900 whitespace-nowrap ${
                railCollapsed ? 'px-0' : 'px-4'
              }`}
            >
              <Plus className="h-5 w-5 shrink-0" aria-hidden="true" />
              {!railCollapsed && <span>Quick Add</span>}
            </button>
          </div>
        </nav>

        {!railCollapsed && (
          <div className="border-t border-slate-200/60 p-4 text-xs text-slate-500">
            <p className="font-semibold text-slate-700">Local &amp; private</p>
            <p className="mt-0.5 leading-relaxed">
              Saved only in this browser. Currency formatted in INR (₹).
            </p>
          </div>
        )}
      </aside>

      {/* Main content area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Compact sticky header */}
        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/95 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-3 sm:px-5 lg:h-16 lg:px-8">
            {/* Mobile brand wordmark / Desktop active section label */}
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectTab('home')}
                className="flex items-center gap-1.5 text-sm sm:text-base font-extrabold tracking-tight text-slate-900 whitespace-nowrap lg:hidden"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#ECFDF5] text-xs font-extrabold text-[#045C42]">
                  ₹
                </span>
                <span>RupayFlow</span>
              </button>
              <span className="hidden text-lg font-bold tracking-tight text-slate-900 lg:inline whitespace-nowrap">
                {activeTab === 'home'
                  ? 'Overview'
                  : activeTab === 'analytics'
                    ? 'Analytics'
                    : activeTab === 'subs'
                      ? 'Subscriptions'
                      : 'Ledger'}
              </span>
            </div>

            {/* Compact controls: Simulated Today's Date, Load Demo, Clear All */}
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
              <label
                className={`relative flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-2xl border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  isSimulated
                    ? 'border-amber-200 bg-[#FFFBEB] text-[#854000]'
                    : 'border-slate-200/80 bg-white text-slate-700 hover:bg-slate-50'
                }`}
                title="Simulated Today's Date"
              >
                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline text-[11px] font-medium opacity-80">Today:</span>
                <span className="tabular-nums">{formatShortDate(effectiveToday)}</span>
                <input
                  type="date"
                  value={effectiveToday}
                  onChange={(e) => {
                    const next = e.target.value;
                    onChangeSimulatedDate(next || null);
                  }}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  aria-label="Simulated today's date"
                />
              </label>

              {isSimulated && (
                <button
                  type="button"
                  onClick={() => onChangeSimulatedDate(null)}
                  className="hidden sm:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-2xl border border-slate-200/80 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
                  title="Use real today's date"
                  aria-label="Reset to real today's date"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={onLoadDemo}
                className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white px-2.5 sm:px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                title="Load Demo Data"
              >
                <Database className="h-3.5 w-3.5 shrink-0 text-[#045C42]" aria-hidden="true" />
                <span className="hidden sm:inline">Load Demo Data</span>
                <span className="sm:hidden">Demo</span>
              </button>

              <button
                type="button"
                onClick={onRequestClearAll}
                className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl border border-slate-200/80 bg-white px-2.5 sm:px-3 text-xs font-semibold text-[#991B1B] transition-colors hover:bg-[#FEF2F2] whitespace-nowrap"
                title="Clear All Data"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Clear All Data</span>
                <span className="sm:hidden">Clear</span>
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable main canvas */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-3 pt-4 pb-24 sm:px-5 lg:px-8 lg:pt-6 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile sticky bottom navigation (< 1024px) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/80 bg-white/95 backdrop-blur-md pb-safe lg:hidden"
        aria-label="Mobile navigation"
      >
        <div className="mx-auto grid h-[60px] max-w-lg grid-cols-5 items-center px-1">
          <MobileNavButton
            active={activeTab === 'home'}
            label="Home"
            onClick={() => onSelectTab('home')}
            icon={<Home className="h-5 w-5" aria-hidden="true" />}
          />
          <MobileNavButton
            active={activeTab === 'analytics'}
            label="Analytics"
            onClick={() => onSelectTab('analytics')}
            icon={<BarChart3 className="h-5 w-5" aria-hidden="true" />}
          />

          {/* Raised + Quick-Add button */}
          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={onOpenQuickAdd}
              className="flex h-12 w-12 -translate-y-2.5 items-center justify-center rounded-2xl bg-[#045C42] text-white transition-transform active:scale-95 hover:bg-emerald-900"
              aria-label="Quick add transaction"
            >
              <Plus className="h-6 w-6 stroke-[2.5]" aria-hidden="true" />
            </button>
          </div>

          <MobileNavButton
            active={activeTab === 'subs'}
            label="Subs"
            badge={upcomingRenewalCount > 0 ? upcomingRenewalCount : undefined}
            onClick={() => onSelectTab('subs')}
            icon={<Repeat className="h-5 w-5" aria-hidden="true" />}
          />
          <MobileNavButton
            active={activeTab === 'ledger'}
            label="Ledger"
            onClick={() => onSelectTab('ledger')}
            icon={<List className="h-5 w-5" aria-hidden="true" />}
          />
        </div>
      </nav>
    </div>
  );
}

function MobileNavButton({
  active,
  label,
  icon,
  badge,
  onClick,
}: {
  active: boolean;
  label: string;
  icon: ReactNode;
  badge?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex min-h-[48px] min-w-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition-colors ${
        active ? 'text-[#045C42]' : 'text-slate-500 hover:text-slate-900'
      }`}
    >
      <span className="relative flex items-center justify-center">
        {icon}
        {badge !== undefined && badge > 0 && (
          <span className="tabular-nums absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#854000] px-1 text-[9px] font-bold text-white">
            {badge}
          </span>
        )}
      </span>
      <span className={`text-[10px] leading-tight whitespace-nowrap ${active ? 'font-bold' : 'font-medium'}`}>
        {label}
      </span>
    </button>
  );
}
