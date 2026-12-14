export type BudgetStatus = 'ok' | 'warning' | 'over';

const WARNING_RATIO = 0.8;

export function budgetStatus(spentMinor: number, budgetedMinor: number): BudgetStatus {
  if (spentMinor > budgetedMinor) return 'over';
  if (budgetedMinor > 0 && spentMinor >= budgetedMinor * WARNING_RATIO) return 'warning';
  return 'ok';
}

export function budgetPercent(spentMinor: number, budgetedMinor: number): number {
  if (budgetedMinor <= 0) return spentMinor > 0 ? 100 : 0;
  return Math.min(Math.max((spentMinor / budgetedMinor) * 100, 0), 100);
}

const CHART_PALETTE = [
  '#2563eb',
  '#0ea5e9',
  '#6366f1',
  '#14b8a6',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#64748b',
];

export function chartColor(index: number, preferred?: string | null): string {
  return preferred || CHART_PALETTE[index % CHART_PALETTE.length];
}
