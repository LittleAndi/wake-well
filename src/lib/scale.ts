import type { CSSProperties } from 'react';

/** Alertness 1 to 10 as [background, text]. Every pair passes WCAG AA (see scale.test.ts). */
export const DAY_SCALE = [
  ['#12343b', '#ffffff'], ['#14494f', '#ffffff'], ['#165e63', '#ffffff'], ['#24746d', '#ffffff'], ['#2f806b', '#ffffff'],
  ['#57a06e', '#10262b'], ['#86b55f', '#10262b'], ['#b3c855', '#10262b'], ['#d9d658', '#10262b'], ['#ffe45c', '#10262b'],
] as const;

/** The same scale for a dark room. */
export const NIGHT_SCALE = [
  ['#0e282d', '#f1e3cc'], ['#0f383d', '#f1e3cc'], ['#114547', '#f1e3cc'], ['#184f49', '#f1e3cc'], ['#1e5544', '#f1e3cc'],
  ['#30583d', '#f1e3cc'], ['#465d31', '#f1e3cc'], ['#58632a', '#f1e3cc'], ['#8a893a', '#080e10'], ['#a3923c', '#080e10'],
] as const;

/** Averages are rounded to the nearest step. */
export const scaleStyle = (value: number, night = false): CSSProperties => {
  const step = Math.min(10, Math.max(1, Math.round(value)));
  const [background, color] = (night ? NIGHT_SCALE : DAY_SCALE)[step - 1];
  return { background, color };
};
