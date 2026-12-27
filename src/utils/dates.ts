import type { BillingCycle } from '../types/finance';

export const SIMULATED_DATE_STORAGE_KEY = 'rupayflow_simulated_date_v1';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MONTH_RE = /^(\d{4})-(\d{2})$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getRealLocalToday(): string {
  return formatLocalDate(new Date());
}

export function daysInMonth(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

export function isValidISODate(value: string): boolean {
  const match = ISO_DATE_RE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return false;
  if (day < 1 || day > daysInMonth(year, month)) return false;
  return true;
}

export function isValidMonthKey(value: string): boolean {
  const match = ISO_MONTH_RE.exec(value);
  if (!match) return false;
  const month = Number(match[2]);
  return month >= 1 && month <= 12;
}

export function parseLocalDateParts(dateStr: string): {
  year: number;
  month: number;
  day: number;
} {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function parseLocalDate(dateStr: string): Date {
  const { year, month, day } = parseLocalDateParts(dateStr);
  return new Date(year, month - 1, day);
}

export function getSimulatedDate(): string | null {
  try {
    const raw = window.localStorage.getItem(SIMULATED_DATE_STORAGE_KEY);
    if (raw && isValidISODate(raw)) {
      return raw;
    }
    return null;
  } catch {
    return null;
  }
}

export function setSimulatedDate(dateStr: string | null): void {
  try {
    if (dateStr && isValidISODate(dateStr)) {
      window.localStorage.setItem(SIMULATED_DATE_STORAGE_KEY, dateStr);
    } else {
      window.localStorage.removeItem(SIMULATED_DATE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private mode failures
  }
}

/**
 * Single source of truth for "today" across the entire app.
 * Never uses toISOString() (which shifts dates around midnight in IST).
 */
export function getEffectiveToday(): string {
  return getSimulatedDate() ?? getRealLocalToday();
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function parseMonthKey(monthKey: string): { year: number; month: number } {
  const [y, m] = monthKey.split('-').map(Number);
  return { year: y, month: m };
}

export function getMonthStart(monthKey: string): string {
  return `${monthKey}-01`;
}

export function getMonthEnd(monthKey: string): string {
  const { year, month } = parseMonthKey(monthKey);
  return `${monthKey}-${pad2(daysInMonth(year, month))}`;
}

export function getNextMonthKey(monthKey: string): string {
  const { year, month } = parseMonthKey(monthKey);
  if (month === 12) return `${year + 1}-01`;
  return `${year}-${pad2(month + 1)}`;
}

export function getPrevMonthKey(monthKey: string): string {
  const { year, month } = parseMonthKey(monthKey);
  if (month === 1) return `${year - 1}-12`;
  return `${year}-${pad2(month - 1)}`;
}

export function compareDates(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function addDays(dateStr: string, deltaDays: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + deltaDays);
  return formatLocalDate(d);
}

export function diffDays(fromDateStr: string, toDateStr: string): number {
  const a = parseLocalDate(fromDateStr);
  const b = parseLocalDate(toDateStr);
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((utcB - utcA) / 86_400_000);
}

/**
 * Adds whole months to an anchor date while clamping to end of month.
 * Always pass the original anchor day to preserve 31 Jan -> 28/29 Feb -> 31 Mar.
 */
export function addWholeMonthsFromAnchor(anchorDateStr: string, monthsToAdd: number): string {
  const { year, month, day } = parseLocalDateParts(anchorDateStr);
  const totalMonths = year * 12 + (month - 1) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = (totalMonths % 12) + 1;
  const maxDay = daysInMonth(targetYear, targetMonth);
  const clampedDay = Math.min(day, maxDay);
  return `${targetYear}-${pad2(targetMonth)}-${pad2(clampedDay)}`;
}

export function addWholeCyclesFromAnchor(
  anchorDateStr: string,
  billingCycle: BillingCycle,
  cycleOffset: number
): string {
  const stepMonths = billingCycle === 'Monthly' ? 1 : 12;
  return addWholeMonthsFromAnchor(anchorDateStr, cycleOffset * stepMonths);
}

/**
 * Computes the next occurrence on or after `refDateStr` by adding/subtracting whole cycles
 * from the stored anchor `anchorDateStr` without mutating the anchor.
 */
export function getNextOccurrenceOnOrAfter(
  anchorDateStr: string,
  billingCycle: BillingCycle,
  refDateStr: string
): { date: string; cycleOffset: number } {
  if (!isValidISODate(anchorDateStr)) {
    return { date: refDateStr, cycleOffset: 0 };
  }

  let offset = 0;
  let candidate = anchorDateStr;

  if (candidate < refDateStr) {
    // Jump close to refDateStr to avoid long loops for very old anchors
    const a = parseLocalDateParts(anchorDateStr);
    const r = parseLocalDateParts(refDateStr);
    const monthDiff = (r.year - a.year) * 12 + (r.month - a.month);
    const stepMonths = billingCycle === 'Monthly' ? 1 : 12;
    offset = Math.max(0, Math.floor(monthDiff / stepMonths) - 1);
    candidate = addWholeCyclesFromAnchor(anchorDateStr, billingCycle, offset);

    while (candidate < refDateStr) {
      offset += 1;
      candidate = addWholeCyclesFromAnchor(anchorDateStr, billingCycle, offset);
    }
  } else {
    // Allow checking exact anchor or earlier cycles if anchor is far in the future?
    // Keep next occurrence on or after today; if anchor itself is in the future,
    // check whether stepping back still stays >= today.
    while (true) {
      const prevCandidate = addWholeCyclesFromAnchor(anchorDateStr, billingCycle, offset - 1);
      if (prevCandidate >= refDateStr) {
        offset -= 1;
        candidate = prevCandidate;
      } else {
        break;
      }
    }
  }

  return { date: candidate, cycleOffset: offset };
}

/**
 * Returns the (prevOccurrence, occurrence] window for the upcoming renewal on or after `refDateStr`.
 * A payment dated inside (prevOccurrence, occurrence] counts as paid for that billing cycle.
 */
export function getBillingCycleWindow(
  anchorDateStr: string,
  billingCycle: BillingCycle,
  refDateStr: string
): { prevOccurrence: string; occurrence: string } {
  const { date: occurrence, cycleOffset } = getNextOccurrenceOnOrAfter(
    anchorDateStr,
    billingCycle,
    refDateStr
  );
  const prevOccurrence = addWholeCyclesFromAnchor(anchorDateStr, billingCycle, cycleOffset - 1);
  return { prevOccurrence, occurrence };
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatINR(value: number): string {
  const normalized = Object.is(value, -0) ? 0 : Math.round(value);
  return inrFormatter.format(normalized);
}

export function formatSignedINR(value: number): string {
  const rounded = Math.round(value);
  if (rounded > 0) return `+${inrFormatter.format(rounded)}`;
  if (rounded < 0) return `−${inrFormatter.format(Math.abs(rounded))}`;
  return inrFormatter.format(0);
}

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTH_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatShortDate(dateStr: string): string {
  if (!isValidISODate(dateStr)) return dateStr;
  const { month, day } = parseLocalDateParts(dateStr);
  return `${day} ${MONTH_SHORT[month - 1]}`;
}

export function formatDisplayDate(dateStr: string): string {
  if (!isValidISODate(dateStr)) return dateStr;
  const { year, month, day } = parseLocalDateParts(dateStr);
  return `${day} ${MONTH_SHORT[month - 1]} ${year}`;
}

export function formatMonthShort(monthKey: string): string {
  if (!isValidMonthKey(monthKey)) return monthKey;
  const { year, month } = parseMonthKey(monthKey);
  return `${MONTH_SHORT[month - 1]} '${String(year).slice(2)}`;
}

export function formatMonthLong(monthKey: string): string {
  if (!isValidMonthKey(monthKey)) return monthKey;
  const { year, month } = parseMonthKey(monthKey);
  return `${MONTH_LONG[month - 1]} ${year}`;
}

export function formatDayOrdinal(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}
