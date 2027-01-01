import { describe, expect, it } from 'vitest';
import { DAY_SCALE, NIGHT_SCALE } from '@/lib/scale';

const luminance = (hex: string) =>
  [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);

describe.each([['day', DAY_SCALE], ['night', NIGHT_SCALE]] as [string, readonly (readonly [string, string])[]][])('%s scale', (_, scale) => {
  it('has text that can be read on every colour', () => {
    for (const [background, text] of scale) {
      const [a, b] = [luminance(background), luminance(text)].sort((x, y) => y - x);
      expect((a + 0.05) / (b + 0.05), background).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('gets brighter with every step', () => {
    const light = scale.map(([background]) => luminance(background));
    expect(light).toEqual([...light].sort((a, b) => a - b));
  });
});
