import { inject, Injectable } from '@angular/core';
import { EMPTY_LEARNING, type Learning } from '../food/learning';
import type { Meal } from './models';
import { readJson, writeJson } from './storage';

/**
 * The one place everything is saved and loaded.
 *
 * To move to Supabase later, write a SupabasePlateStore with these same methods
 * and change the `useFactory` line below. Nothing else in the app needs to change.
 * Every method returns a promise because an online store has to wait for the network.
 */
@Injectable({ providedIn: 'root', useFactory: () => inject(LocalPlateStore) })
export abstract class PlateStore {
  /** Newest first. */
  abstract loadMeals(): Promise<Meal[]>;
  abstract addMeal(meal: Meal): Promise<void>;
  abstract removeMeal(id: string): Promise<void>;
  /** Deletes meals eaten before this moment. */
  abstract removeMealsBefore(date: Date): Promise<void>;
  abstract clearMeals(): Promise<void>;

  /** Corrections and saved measures. Nothing that touches meals may touch these. */
  abstract loadLearning(): Promise<Learning>;
  abstract saveLearning(learning: Learning): Promise<void>;
}

const MEALS = 'plate.meals';
const LEARNING = 'plate.learning';

/** Keeps everything on this phone. */
@Injectable({ providedIn: 'root' })
export class LocalPlateStore implements PlateStore {
  async loadMeals(): Promise<Meal[]> {
    return readJson<Meal[]>(MEALS, []);
  }
  async addMeal(meal: Meal): Promise<void> {
    writeJson(MEALS, [meal, ...(await this.loadMeals())]);
  }
  async removeMeal(id: string): Promise<void> {
    writeJson(MEALS, (await this.loadMeals()).filter((m) => m.id !== id));
  }
  async removeMealsBefore(date: Date): Promise<void> {
    const all = await this.loadMeals();
    const kept = all.filter((m) => new Date(m.eatenAt) >= date);
    if (kept.length !== all.length) writeJson(MEALS, kept);
  }
  async clearMeals(): Promise<void> {
    writeJson(MEALS, []);
  }
  async loadLearning(): Promise<Learning> {
    return readJson<Learning>(LEARNING, EMPTY_LEARNING);
  }
  async saveLearning(learning: Learning): Promise<void> {
    writeJson(LEARNING, learning);
  }
}
