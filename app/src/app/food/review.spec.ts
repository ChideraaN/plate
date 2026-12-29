import { FOODS, MISSING_FOODS } from '../core/food-data';
import type { Food, VisualFood } from './food-types';
import { canLearnFrom, isExtreme, learnFrom, parseLearning, suggestGrams, type Correction, type MeasuredEntry } from './learning';
import { blankItem, gramsOf, itemFromGuess, setAmount, setFood, setMeasured, setUnit, usualGrams, type ReviewContext } from './review';

const food = (id: string): Food => FOODS.find((f) => f.id === id)!;
const guess = (change: Partial<VisualFood> = {}): VisualFood => ({
  name: 'boiled rice', food_type: 'rice', method: 'volume', visual_basis: '', container: 'plate',
  inner_diameter_cm: 20, fraction_covered: 0.5, average_depth_cm: 1, pieces: null, size: null, grams: null,
  confidence: 'medium', stated_amount: null, stated_unit: null, ...change,
});
const correction = (count: number, averageRatio = 0.5): Correction => ({ person: 'A', foodType: 'rice', count, averageRatio, usualGrams: 90 });
const ctx = (corrections: Correction[] = []): ReviewContext => ({ foods: FOODS, missing: MISSING_FOODS, measures: [], corrections, person: 'A' });
const entry = (change: Partial<MeasuredEntry> = {}): MeasuredEntry => ({
  person: 'A', foodType: 'rice', measured: true, originalGrams: 200, confirmedGrams: 100,
  foodChanged: false, fromNote: false, extremeConfirmed: false, ...change,
});

describe('learning', () => {
  it('learns only from measured entries', () => {
    expect(canLearnFrom(entry())).toBe(true);
    expect(canLearnFrom(entry({ measured: false }))).toBe(false);
    expect(canLearnFrom(entry({ foodChanged: true }))).toBe(false);
    expect(canLearnFrom(entry({ fromNote: true }))).toBe(false);
    expect(canLearnFrom(entry({ originalGrams: null }))).toBe(false);
  });
  it('keeps the count, average ratio and usual portion', () => {
    const [c] = [entry(), entry({ confirmedGrams: 150 })].reduce(learnFrom, [] as Correction[]);
    expect(c).toMatchObject({ count: 2, averageRatio: 0.625, usualGrams: 125 });
  });
  it('keeps people and food types apart', () => {
    const all = [entry(), entry({ person: 'B' }), entry({ foodType: 'pasta' })].reduce(learnFrom, [] as Correction[]);
    expect(all.map((c) => c.count)).toEqual([1, 1, 1]);
  });
  it('waits for five measured meals', () => {
    expect(suggestGrams(200, correction(4))).toBe(200);
    expect(suggestGrams(200, correction(5))).toBe(100);
    expect(suggestGrams(null, correction(5))).toBeNull();
  });
  it('accepts a sevenfold overestimate but holds back likely typos', () => {
    expect(isExtreme(300, 43)).toBe(false); // the real rice test
    expect(isExtreme(200, 2000)).toBe(true);
    expect(isExtreme(200, 20)).toBe(true);
    expect(learnFrom([], entry({ confirmedGrams: 2000 }))).toEqual([]);
    expect(learnFrom([], entry({ confirmedGrams: 2000, extremeConfirmed: true }))).toHaveLength(1);
  });
  it('rejects a file that is not a backup', () => {
    expect(parseLearning('hello')).toBeNull();
    expect(parseLearning('{"corrections":[{"person":"A"}],"measures":[]}')).toBeNull();
    const good = { corrections: [correction(5)], measures: [{ id: 's', name: 'Spoon', ml: 120 }] };
    expect(parseLearning(JSON.stringify(good))).toEqual(good);
  });
});

describe('review', () => {
  it('keeps the raw guess apart from the corrected one', () => {
    const item = itemFromGuess(0, guess(), ctx([correction(5)]));
    expect(item.originalGrams).toBeCloseTo(114.7, 1);
    expect(item.suggestedGrams).toBeCloseTo(57.3, 1);
    expect(item.amount).toBe(57);
  });
  it('uses an amount from the note as it is, with no correction', () => {
    const item = itemFromGuess(0, guess({ stated_amount: 1, stated_unit: 'cup' }), ctx([correction(9)]));
    expect(item).toMatchObject({ fromNote: true, unit: 'cup', amount: 1 });
    expect(gramsOf(item, [])).toBeCloseTo(172.7, 1);
    expect(item.originalGrams).toBeCloseTo(114.7, 1);
  });
  it("asks when the note's unit can't be converted", () => {
    const item = itemFromGuess(0, guess({ name: 'goat meat', food_type: 'meat', method: 'direct', grams: 90, stated_amount: 1, stated_unit: 'cup' }), ctx());
    expect(item).toMatchObject({ amount: null, flags: ['stated-unit-unknown'] });
  });
  it('switches unit without changing the weight or marking an edit', () => {
    const item = setUnit(itemFromGuess(0, guess(), ctx()), 'cup', []);
    expect(item).toMatchObject({ unit: 'cup', amount: 0.67, edited: false });
  });
  it("never overwrites the user's amount when they change the food", () => {
    const typed = setAmount(itemFromGuess(0, guess(), ctx()), 40);
    const changed = setFood(typed, food('brown-rice'), ctx());
    expect(changed).toMatchObject({ amount: 40, unit: 'g', edited: true, foodChanged: true });
    const inCups = setFood(setAmount(setUnit(typed, 'cup', []), 1), food('goat'), ctx());
    expect(inCups.unit).toBe('g');
    expect(inCups.amount).toBe(173); // 1 cup of rice, kept as grams
  });
  it('choosing a food when none was matched is not a change', () => {
    const jollof = itemFromGuess(0, guess({ name: 'jollof rice' }), ctx());
    expect(jollof.food).toBeNull();
    const chosen = setFood(jollof, food('tomato-rice'), ctx());
    expect(chosen.foodChanged).toBe(false);
    expect(chosen.originalGrams).toBeGreaterThan(0);
  });
  it('gives hand-added foods no guess to learn from', () => {
    const item = setAmount(setFood(blankItem(0), food('white-rice'), ctx()), 80);
    expect(item.originalGrams).toBeNull();
    expect(gramsOf(item, [])).toBe(80);
  });
  it('switches to a sensible unit when measuring', () => {
    const item = itemFromGuess(0, guess(), ctx());
    expect(setMeasured(item, 'jug', []).unit).toBe('ml');
    expect(setMeasured(item, 'scale', []).unit).toBe('g');
  });
  it('offers the usual portion only after five measured meals', () => {
    expect(usualGrams(itemFromGuess(0, guess(), ctx([correction(4)])), ctx([correction(4)]))).toBeNull();
    expect(usualGrams(itemFromGuess(0, guess(), ctx([correction(5)])), ctx([correction(5)]))).toBe(90);
  });
});
