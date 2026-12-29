/** Local-time keys, so a late dinner stays on the day it was eaten. */
export function dayKey(date: Date | string): string {
  const d = new Date(date);
  return `${monthKey(d)}-${String(d.getDate()).padStart(2, '0')}`;
}

export function monthKey(date: Date | string): string {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** First moment of the oldest month to keep, counting the current month. */
export function keepFrom(now: Date, months: number): Date {
  return new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
}
