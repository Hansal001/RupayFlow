import {
  EXPENSE_CATEGORIES,
  type Category,
  type CsvImportSummary,
  type Subscription,
  type Transaction,
  type TransactionType,
} from '../types/finance';
import { isValidISODate } from './dates';

const FORMULA_PREFIX_RE = /^[=+\-@]/;

/**
 * Prevents spreadsheet formula injection by prefixing a single quote
 * to text values starting with =, +, -, or @.
 */
function sanitizeForCsvFormula(value: string): string {
  if (FORMULA_PREFIX_RE.test(value)) {
    return `'${value}`;
  }
  return value;
}

/**
 * Strips the protective leading apostrophe added by sanitizeForCsvFormula on import.
 */
function restoreFromCsvFormula(value: string): string {
  if (value.length >= 2 && value.startsWith("'") && FORMULA_PREFIX_RE.test(value.slice(1))) {
    return value.slice(1);
  }
  return value;
}

function escapeCsvCell(raw: string | number | boolean | undefined | null): string {
  if (raw === undefined || raw === null) return '';
  if (typeof raw === 'number' || typeof raw === 'boolean') {
    return String(raw);
  }
  const safe = sanitizeForCsvFormula(raw);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;
  let i = 0;

  while (i < line.length) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < line.length && line[i + 1] === '"') {
          current += '"';
          i += 2;
        } else {
          inQuotes = false;
          i += 1;
        }
      } else {
        current += ch;
        i += 1;
      }
    } else if (ch === '"') {
      inQuotes = true;
      i += 1;
    } else if (ch === ',') {
      fields.push(current);
      current = '';
      i += 1;
    } else {
      current += ch;
      i += 1;
    }
  }
  fields.push(current);
  return fields;
}

function splitCsvRecords(content: string): string[] {
  const rows: string[] = [];
  let current = '';
  let inQuotes = false;

  const normalized = content.replace(/^\uFEFF/, '');
  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];
    if (ch === '"') {
      if (inQuotes && normalized[i + 1] === '"') {
        current += '""';
        i += 1;
      } else {
        inQuotes = !inQuotes;
        current += ch;
      }
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && normalized[i + 1] === '\n') {
        i += 1;
      }
      if (current.trim().length > 0) {
        rows.push(current);
      }
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) {
    rows.push(current);
  }
  return rows;
}

export function buildDuplicateKey(tx: {
  date: string;
  type: TransactionType;
  category: Category;
  amount: number;
  note: string;
}): string {
  return `${tx.date}|${tx.type}|${tx.category}|${tx.amount}|${tx.note.trim().toLowerCase()}`;
}

export function exportTransactionsCsv(transactions: Transaction[]): string {
  const header = 'date,type,category,amount,note,isRecurring,subscriptionId';
  const sorted = [...transactions].sort((a, b) => a.date.localeCompare(b.date));
  const lines = sorted.map((t) =>
    [
      escapeCsvCell(t.date),
      escapeCsvCell(t.type),
      escapeCsvCell(t.category),
      escapeCsvCell(t.amount),
      escapeCsvCell(t.note),
      escapeCsvCell(t.isRecurring ? 'true' : 'false'),
      escapeCsvCell(t.subscriptionId ?? ''),
    ].join(',')
  );
  return [header, ...lines].join('\r\n');
}

export function exportSubscriptionsCsv(subscriptions: Subscription[]): string {
  const header = 'id,name,amount,billingCycle,category,nextRenewalDate,status,isUpiAutoPay,isFreeTrial';
  const lines = subscriptions.map((s) =>
    [
      escapeCsvCell(s.id),
      escapeCsvCell(s.name),
      escapeCsvCell(s.amount),
      escapeCsvCell(s.billingCycle),
      escapeCsvCell(s.category),
      escapeCsvCell(s.nextRenewalDate),
      escapeCsvCell(s.status),
      escapeCsvCell(s.isUpiAutoPay ? 'true' : 'false'),
      escapeCsvCell(s.isFreeTrial ? 'true' : 'false'),
    ].join(',')
  );
  return [header, ...lines].join('\r\n');
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const VALID_EXPENSE_CATEGORY_SET = new Set<string>(EXPENSE_CATEGORIES);

function parseBooleanCell(raw: string | undefined): boolean | undefined {
  if (!raw) return undefined;
  const v = raw.trim().toLowerCase();
  if (v === 'true' || v === '1' || v === 'yes') return true;
  if (v === 'false' || v === '0' || v === 'no') return false;
  return undefined;
}

export function importTransactionsCsv(
  csvText: string,
  existingTransactions: Transaction[]
): { newTransactions: Transaction[]; summary: CsvImportSummary } {
  const records = splitCsvRecords(csvText);
  if (records.length === 0) {
    return {
      newTransactions: [],
      summary: {
        imported: 0,
        skipped: 0,
        rejected: 0,
        errors: ['The CSV file is empty.'],
      },
    };
  }

  const headerCells = parseCsvLine(records[0]).map((h) => h.trim().toLowerCase());
  const required = ['date', 'type', 'category', 'amount', 'note'];
  const colIndex = new Map<string, number>();
  headerCells.forEach((h, idx) => colIndex.set(h, idx));

  const missing = required.filter((col) => !colIndex.has(col));
  if (missing.length > 0) {
    return {
      newTransactions: [],
      summary: {
        imported: 0,
        skipped: 0,
        rejected: records.length - 1,
        errors: [`Missing required columns: ${missing.join(', ')}`],
      },
    };
  }

  const dateIdx = colIndex.get('date')!;
  const typeIdx = colIndex.get('type')!;
  const catIdx = colIndex.get('category')!;
  const amtIdx = colIndex.get('amount')!;
  const noteIdx = colIndex.get('note')!;
  const recIdx = colIndex.get('isrecurring');
  const subIdx = colIndex.get('subscriptionid');

  const seenKeys = new Set<string>(existingTransactions.map((t) => buildDuplicateKey(t)));
  const newTransactions: Transaction[] = [];
  const errors: string[] = [];
  let imported = 0;
  let skipped = 0;
  let rejected = 0;

  for (let i = 1; i < records.length; i += 1) {
    const rowNum = i + 1;
    const cells = parseCsvLine(records[i]);

    const rawDate = restoreFromCsvFormula((cells[dateIdx] ?? '').trim());
    const rawType = restoreFromCsvFormula((cells[typeIdx] ?? '').trim()).toLowerCase();
    const rawCategory = restoreFromCsvFormula((cells[catIdx] ?? '').trim());
    const rawAmount = restoreFromCsvFormula((cells[amtIdx] ?? '').trim());
    const rawNote = restoreFromCsvFormula(cells[noteIdx] ?? '').trim();
    const rawRecurring = recIdx !== undefined ? restoreFromCsvFormula((cells[recIdx] ?? '').trim()) : '';
    const rawSubId = subIdx !== undefined ? restoreFromCsvFormula((cells[subIdx] ?? '').trim()) : '';

    if (!isValidISODate(rawDate)) {
      rejected += 1;
      errors.push(`Row ${rowNum}: Invalid date "${rawDate}".`);
      continue;
    }

    if (rawType !== 'expense' && rawType !== 'income') {
      rejected += 1;
      errors.push(`Row ${rowNum}: Invalid type "${rawType}".`);
      continue;
    }

    let validCategory: Category | null = null;
    if (rawType === 'income') {
      if (rawCategory === 'Income') {
        validCategory = 'Income';
      }
    } else if (VALID_EXPENSE_CATEGORY_SET.has(rawCategory)) {
      validCategory = rawCategory as Category;
    }

    if (!validCategory) {
      rejected += 1;
      errors.push(`Row ${rowNum}: Category "${rawCategory}" does not match type "${rawType}".`);
      continue;
    }

    const amount = Number(rawAmount);
    if (!rawAmount || !Number.isFinite(amount) || amount <= 0) {
      rejected += 1;
      errors.push(`Row ${rowNum}: Amount "${rawAmount}" must be greater than 0.`);
      continue;
    }

    const key = buildDuplicateKey({
      date: rawDate,
      type: rawType,
      category: validCategory,
      amount,
      note: rawNote,
    });

    if (seenKeys.has(key)) {
      skipped += 1;
      continue;
    }

    seenKeys.add(key);
    const isRecurring = parseBooleanCell(rawRecurring);
    const tx: Transaction = {
      id: `tx_csv_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}`,
      date: rawDate,
      type: rawType,
      category: validCategory,
      amount,
      note: rawNote,
      ...(isRecurring ? { isRecurring: true } : {}),
      ...(rawSubId ? { subscriptionId: rawSubId } : {}),
    };

    newTransactions.push(tx);
    imported += 1;
  }

  return {
    newTransactions,
    summary: {
      imported,
      skipped,
      rejected,
      errors: errors.slice(0, 6),
    },
  };
}
