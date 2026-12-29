import type { FoodType, MeasuredHow, VisualFood } from '../food/food-types';

/** How foods were saved before the app did its own calorie maths. */
export interface FoodItem {
  name: string;
  amount: string;
}

export interface Nutrition {
  calories: number;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  /** Only ever filled in on old meals: foods left out of the totals. */
  unmatched: string[];
}

export interface MealFood {
  foodId: string;
  name: string;
  foodType: FoodType;
  /** Exactly what the model said, before any maths. */
  guess: VisualFood | null;
  /** From the photo only. Corrections are always learned from this one. */
  originalGrams: number | null;
  suggestedGrams: number | null;
  confirmedGrams: number;
  edited: boolean;
  foodChanged: boolean;
  fromNote: boolean;
  measuredHow: MeasuredHow | null;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface Meal {
  id: string;
  /** ISO timestamp. */
  eatenAt: string;
  nutrition: Nutrition;
  /** New meals. */
  person?: string;
  dataVersion?: string;
  foods?: MealFood[];
  /** Old meals. Shown and exported as they are, never recalculated. */
  items?: FoodItem[];
}

export function foodNames(meal: Meal): string {
  return (meal.foods ?? meal.items ?? []).map((f) => f.name).join(', ');
}
