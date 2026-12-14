import { describe, expect, it } from 'vitest';
import { budgetPercent, budgetStatus, chartColor } from './budget';

describe('budgetStatus', () => {
  it('is ok below 80% of the budget', () => {
    expect(budgetStatus(7999, 10000)).toBe('ok');
  });

  it('warns from 80% up to the budget', () => {
    expect(budgetStatus(8000, 10000)).toBe('warning');
    expect(budgetStatus(10000, 10000)).toBe('warning');
  });

  it('is over once spend exceeds the budget', () => {
    expect(budgetStatus(10001, 10000)).toBe('over');
  });

  it('treats spend with no budget as over and no spend as ok', () => {
    expect(budgetStatus(1, 0)).toBe('over');
    expect(budgetStatus(0, 0)).toBe('ok');
  });
});

describe('budgetPercent', () => {
  it('returns the share of the budget spent', () => {
    expect(budgetPercent(2500, 10000)).toBe(25);
  });

  it('caps at 100', () => {
    expect(budgetPercent(20000, 10000)).toBe(100);
  });

  it('handles a missing budget', () => {
    expect(budgetPercent(500, 0)).toBe(100);
    expect(budgetPercent(0, 0)).toBe(0);
  });
});

describe('chartColor', () => {
  it('prefers the category colour', () => {
    expect(chartColor(0, '#123456')).toBe('#123456');
  });

  it('cycles the palette when there is no colour', () => {
    expect(chartColor(0)).toBe(chartColor(8));
    expect(chartColor(0, null)).not.toBe(chartColor(1, null));
  });
});
