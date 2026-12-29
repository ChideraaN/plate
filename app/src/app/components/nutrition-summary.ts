import { DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { Nutrition } from '../core/models';

@Component({
  selector: 'app-nutrition-summary',
  imports: [DecimalPipe],
  template: `
    <p class="calories">{{ nutrition().calories | number: '1.0-0' }} <span>kcal</span></p>
    <dl>
      <div><dt>Protein</dt><dd>{{ grams(nutrition().protein) }}</dd></div>
      <div><dt>Carbs</dt><dd>{{ grams(nutrition().carbs) }}</dd></div>
      <div><dt>Fat</dt><dd>{{ grams(nutrition().fat) }}</dd></div>
    </dl>
  `,
  styles: `
    .calories { font-size: 3rem; font-weight: 700; margin: 0; font-variant-numeric: tabular-nums; }
    .calories span { font-size: 1.1rem; font-weight: 500; color: var(--ion-color-medium); }
    dl { display: flex; gap: 28px; margin: 8px 0 0; }
    dt { color: var(--ion-color-medium); font-size: 0.85rem; }
    dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
  `,
})
export class NutritionSummary {
  readonly nutrition = input.required<Pick<Nutrition, 'calories' | 'protein' | 'carbs' | 'fat'>>();

  grams(value: number | null): string {
    return value == null ? 'n/a' : `${Math.round(value)} g`;
  }
}
