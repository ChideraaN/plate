import { Component, computed, inject, signal } from '@angular/core';
import {
  IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonInput, IonSpinner,
  IonTextarea, IonTitle, IonToolbar, NavController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cameraOutline } from 'ionicons/icons';
import { FoodListEditor } from '../components/food-list-editor';
import { NutritionSummary } from '../components/nutrition-summary';
import { DATA_VERSION, FOODS, MISSING_FOODS } from '../core/food-data';
import { toJpegBase64 } from '../core/image';
import { LearningService } from '../core/learning.service';
import { MealLogService } from '../core/meal-log.service';
import { MealFood } from '../core/models';
import { PlateApiService } from '../core/plate-api.service';
import { SettingsService } from '../core/settings.service';
import { addUp, doubleCountedFat, macrosFor } from '../food/calories';
import { blankItem, gramsOf, itemFromGuess, type ReviewContext, type ReviewItem } from '../food/review';

/** photo -> review. Calories update as you edit, so there is no separate result step. */
type Step = 'photo' | 'review';

@Component({
  selector: 'app-add-meal',
  imports: [
    FoodListEditor, NutritionSummary, IonBackButton, IonButton, IonButtons, IonContent,
    IonHeader, IonIcon, IonInput, IonSpinner, IonTextarea, IonTitle, IonToolbar,
  ],
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/tabs/today" /></ion-buttons>
        <ion-title>Add a meal</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="ion-padding">
      @if (busy(); as message) {
        <div class="busy" role="status"><ion-spinner /><p>{{ message }}</p></div>
      } @else {
        @if (error(); as message) { <p class="error" role="alert">{{ message }}</p> }

        @switch (step()) {
          @case ('photo') {
            @if (askName) {
              <ion-input
                label="Your name (you only enter this once)" labelPlacement="stacked"
                [value]="settings.person()" (ionChange)="settings.setPerson($event.detail.value ?? '')"
              />
            }
            <input #file type="file" accept="image/*" hidden (change)="pick(file)" />
            <button type="button" class="photo" (click)="file.click()">
              @if (image(); as data) {
                <img [src]="'data:image/jpeg;base64,' + data" alt="Your meal. Tap to change the photo." />
              } @else {
                <ion-icon name="camera-outline" /><span>Take or choose a photo</span>
              }
            </button>
            <p class="hint">Shoot from an angle, not straight above, with a fork or your hand in view. It helps judge the size.</p>
            <ion-textarea
              label="Anything the photo won't show? (optional)"
              labelPlacement="stacked"
              placeholder="e.g. fried in palm oil, or 1 cup of rice"
              [autoGrow]="true"
              [maxlength]="500"
              [value]="note()"
              (ionInput)="note.set($event.detail.value ?? '')"
            />
            <ion-button expand="block" [disabled]="!image() || !settings.person()" (click)="identify()">What's on my plate?</ion-button>
            <ion-button expand="block" fill="clear" [disabled]="!settings.person()" (click)="typeInstead()">Type it instead</ion-button>
          }
          @case ('review') {
            <app-nutrition-summary [nutrition]="total()" />
            <h2>Does this look right?</h2>
            <p>Fix anything that's off. Amounts matter most.</p>
            <app-food-list-editor [(items)]="items" [ctx]="ctx()" />
            @if (doubled(); as pair) {
              <p class="error">
                {{ pair.dish.name }} already includes its cooking fat. Remove {{ pair.fat.name.toLowerCase() }} unless it was added on top.
              </p>
            }
            @if (!ready()) { <p class="hint">Every food needs a match and an amount before you can save.</p> }
            <ion-button expand="block" [disabled]="!ready()" (click)="save()">Looks good, save it</ion-button>
          }
        }
      }
    </ion-content>
  `,
  styles: `
    .photo {
      width: 100%; min-height: 240px; margin: 8px 0; padding: 0; overflow: hidden;
      display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
      border: 1px dashed var(--ion-color-medium); border-radius: 16px;
      background: transparent; color: inherit; font: inherit;
    }
    .photo img { width: 100%; max-height: 360px; object-fit: cover; }
    .photo ion-icon { font-size: 40px; }
    .busy { display: grid; place-items: center; padding-top: 30vh; }
    .error { color: var(--ion-color-danger); }
    .hint { color: var(--ion-color-medium); font-size: 0.9rem; }
    ion-button { margin-top: 12px; }
  `,
})
export class AddMealPage {
  private readonly api = inject(PlateApiService);
  private readonly log = inject(MealLogService);
  private readonly learning = inject(LearningService);
  private readonly nav = inject(NavController);
  readonly settings = inject(SettingsService);
  readonly askName = !this.settings.person();

  readonly step = signal<Step>('photo');
  readonly image = signal<string | null>(null);
  readonly note = signal('');
  readonly items = signal<ReviewItem[]>([]);
  readonly busy = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  readonly ctx = computed<ReviewContext>(() => ({
    foods: FOODS,
    missing: MISSING_FOODS,
    measures: this.learning.data().measures,
    corrections: this.learning.data().corrections,
    person: this.settings.person(),
  }));
  private readonly weighed = computed(() =>
    this.items().flatMap((item) => {
      const grams = gramsOf(item, this.ctx().measures);
      return item.food && grams ? [{ item, food: item.food, grams }] : [];
    }),
  );
  readonly total = computed(() => addUp(this.weighed().map((w) => macrosFor(w.food, w.grams))));
  readonly ready = computed(() => this.items().length > 0 && this.weighed().length === this.items().length);
  readonly doubled = computed(() => doubleCountedFat(this.weighed().map((w) => w.food)));

  constructor() {
    addIcons({ cameraOutline });
  }

  pick(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = ''; // so choosing the same photo again still fires
    return this.run('Preparing photo', async () => {
      if (!file) return;
      this.image.set(
        await toJpegBase64(file).catch(() => {
          throw new Error("Couldn't open that photo. Try another one.");
        }),
      );
    });
  }

  identify(): Promise<void> {
    return this.run('Looking at your plate', async () => {
      const [guesses] = await Promise.all([this.api.identify(this.image()!, this.note()), this.learning.loaded]);
      if (!guesses.length) throw new Error("Couldn't see any food. Try another photo, or type it instead.");
      this.items.set(guesses.map((guess, i) => itemFromGuess(i, guess, this.ctx())));
      this.step.set('review');
    });
  }

  typeInstead(): void {
    this.error.set(null);
    this.items.set([blankItem(0)]);
    this.step.set('review');
  }

  save(): Promise<void> {
    return this.run('Saving', async () => {
      const person = this.settings.person();
      const weighed = this.weighed();
      const foods = weighed.map(({ item, food, grams }): MealFood => ({
        foodId: food.id,
        name: food.name,
        foodType: food.foodType,
        guess: item.guess,
        originalGrams: item.originalGrams,
        suggestedGrams: item.suggestedGrams,
        confirmedGrams: grams,
        edited: item.edited,
        foodChanged: item.foodChanged,
        fromNote: item.fromNote,
        measuredHow: item.measuredHow,
        ...macrosFor(food, grams),
      }));
      try {
        await this.log.add({ person, dataVersion: DATA_VERSION, foods, nutrition: { ...this.total(), unmatched: [] } });
      } catch (error) {
        console.error('Saving the meal failed', error);
        const full = error instanceof DOMException && error.name === 'QuotaExceededError';
        throw new Error(full ? "Couldn't save. This phone's storage is full." : "Couldn't save that meal. Try again.");
      }
      // The meal is safe by now, so a problem here shouldn't look like a failed save.
      await this.learning
        .learn(
          weighed.map(({ item, food, grams }) => ({
            person,
            foodType: food.foodType,
            measured: item.measuredHow != null,
            originalGrams: item.originalGrams,
            confirmedGrams: grams,
            foodChanged: item.foodChanged,
            fromNote: item.fromNote,
            extremeConfirmed: item.extremeConfirmed,
          })),
        )
        .catch((error) => console.error('Learning from the meal failed', error));
      await this.nav.navigateBack('/tabs/today');
    });
  }

  private async run(message: string, work: () => Promise<void>): Promise<void> {
    this.error.set(null);
    this.busy.set(message);
    try {
      await work();
    } catch (error) {
      this.error.set((error as Error).message);
    } finally {
      this.busy.set(null);
    }
  }
}
