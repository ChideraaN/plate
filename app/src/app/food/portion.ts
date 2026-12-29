// Turns what the model saw into grams. Plain maths, nothing hidden.
import type { Food, VisualFood } from './food-types';

export type Flag =
  | 'missing-measurements'
  | 'implausible-measurements'
  | 'no-density'
  | 'no-piece-weight'
  | 'stated-unit-unknown';

export const FLAG_TEXT: Record<Flag, string> = {
  'missing-measurements': "The photo didn't give enough to go on. Please enter the amount.",
  'implausible-measurements': 'The photo estimate looks odd. Please check the amount.',
  'no-density': "We don't know how heavy a cup of this is. Please enter grams.",
  'no-piece-weight': "We don't know what one piece of this weighs. Please enter grams.",
  'stated-unit-unknown': "We can't convert the amount in your note. Please enter grams.",
};

export function areaCm2(diameterCm: number, fractionCovered: number): number {
  return Math.PI * (diameterCm / 2) ** 2 * fractionCovered;
}

export function volumeMl(area: number, averageDepthCm: number): number {
  return area * averageDepthCm; // 1 cubic cm is 1 ml
}

/**
 * A bowl gets narrower towards the bottom, so it holds less than a straight-sided
 * tub of the same width. We treat it as a cone with the tip cut off, whose base is
 * half as wide as the top: (1 + 0.5 + 0.25) / 3 = 0.583 of the tub.
 * For bowls the model gives the depth in the middle, where the food is deepest.
 * The "half as wide" is our assumption, not a sourced number.
 */
export const BOWL_BASE_WIDTH = 0.5;
export const BOWL_FACTOR = (1 + BOWL_BASE_WIDTH + BOWL_BASE_WIDTH ** 2) / 3;

/** Outside these, a measurement is flagged. It is never changed. */
const LIMITS = {
  inner_diameter_cm: [5, 40],
  fraction_covered: [0.01, 1],
  average_depth_cm: [0.2, 12],
  pieces: [0.1, 60],
  grams: [1, 1500],
} as const;

export interface PortionEstimate {
  /** From the photo only, before any learned correction. Null when we can't work it out. */
  originalGrams: number | null;
  flags: Flag[];
}

export function estimatePortion(guess: VisualFood, food: Food): PortionEstimate {
  const flags: Flag[] = [];
  const read = (key: keyof typeof LIMITS): number | null => {
    const value = guess[key];
    if (value == null || !Number.isFinite(value)) {
      if (!flags.includes('missing-measurements')) flags.push('missing-measurements');
      return null;
    }
    const [min, max] = LIMITS[key];
    if ((value < min || value > max) && !flags.includes('implausible-measurements')) flags.push('implausible-measurements');
    return value > 0 ? value : null;
  };

  if (guess.method === 'direct') return { originalGrams: read('grams'), flags };

  if (guess.method === 'count') {
    const pieces = read('pieces');
    const each = food.pieces?.[guess.size ?? 'medium'] ?? null;
    if (each == null) flags.push('no-piece-weight');
    return { originalGrams: pieces != null && each != null ? pieces * each : null, flags };
  }

  const diameter = read('inner_diameter_cm');
  const fraction = read('fraction_covered');
  const depth = read('average_depth_cm');
  if (guess.container == null && !flags.includes('missing-measurements')) flags.push('missing-measurements');
  if (food.density == null) flags.push('no-density');
  if (diameter == null || fraction == null || depth == null || guess.container == null || food.density == null) {
    return { originalGrams: null, flags };
  }
  const shape = guess.container === 'bowl' ? BOWL_FACTOR : 1;
  const grams = volumeMl(areaCm2(diameter, fraction), depth) * shape * food.density;
  if (grams > LIMITS.grams[1] && !flags.includes('implausible-measurements')) flags.push('implausible-measurements');
  return { originalGrams: grams, flags };
}
