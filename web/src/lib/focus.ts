/**
 * Index to focus when Tab is pressed inside a focus trap, or null to let the
 * browser move focus normally.
 */
export function trapFocusIndex(current: number, count: number, backwards: boolean): number | null {
  if (count === 0) return null;
  if (current === -1) return backwards ? count - 1 : 0;
  if (backwards && current === 0) return count - 1;
  if (!backwards && current === count - 1) return 0;
  return null;
}
