import type { Food } from './food-types';

export interface Macros {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

/** confirmed grams / 100 x the value per 100 g */
export function macrosFor(food: Food, grams: number): Macros {
  const part = grams / 100;
  return { calories: part * food.kcal, protein: part * food.protein, carbs: part * food.carbs, fat: part * food.fat };
}

export function addUp(all: Macros[]): Macros {
  const sum = (key: keyof Macros) => all.reduce((total, m) => total + m[key], 0);
  return { calories: sum('calories'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat') };
}

/** Oil listed next to a dish whose numbers already include it would be counted twice. */
export function doubleCountedFat(foods: Food[]): { fat: Food; dish: Food } | null {
  const fat = foods.find((f) => f.foodType === 'oil_fat');
  const dish = foods.find((f) => f.includesFat);
  return fat && dish ? { fat, dish } : null;
}
