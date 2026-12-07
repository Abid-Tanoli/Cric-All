import { describe, expect, it } from 'vitest';
import { contrastWithWhite, heroColour } from '../utils/heroColour';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

describe('heroColour', () => {
  it('keeps a dark team colour as it is', () => {
    expect(heroColour('#14213d')).toBe('#14213d');
    expect(heroColour('#0b6623')).toBe('#0b6623');
  });

  it('darkens light team colours until white text reads at 4.5:1', () => {
    for (const colour of ['#ffc20e', '#ffffff', '#f5f5dc', '#ff6b35', '#7fffd4']) {
      const out = heroColour(colour);
      expect(out).not.toBe(colour);
      expect(contrastWithWhite(rgb(out))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('falls back to Night Ink for a missing or broken colour', () => {
    expect(heroColour(undefined)).toBe('#14213d');
    expect(heroColour('red')).toBe('#14213d');
    expect(heroColour('#abc')).toMatch(/^#[0-9a-f]{6}$/);
  });
});
