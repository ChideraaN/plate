import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton, IonContent, IonHeader, IonIcon, IonItem, IonItemOption, IonItemOptions,
  IonItemSliding, IonLabel, IonList, IonNote, IonTitle, IonToolbar, ViewWillEnter,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cameraOutline } from 'ionicons/icons';
import { NutritionSummary } from '../components/nutrition-summary';
import { dayKey } from '../core/dates';
import { MealLogService } from '../core/meal-log.service';
import { foodNames } from '../core/models';
import { SettingsService } from '../core/settings.service';

@Component({
  selector: 'app-today',
  imports: [
    DatePipe, DecimalPipe, RouterLink, NutritionSummary, IonButton, IonContent, IonHeader, IonIcon,
    IonItem, IonItemOption, IonItemOptions, IonItemSliding, IonLabel, IonList, IonNote, IonTitle, IonToolbar,
  ],
  template: `
    <ion-header><ion-toolbar><ion-title>Today</ion-title></ion-toolbar></ion-header>
    <ion-content>
      <section class="ion-padding">
        <app-nutrition-summary [nutrition]="total()" />
        <ion-button class="add" expand="block" size="large" routerLink="/add">
          <ion-icon slot="start" name="camera-outline" /> Add a meal
        </ion-button>
        @if (!settings.passcode()) {
          <p class="hint">First time here? <a routerLink="/tabs/settings">Enter your passcode</a> to get started.</p>
        } @else if (!meals().length) {
          <p class="hint">Nothing logged yet today.</p>
        }
      </section>
      @if (meals().length) {
        <ion-list inset>
          @for (meal of meals(); track meal.id) {
            <ion-item-sliding>
              <ion-item>
                <ion-label class="ion-text-wrap">
                  {{ names(meal) }}
                  <p>{{ meal.eatenAt | date: 'HH:mm' }}</p>
                  @if (meal.nutrition.unmatched.length) {
                    <p>Not counted: {{ meal.nutrition.unmatched.join(', ') }}</p>
                  }
                </ion-label>
                <ion-note slot="end">{{ meal.nutrition.calories | number: '1.0-0' }} kcal</ion-note>
              </ion-item>
              <ion-item-options>
                <ion-item-option color="danger" (click)="log.remove(meal.id)">Delete</ion-item-option>
              </ion-item-options>
            </ion-item-sliding>
          }
        </ion-list>
        <p class="hint ion-padding-horizontal">Swipe a meal left to delete it. Anything learned from it stays.</p>
      }
    </ion-content>
  `,
  styles: `
    .add { margin-top: 24px; }
    .hint { color: var(--ion-color-medium); font-size: 0.9rem; }
  `,
})
export class TodayPage implements ViewWillEnter {
  readonly log = inject(MealLogService);
  readonly settings = inject(SettingsService);
  readonly names = foodNames;
  private readonly today = signal(dayKey(new Date()));

  readonly meals = computed(() => this.log.meals().filter((m) => dayKey(m.eatenAt) === this.today()));
  readonly total = computed(() => {
    const sum = (key: 'calories' | 'protein' | 'carbs' | 'fat') =>
      this.meals().reduce((total, m) => total + (m.nutrition[key] ?? 0), 0);
    return { calories: sum('calories'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat') };
  });

  constructor() {
    addIcons({ cameraOutline });
    // An app left open overnight should roll over to the new day.
    document.addEventListener('visibilitychange', () => this.ionViewWillEnter());
  }

  ionViewWillEnter(): void {
    this.today.set(dayKey(new Date()));
  }
}
