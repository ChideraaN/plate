import { inject, Injectable, signal } from '@angular/core';
import type { FoodType } from '../food/food-types';
import { EMPTY_LEARNING, learnFrom, parseLearning, type Learning, type MeasuredEntry } from '../food/learning';
import { newId } from './id';
import { PlateStore } from './plate-store';

/** Corrections and saved measures. Kept apart from meals on purpose. */
@Injectable({ providedIn: 'root' })
export class LearningService {
  private readonly store = inject(PlateStore);
  private readonly _data = signal<Learning>(EMPTY_LEARNING);
  readonly data = this._data.asReadonly();
  readonly loaded = this.store.loadLearning().then((saved) => this._data.set(saved));

  learn(entries: MeasuredEntry[]): Promise<void> {
    return this.change((d) => ({ ...d, corrections: entries.reduce(learnFrom, d.corrections) }));
  }
  reset(person: string, foodType: FoodType): Promise<void> {
    return this.change((d) => ({
      ...d,
      corrections: d.corrections.filter((c) => c.person !== person || c.foodType !== foodType),
    }));
  }
  addMeasure(name: string, ml: number): Promise<void> {
    return this.change((d) => ({ ...d, measures: [...d.measures, { id: newId(), name: name.trim(), ml }] }));
  }
  removeMeasure(id: string): Promise<void> {
    return this.change((d) => ({ ...d, measures: d.measures.filter((m) => m.id !== id) }));
  }

  /** Replaces what's here with a backup. False if the file isn't one. */
  async restore(text: string): Promise<boolean> {
    const backup = parseLearning(text);
    if (backup) await this.change(() => backup);
    return backup != null;
  }

  private async change(update: (now: Learning) => Learning): Promise<void> {
    await this.loaded;
    const next = update(this._data());
    await this.store.saveLearning(next);
    this._data.set(next);
  }
}
