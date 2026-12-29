import { DecimalPipe } from '@angular/common';
import { Component, inject, input, model, signal } from '@angular/core';
import {
  IonButton, IonCard, IonCardContent, IonCheckbox, IonIcon, IonInput, IonItem, IonLabel, IonList,
  IonSearchbar, IonSelect, IonSelectOption,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, closeOutline } from 'ionicons/icons';
import { macrosFor } from '../food/calories';
import type { Food, MeasuredHow } from '../food/food-types';
import { searchFoods } from '../food/match';
import { FLAG_TEXT } from '../food/portion';
import {
  blankItem, gramsOf, looksExtreme, setAmount, setFood, setMeasured, setUnit, usualGrams,
  type ReviewContext, type ReviewItem,
} from '../food/review';
import { measuringMethods, ML_PER_CUP, unitOptions, type Unit } from '../food/units';

const HOW_LABEL: Record<MeasuredHow, string> = { scale: 'Kitchen scale', jug: 'Measuring jug', counted: 'Counted' };

/** The "does this look right?" step. All the rules live in food/review.ts. */
@Component({
  selector: 'app-food-list-editor',
  imports: [
    DecimalPipe, IonButton, IonCard, IonCardContent, IonCheckbox, IonIcon, IonInput, IonItem, IonLabel,
    IonList, IonSearchbar, IonSelect, IonSelectOption,
  ],
  template: `
    @for (item of items(); track item.key) {
      <ion-card [class.check]="item.guess?.confidence === 'low' || item.flags.length || !item.food">
        <ion-card-content>
          <div class="row">
            <h2>{{ item.food?.name ?? item.guess?.name ?? 'Add a food' }}</h2>
            <ion-button fill="clear" color="medium" [attr.aria-label]="'Remove ' + (item.food?.name ?? 'food')" (click)="remove(item)">
              <ion-icon slot="icon-only" name="close-outline" />
            </ion-button>
          </div>

          @if (item.food; as food) {
            @if (item.guess && item.guess.confidence === 'low') { <p class="warn">Not a confident guess. Please check this one.</p> }
            @for (flag of item.flags; track flag) { <p class="warn">{{ flagText[flag] }}</p> }
            <div class="row amounts">
              <ion-input
                label="Amount" labelPlacement="stacked" type="number" inputmode="decimal" min="0"
                [value]="item.amount"
                (ionInput)="change(item, withAmount(item, $event.detail.value))"
              />
              <ion-select
                label="Unit" labelPlacement="stacked" interface="popover"
                [value]="item.unit" (ionChange)="change(item, withUnit(item, $event.detail.value))"
              >
                @for (option of units(food, item); track option.unit) {
                  <ion-select-option [value]="option.unit">{{ option.label }}</ion-select-option>
                }
              </ion-select>
              <strong>{{ calories(item) | number: '1.0-0' }} kcal</strong>
            </div>
            @if (about(item); as text) { <p class="hint">{{ text }}</p> }
            @if (usual(item); as grams) {
              <ion-button size="small" fill="outline" (click)="change(item, withAmount(withUnit(item, 'g'), grams))">Use my usual, {{ grams }} g</ion-button>
            }
            <ion-checkbox
              labelPlacement="end" [checked]="!!item.measuredHow"
              (ionChange)="change(item, measured(item, $event.detail.checked ? 'scale' : null))"
            >I measured this</ion-checkbox>
            @if (item.measuredHow; as how) {
              <div class="how" role="group" aria-label="How did you measure it?">
                @for (method of methods(food, item); track method) {
                  <ion-button size="small" [fill]="how === method ? 'solid' : 'outline'" [attr.aria-pressed]="how === method" (click)="change(item, measured(item, method))">
                    {{ howLabel[method] }}
                  </ion-button>
                }
              </div>
              @if (how === 'jug') { <p class="hint">Measure it cooked, spoon it in loosely and level the top.</p> }
              @if (extreme(item)) {
                <p class="warn">That's very different from the photo guess of {{ item.originalGrams | number: '1.0-0' }} g. Is it a typo?</p>
                <ion-checkbox labelPlacement="end" [checked]="item.extremeConfirmed" (ionChange)="change(item, { extremeConfirmed: $event.detail.checked })">
                  It's right, learn from it
                </ion-checkbox>
              }
            }
          } @else if (item.missing) {
            <p class="warn">The food tables don't have {{ item.missing.name.toLowerCase() }}. Pick the closest one.</p>
          } @else if (item.guess) {
            <p class="warn">Not sure which food this is. Pick one.</p>
          }

          @if (!item.food || picking() === item.key) {
            <ion-list lines="none">
              @for (food of results(item); track food.id) {
                <ion-item button [detail]="false" (click)="choose(item, food)">
                  <ion-label class="ion-text-wrap">{{ food.name }}<p>{{ food.kcal | number: '1.0-0' }} kcal per 100 g</p></ion-label>
                </ion-item>
              }
            </ion-list>
            <ion-searchbar placeholder="Search all foods" [debounce]="150" (ionInput)="query.set($event.detail.value ?? '')" />
          } @else {
            <ion-button size="small" fill="clear" (click)="query.set(''); picking.set(item.key)">Wrong food? Change it</ion-button>
          }
        </ion-card-content>
      </ion-card>
    }
    <ion-button fill="clear" (click)="add()"><ion-icon slot="start" name="add-outline" /> Add a food</ion-button>
  `,
  styles: `
    ion-card { margin: 0 0 12px; }
    ion-card-content { color: var(--ion-text-color, #000); }
    ion-card.check { border: 2px solid var(--ion-color-warning); }
    h2 { margin: 0; font-size: 1.1rem; font-weight: 600; flex: 1; }
    .row { display: flex; align-items: center; gap: 12px; }
    .amounts ion-input, .amounts ion-select { flex: 1; min-width: 0; }
    .amounts strong { white-space: nowrap; font-variant-numeric: tabular-nums; }
    .how { display: flex; flex-wrap: wrap; gap: 4px; }
    .hint { color: var(--ion-color-medium); margin: 4px 0 8px; }
    .warn { margin: 4px 0; font-weight: 500; }
    ion-checkbox { margin: 8px 0; display: block; }
  `,
})
export class FoodListEditor {
  readonly items = model.required<ReviewItem[]>();
  readonly ctx = input.required<ReviewContext>();
  readonly picking = signal<number | null>(null);
  readonly query = signal('');
  readonly flagText = FLAG_TEXT;
  readonly howLabel = HOW_LABEL;

  constructor() {
    addIcons({ addOutline, closeOutline });
  }

  change(item: ReviewItem, update: Partial<ReviewItem>): void {
    this.items.update((list) => list.map((i) => (i.key === item.key ? { ...i, ...update } : i)));
  }
  add(): void {
    this.items.update((list) => [...list, blankItem(Math.max(0, ...list.map((i) => i.key)) + 1)]);
  }
  remove(item: ReviewItem): void {
    this.items.update((list) => list.filter((i) => i.key !== item.key));
  }
  choose(item: ReviewItem, food: Food): void {
    this.change(item, setFood(item, food, this.ctx()));
    this.picking.set(null);
    this.query.set('');
  }

  withAmount(item: ReviewItem, value: string | number | null | undefined): ReviewItem {
    const amount = value === '' || value == null ? null : Number(value);
    return setAmount(item, amount != null && amount > 0 ? amount : null);
  }
  withUnit(item: ReviewItem, unit: Unit): ReviewItem {
    return setUnit(item, unit, this.ctx().measures);
  }
  measured(item: ReviewItem, how: MeasuredHow | null): ReviewItem {
    return setMeasured(item, how, this.ctx().measures);
  }
  units(food: Food, item: ReviewItem) {
    return unitOptions(food, item.guess?.size ?? null, this.ctx().measures);
  }
  methods(food: Food, item: ReviewItem) {
    return measuringMethods(food, item.unit, item.guess?.method === 'count');
  }
  extreme(item: ReviewItem): boolean {
    return looksExtreme(item, this.ctx().measures);
  }
  usual(item: ReviewItem): number | null {
    return usualGrams(item, this.ctx());
  }
  calories(item: ReviewItem): number {
    const grams = gramsOf(item, this.ctx().measures);
    return item.food && grams ? macrosFor(item.food, grams).calories : 0;
  }
  /** The same amount another way, because 45 g of rice means little by eye. */
  about(item: ReviewItem): string | null {
    const grams = gramsOf(item, this.ctx().measures);
    if (!grams || !item.food) return null;
    const cups = item.food.density ? grams / item.food.density / ML_PER_CUP : null;
    if (item.unit !== 'g') return `About ${Math.round(grams)} g`;
    return cups ? `About ${cups < 0.1 ? 'a spoonful' : `${cups.toFixed(cups < 1 ? 2 : 1)} cups`}` : null;
  }
  results(item: ReviewItem): Food[] {
    const text = this.query();
    return text && (this.picking() === item.key || !item.food) ? searchFoods(text, this.ctx().foods) : item.options;
  }
}
