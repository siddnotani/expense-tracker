import { describe, expect, it } from 'vitest';
import { trapFocusIndex } from './focus';

describe('trapFocusIndex', () => {
  it('wraps from the last element to the first', () => {
    expect(trapFocusIndex(2, 3, false)).toBe(0);
  });
  it('wraps from the first element to the last on Shift+Tab', () => {
    expect(trapFocusIndex(0, 3, true)).toBe(2);
  });
  it('lets the browser handle moves inside the trap', () => {
    expect(trapFocusIndex(1, 3, false)).toBeNull();
    expect(trapFocusIndex(1, 3, true)).toBeNull();
  });
  it('pulls focus back in when it is outside the trap', () => {
    expect(trapFocusIndex(-1, 3, false)).toBe(0);
    expect(trapFocusIndex(-1, 3, true)).toBe(2);
  });
  it('does nothing when there is nothing to focus', () => {
    expect(trapFocusIndex(-1, 0, false)).toBeNull();
  });
});
