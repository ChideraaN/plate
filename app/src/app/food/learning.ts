// Learns how far off the photo guess is, from meals someone actually measured.
import type { FoodType, SavedMeasure } from './food-types';

export const MIN_MEASURED = 5;
/** Measured / guessed. A sevenfold overestimate (0.14) is real, so it has to fit inside. */
export const RATIO_LIMITS = [0.1, 8] as const;

export interface Correction {
  person: string;
  foodType: FoodType;
  /** How many measured meals this is based on. */
  count: number;
  /** Average of measured grams / originalGrams. */
  averageRatio: number;
  usualGrams: number;
}

/** Kept apart from the meal log. Clearing meals must never clear this. */
export interface Learning {
  corrections: Correction[];
  measures: SavedMeasure[];
}
export const EMPTY_LEARNING: Learning = { corrections: [], measures: [] };

export interface MeasuredEntry {
  person: string;
  foodType: FoodType;
  measured: boolean;
  originalGrams: number | null;
  confirmedGrams: number;
  foodChanged: boolean;
  fromNote: boolean;
  /** The user said an extreme amount really is right. */
  extremeConfirmed: boolean;
}

export function isExtreme(originalGrams: number | null, confirmedGrams: number): boolean {
  if (!originalGrams) return false;
  const ratio = confirmedGrams / originalGrams;
  return ratio <= RATIO_LIMITS[0] || ratio >= RATIO_LIMITS[1];
}

export function canLearnFrom(entry: MeasuredEntry): boolean {
  return (
    entry.measured &&
    !entry.foodChanged &&
    !entry.fromNote &&
    !!entry.originalGrams &&
    entry.confirmedGrams > 0 &&
    (entry.extremeConfirmed || !isExtreme(entry.originalGrams, entry.confirmedGrams))
  );
}

export function findCorrection(all: Correction[], person: string, foodType: FoodType): Correction | null {
  return all.find((c) => c.person === person && c.foodType === foodType) ?? null;
}

export function learnFrom(all: Correction[], entry: MeasuredEntry): Correction[] {
  if (!canLearnFrom(entry)) return all;
  const { person, foodType, confirmedGrams } = entry;
  // Always against the raw guess, never one we already corrected.
  const ratio = confirmedGrams / entry.originalGrams!;
  const old = findCorrection(all, person, foodType) ?? { person, foodType, count: 0, averageRatio: 0, usualGrams: 0 };
  const count = old.count + 1;
  const updated: Correction = {
    person,
    foodType,
    count,
    averageRatio: old.averageRatio + (ratio - old.averageRatio) / count,
    usualGrams: old.usualGrams + (confirmedGrams - old.usualGrams) / count,
  };
  return [...all.filter((c) => c.person !== person || c.foodType !== foodType), updated];
}

export function suggestGrams(originalGrams: number | null, correction: Correction | null): number | null {
  if (originalGrams == null) return null;
  return correction && correction.count >= MIN_MEASURED ? originalGrams * correction.averageRatio : originalGrams;
}

/** Reads a backup file. Returns null if it isn't one, so bad data never replaces good. */
export function parseLearning(text: string): Learning | null {
  try {
    const data = JSON.parse(text) as Learning;
    const number = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n > 0;
    const good =
      Array.isArray(data.corrections) &&
      Array.isArray(data.measures) &&
      data.corrections.every((c) => typeof c.person === 'string' && typeof c.foodType === 'string' && number(c.count) && number(c.averageRatio) && number(c.usualGrams)) &&
      data.measures.every((m) => typeof m.id === 'string' && typeof m.name === 'string' && number(m.ml));
    return good ? { corrections: data.corrections, measures: data.measures } : null;
  } catch {
    return null;
  }
}
