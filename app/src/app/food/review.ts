// What happens to one food between the photo and pressing Save.
import { findCorrection, isExtreme, MIN_MEASURED, suggestGrams, type Correction } from './learning';
import { matchFood } from './match';
import { estimatePortion, type Flag } from './portion';
import { gramsPer, unitOptions, type Unit } from './units';
import type { Food, MeasuredHow, MissingFood, SavedMeasure, VisualFood } from './food-types';

export interface ReviewItem {
  key: number;
  /** Null for a food added by hand. */
  guess: VisualFood | null;
  food: Food | null;
  options: Food[];
  missing: MissingFood | null;
  /** The user replaced the food we had matched. */
  foodChanged: boolean;
  /** The amount came from the user's note. */
  fromNote: boolean;
  originalGrams: number | null;
  suggestedGrams: number | null;
  flags: Flag[];
  amount: number | null;
  unit: Unit;
  edited: boolean;
  measuredHow: MeasuredHow | null;
  extremeConfirmed: boolean;
}

export interface ReviewContext {
  foods: Food[];
  missing: MissingFood[];
  measures: SavedMeasure[];
  corrections: Correction[];
  person: string;
}

export function blankItem(key: number): ReviewItem {
  return {
    key, guess: null, food: null, options: [], missing: null, foodChanged: false, fromNote: false,
    originalGrams: null, suggestedGrams: null, flags: [], amount: null, unit: 'g', edited: false,
    measuredHow: null, extremeConfirmed: false,
  };
}

export function itemFromGuess(key: number, guess: VisualFood, ctx: ReviewContext): ReviewItem {
  const { food, options, missing } = matchFood(guess.name, guess.food_type, ctx.foods, ctx.missing);
  const item: ReviewItem = { ...blankItem(key), guess, options, missing };
  return food ? withEstimate(item, food, ctx) : item;
}

/** Works out the suggested amount for this food. Never used once the user has typed an amount. */
function withEstimate(item: ReviewItem, food: Food, ctx: ReviewContext): ReviewItem {
  const { guess } = item;
  if (!guess) return { ...item, food };
  const estimate = estimatePortion(guess, food);
  const next = { ...item, food, originalGrams: estimate.originalGrams, fromNote: guess.stated_amount != null };

  if (guess.stated_amount != null) {
    const each = guess.stated_unit && gramsPer(guess.stated_unit, food, guess.size, []);
    const grams = each ? guess.stated_amount * each : null;
    const flags: Flag[] = grams == null ? ['stated-unit-unknown'] : [];
    const sameUnit = guess.stated_unit === 'cup' || guess.stated_unit === 'ml' || guess.stated_unit === 'piece';
    return {
      ...next, flags, suggestedGrams: grams,
      ...(grams != null && sameUnit
        ? { unit: guess.stated_unit as Unit, amount: guess.stated_amount }
        : { unit: 'g' as Unit, amount: grams == null ? null : tidy(grams, 'g') }),
    };
  }

  const suggested = suggestGrams(estimate.originalGrams, findCorrection(ctx.corrections, ctx.person, food.foodType));
  const asPieces = guess.method === 'count' && suggested != null && suggested === estimate.originalGrams;
  return {
    ...next, flags: estimate.flags, suggestedGrams: suggested,
    unit: asPieces ? 'piece' : 'g',
    amount: suggested == null ? null : asPieces ? guess.pieces : tidy(suggested, 'g'),
  };
}

function tidy(amount: number, unit: Unit): number {
  return unit === 'g' || unit === 'ml' ? Math.round(amount) : Math.round(amount * 100) / 100;
}

export function gramsOf(item: ReviewItem, measures: SavedMeasure[]): number | null {
  if (!item.food || item.amount == null || !(item.amount > 0)) return null;
  const each = gramsPer(item.unit, item.food, item.guess?.size ?? null, measures);
  return each == null ? null : item.amount * each;
}

export function setAmount(item: ReviewItem, amount: number | null): ReviewItem {
  return { ...item, amount, edited: true, extremeConfirmed: false };
}

/** Same weight, shown another way. This isn't an edit. */
export function setUnit(item: ReviewItem, unit: Unit, measures: SavedMeasure[]): ReviewItem {
  const grams = gramsOf(item, measures);
  const each = item.food && gramsPer(unit, item.food, item.guess?.size ?? null, measures);
  if (!each) return item;
  return { ...item, unit, amount: grams == null ? item.amount : tidy(grams / each, unit) };
}

export function setFood(item: ReviewItem, food: Food, ctx: ReviewContext): ReviewItem {
  if (item.food?.id === food.id) return item;
  const next = { ...item, foodChanged: item.foodChanged || item.food != null, measuredHow: null, extremeConfirmed: false };
  if (!item.edited) return withEstimate(next, food, ctx);

  // The user typed an amount, so it stays, whatever food they pick.
  const estimate = item.guess ? estimatePortion(item.guess, food) : { originalGrams: null };
  const kept = { ...next, food, originalGrams: estimate.originalGrams, flags: [] };
  const usable = unitOptions(food, item.guess?.size ?? null, ctx.measures).some((o) => o.unit === item.unit);
  if (usable) return kept;
  const grams = gramsOf(item, ctx.measures);
  return { ...kept, unit: 'g', amount: grams == null ? item.amount : tidy(grams, 'g') };
}

export function setMeasured(item: ReviewItem, how: MeasuredHow | null, measures: SavedMeasure[]): ReviewItem {
  const next = { ...item, measuredHow: how, extremeConfirmed: false };
  if (how === 'counted') return setUnit(next, 'piece', measures);
  if (how === 'scale') return setUnit(next, 'g', measures);
  if (how === 'jug' && item.unit !== 'cup' && !item.unit.startsWith('measure:')) return setUnit(next, 'ml', measures);
  return next;
}

export function looksExtreme(item: ReviewItem, measures: SavedMeasure[]): boolean {
  const grams = gramsOf(item, measures);
  return item.measuredHow != null && !item.foodChanged && !item.fromNote && grams != null && isExtreme(item.originalGrams, grams);
}

/** Only offered as a button. It is never sent to the model. */
export function usualGrams(item: ReviewItem, ctx: ReviewContext): number | null {
  const correction = item.food && findCorrection(ctx.corrections, ctx.person, item.food.foodType);
  return correction && correction.count >= MIN_MEASURED ? Math.round(correction.usualGrams) : null;
}
