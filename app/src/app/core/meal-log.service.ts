import { computed, inject, Injectable, signal } from '@angular/core';
import { dayKey, keepFrom, monthKey } from './dates';
import { newId } from './id';
import { Meal } from './models';
import { PlateStore } from './plate-store';

export const MONTHS_KEPT = 3;

export interface DayTotal {
  day: string;
  calories: number;
}
export interface MonthTotal {
  month: string;
  averagePerDay: number;
  days: DayTotal[];
}

/** The food log the screens read from. PlateStore decides where it is kept. */
@Injectable({ providedIn: 'root' })
export class MealLogService {
  private readonly store = inject(PlateStore);
  private readonly _meals = signal<Meal[]>([]);
  private readonly loaded = this.load();
  /** Newest first. */
  readonly meals = this._meals.asReadonly();

  readonly months = computed<MonthTotal[]>(() => {
    const days = new Map<string, number>();
    for (const meal of this.meals()) {
      const day = dayKey(meal.eatenAt);
      days.set(day, (days.get(day) ?? 0) + meal.nutrition.calories);
    }
    const months = new Map<string, DayTotal[]>();
    for (const [day, calories] of days) {
      const month = day.slice(0, 7);
      months.set(month, [...(months.get(month) ?? []), { day, calories }]);
    }
    return [...months].map(([month, list]) => ({
      month,
      days: list,
      // Only days with something logged count towards the average.
      averagePerDay: list.reduce((sum, d) => sum + d.calories, 0) / list.length,
    }));
  });

  async add(meal: Omit<Meal, 'id' | 'eatenAt'>): Promise<void> {
    await this.loaded;
    const saved: Meal = { id: newId(), eatenAt: new Date().toISOString(), ...meal };
    await this.store.addMeal(saved); // first, so a failed save never shows up as saved
    this._meals.update((meals) => [saved, ...meals]);
  }

  async remove(id: string): Promise<void> {
    await this.store.removeMeal(id);
    this._meals.update((meals) => meals.filter((m) => m.id !== id));
  }

  async clear(): Promise<void> {
    await this.store.clearMeals();
    this._meals.set([]);
  }

  private async load(): Promise<void> {
    await this.store.removeMealsBefore(keepFrom(new Date(), MONTHS_KEPT));
    this._meals.set(await this.store.loadMeals());
  }
}
