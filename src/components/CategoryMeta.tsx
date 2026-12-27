import {
  AlertCircle,
  AlertTriangle,
  ArrowDownLeft,
  Car,
  CheckCircle2,
  Home,
  Package,
  ReceiptText,
  ShoppingBag,
  Utensils,
} from 'lucide-react';
import type { BudgetAlert, Category } from '../types/finance';
import { formatBudgetOverText } from '../utils/calculations';

export function CategoryIcon({
  category,
  className = 'h-4 w-4',
}: {
  category: Category;
  className?: string;
}) {
  switch (category) {
    case 'Food':
      return <Utensils className={className} aria-hidden="true" />;
    case 'Travel':
      return <Car className={className} aria-hidden="true" />;
    case 'Rent':
      return <Home className={className} aria-hidden="true" />;
    case 'Shopping':
      return <ShoppingBag className={className} aria-hidden="true" />;
    case 'Bills':
      return <ReceiptText className={className} aria-hidden="true" />;
    case 'Income':
      return <ArrowDownLeft className={className} aria-hidden="true" />;
    default:
      return <Package className={className} aria-hidden="true" />;
  }
}

export function getCategoryIconTone(category: Category): string {
  switch (category) {
    case 'Food':
      return 'bg-[#ECFDF5] text-[#045C42]';
    case 'Rent':
      return 'bg-[#F5F3FF] text-[#5B21B6]';
    case 'Shopping':
      return 'bg-[#FEF2F2] text-[#991B1B]';
    case 'Travel':
      return 'bg-sky-50 text-sky-800';
    case 'Bills':
      return 'bg-[#FFFBEB] text-[#854000]';
    case 'Income':
      return 'bg-[#ECFDF5] text-[#045C42]';
    default:
      return 'bg-slate-100 text-slate-700';
  }
}

export function AlertLabel({
  alert,
  targetLabel = 'budget',
  showDetailInline = false,
}: {
  alert: BudgetAlert;
  targetLabel?: string;
  showDetailInline?: boolean;
}) {
  const tone =
    alert.status === 'exceeded'
      ? 'text-[#991B1B]'
      : alert.status === 'warning'
        ? 'text-[#854000]'
        : 'text-[#045C42]';

  const Icon =
    alert.status === 'exceeded'
      ? AlertCircle
      : alert.status === 'warning'
        ? AlertTriangle
        : CheckCircle2;

  const overText = showDetailInline ? formatBudgetOverText(alert, targetLabel) : null;

  if (alert.isLimitReached && showDetailInline) {
    return (
      <span className={`inline-flex flex-wrap items-center gap-1 text-xs font-semibold ${tone}`}>
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Exceeded · 100% used (limit reached)</span>
      </span>
    );
  }

  if (overText) {
    return (
      <span className={`inline-flex flex-wrap items-center gap-1 text-xs font-semibold ${tone}`}>
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {alert.label} · {overText}
        </span>
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${tone}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{alert.label}</span>
      {alert.percentage !== null && (
        <span className="tabular-nums">· {alert.percentage}%</span>
      )}
    </span>
  );
}
