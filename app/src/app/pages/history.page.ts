import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import {
  IonContent, IonHeader, IonItem, IonLabel, IonList, IonListHeader, IonNote, IonTitle, IonToolbar,
} from '@ionic/angular';
import { MealLogService, MONTHS_KEPT } from '../core/meal-log.service';

@Component({
  selector: 'app-history',
  imports: [
    DatePipe, DecimalPipe, IonContent, IonHeader, IonItem, IonLabel, IonList, IonListHeader,
    IonNote, IonTitle, IonToolbar,
  ],
  template: `
    <ion-header><ion-toolbar><ion-title>History</ion-title></ion-toolbar></ion-header>
    <ion-content>
      @for (month of log.months(); track month.month) {
        <ion-list inset>
          <ion-list-header>
            <ion-label>
              <h2>{{ month.month + '-01T00:00' | date: 'MMMM y' }}</h2>
              <p>{{ month.averagePerDay | number: '1.0-0' }} kcal a day on average (days logged: {{ month.days.length }})</p>
            </ion-label>
          </ion-list-header>
          @for (day of month.days; track day.day) {
            <ion-item>
              <ion-label>{{ day.day + 'T00:00' | date: 'EEE d MMM' }}</ion-label>
              <ion-note slot="end">{{ day.calories | number: '1.0-0' }} kcal</ion-note>
            </ion-item>
          }
        </ion-list>
      } @empty {
        <p class="ion-padding">Your days will show up here once you log a meal.</p>
      }
      <p class="ion-padding hint">Keeps this month and the {{ kept - 1 }} before it. Older meals are cleared.</p>
    </ion-content>
  `,
  styles: `.hint { color: var(--ion-color-medium); font-size: 0.9rem; }`,
})
export class HistoryPage {
  readonly log = inject(MealLogService);
  readonly kept = MONTHS_KEPT;
}
