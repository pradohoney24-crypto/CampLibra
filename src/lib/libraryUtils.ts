import type { EnrichedTransaction } from '../types/library';

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function getActiveLoanCountByBorrower(
  transactions: EnrichedTransaction[]
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.TransactionStatus === 'Borrowed') {
      const unreturnedCount = tx.Details.filter((d) => !d.ReturnDate).reduce(
        (sum, d) => sum + d.Quantity,
        0
      );
      counts.set(tx.BorrowerID, (counts.get(tx.BorrowerID) ?? 0) + unreturnedCount);
    }
  }
  return counts;
}
