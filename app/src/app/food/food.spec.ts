import { FOODS, MISSING_FOODS } from '../core/food-data';
import { addUp, doubleCountedFat, macrosFor } from './calories';
import type { Food, VisualFood } from './food-types';
import { matchFood, searchFoods } from './match';
import { areaCm2, BOWL_FACTOR, estimatePortion, volumeMl } from './portion';
import { gramsPer, measuringMethods, ML_PER_CUP, unitOptions } from './units';

const food = (id: string): Food => FOODS.find((f) => f.id === id)!;
const guess = (change: Partial<VisualFood> = {}): VisualFood => ({
  name: 'boiled rice', food_type: 'rice', method: 'volume', visual_basis: 'A thin layer beside a fork.',
  container: 'plate', inner_diameter_cm: 20, fraction_covered: 0.25, average_depth_cm: 1,
  pieces: null, size: null, grams: null, confidence: 'medium', stated_amount: null, stated_unit: null, ...change,
});

describe('food data', () => {
  it('uses cooked values for starches', () => {
    for (const f of FOODS.filter((x) => ['rice', 'pasta', 'potato', 'swallow', 'yam_plantain'].includes(x.foodType))) {
      expect(f.state, f.id).toBe('cooked');
      expect(f.kcal, f.id).toBeLessThan(400);
    }
    expect(food('white-rice').kcal).toBeLessThan(150); // dry rice is about 350
  });
  it('says where every value came from', () => {
    for (const f of FOODS) {
      expect(f.nutrientSource, f.id).toBeTruthy();
      if (f.density != null) expect(f.densitySource, f.id).toBeTruthy();
      if (f.pieces) expect(f.piecesSource, f.id).toBeTruthy();
    }
  });
});

describe('units', () => {
  it('converts cups, ml and saved measures with the density', () => {
    const rice = food('white-rice');
    const spoon = { id: 's', name: 'My rice spoon', ml: 120 };
    expect(gramsPer('g', rice, null, [])).toBe(1);
    expect(gramsPer('cup', rice, null, [])).toBeCloseTo(ML_PER_CUP * 0.73);
    expect(gramsPer('tbsp', rice, null, [])! * 16).toBeCloseTo(ML_PER_CUP * 0.73);
    expect(gramsPer('measure:s', rice, null, [spoon])).toBeCloseTo(120 * 0.73);
  });
  it('only offers units it can convert', () => {
    expect(unitOptions(food('white-rice'), null, []).map((o) => o.unit)).toEqual(['g', 'ml', 'cup']);
    expect(unitOptions(food('boiled-egg'), null, []).map((o) => o.unit)).toEqual(['g', 'piece']);
    expect(unitOptions(food('goat'), null, []).map((o) => o.unit)).toEqual(['g']);
  });
  it('never offers a jug for meat, fish or whole pieces', () => {
    expect(measuringMethods(food('white-rice'), 'g', false)).toContain('jug');
    for (const id of ['steak', 'cod', 'boiled-egg', 'white-bread', 'stewed-chicken']) {
      expect(measuringMethods(food(id), 'g', false), id).not.toContain('jug');
    }
    expect(measuringMethods(food('boiled-potato'), 'g', true)).not.toContain('jug'); // whole potatoes
    expect(measuringMethods(food('mashed-potato'), 'g', false)).toContain('jug');
  });
});

describe('portion maths', () => {
  it('works out area and volume', () => {
    expect(areaCm2(20, 1)).toBeCloseTo(314.16, 1);
    expect(volumeMl(areaCm2(20, 0.25), 2)).toBeCloseTo(157.08, 1);
  });
  it('turns a plate estimate into grams', () => {
    // a quarter of a 20 cm plate, 1 cm deep = 78.5 ml, about a third of a cup
    expect(estimatePortion(guess(), food('white-rice'))).toEqual({ originalGrams: expect.closeTo(78.54 * 0.73, 1), flags: [] });
  });
  it('allows for sloping sides in a bowl', () => {
    const plate = estimatePortion(guess(), food('white-rice')).originalGrams!;
    const bowl = estimatePortion(guess({ container: 'bowl' }), food('white-rice')).originalGrams!;
    expect(bowl / plate).toBeCloseTo(BOWL_FACTOR);
    expect(BOWL_FACTOR).toBeCloseTo(0.583, 3);
  });
  it('counts pieces and passes direct grams through', () => {
    expect(estimatePortion(guess({ method: 'count', pieces: 2 }), food('boiled-egg')).originalGrams).toBe(100);
    expect(estimatePortion(guess({ method: 'direct', grams: 90 }), food('steak')).originalGrams).toBe(90);
  });
  it('flags missing data and gives no number', () => {
    expect(estimatePortion(guess({ average_depth_cm: null }), food('white-rice'))).toEqual({ originalGrams: null, flags: ['missing-measurements'] });
    expect(estimatePortion(guess(), food('fried-yam'))).toEqual({ originalGrams: null, flags: ['no-density'] });
    expect(estimatePortion(guess({ method: 'count', pieces: 2 }), food('goat')).flags).toEqual(['no-piece-weight']);
  });
  it('flags odd numbers without changing them', () => {
    const odd = estimatePortion(guess({ fraction_covered: 1.5 }), food('white-rice'));
    expect(odd.flags).toEqual(['implausible-measurements']);
    expect(odd.originalGrams).toBeCloseTo(78.54 * 6 * 0.73, 0);
  });
});

describe('matching', () => {
  const match = (name: string, type: VisualFood['food_type'] = 'other') => matchFood(name, type, FOODS, MISSING_FOODS);
  it('matches everyday names', () => {
    const cases: [string, VisualFood['food_type'], string][] = [
      ['steamed white rice', 'rice', 'white-rice'], ['grilled chicken thigh', 'poultry', 'chicken-thigh'],
      ['boiled potatoes', 'potato', 'boiled-potato'], ['spaghetti', 'pasta', 'spaghetti'], ['fried plantain', 'yam_plantain', 'fried-plantain'],
      ['pounded yam', 'swallow', 'pounded-yam'], ['milk chocolate', 'sweets', 'milk-chocolate'], ['okra soup', 'soup_stew', 'okra-soup'],
      ['boiled eggs', 'egg', 'boiled-egg'], ['chips', 'potato', 'chips'], ['moin moin', 'beans', 'cowpea-steamed'],
    ];
    for (const [name, type, id] of cases) expect(match(name, type).food?.id, name).toBe(id);
  });
  it('says when a dish is missing and never picks for you', () => {
    for (const name of ['jollof rice', 'jollof rice with peas', 'egusi soup', 'eba', 'beef suya']) {
      const result = match(name);
      expect(result.food, name).toBeNull();
      expect(result.missing, name).not.toBeNull();
      expect(result.options.length, name).toBeGreaterThan(0);
    }
    expect(match('jollof spaghetti', 'pasta').food?.id).toBe('jollof-spaghetti');
  });
  it('offers options when unsure, and nothing for nonsense', () => {
    expect(match('grilled chicken in creamy mushroom sauce', 'poultry').food).toBeNull();
    expect(match('grilled chicken in creamy mushroom sauce', 'poultry').options.length).toBeGreaterThan(0);
    expect(match('zzz').options).toEqual([]);
  });
  it('searches by the start of a word', () => {
    expect(searchFoods('plan', FOODS).map((f) => f.id)).toContain('fried-plantain');
  });
});

describe('calories', () => {
  it('uses confirmed grams and the value per 100 g', () => {
    expect(macrosFor(food('white-rice'), 50).calories).toBeCloseTo(64.5);
    const total = addUp([macrosFor(food('white-rice'), 100), macrosFor(food('boiled-egg'), 50)]);
    expect(total.calories).toBeCloseTo(129 + 71.5);
  });
  it('spots oil that would be counted twice', () => {
    expect(doubleCountedFat([food('okra-soup'), food('palm-oil')])?.dish.id).toBe('okra-soup');
    expect(doubleCountedFat([food('white-rice'), food('palm-oil')])).toBeNull();
  });
});
