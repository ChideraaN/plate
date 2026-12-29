import { DecimalPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import {
  AlertController, IonButton, IonContent, IonHeader, IonInput, IonItem, IonLabel, IonList,
  IonListHeader, IonTitle, IonToolbar,
} from '@ionic/angular';
import { toCsv } from '../core/csv';
import { dayKey } from '../core/dates';
import { saveFile } from '../core/download';
import { DATA_SOURCES, DATA_VERSION } from '../core/food-data';
import { LearningService } from '../core/learning.service';
import { MealLogService } from '../core/meal-log.service';
import { SettingsService } from '../core/settings.service';
import { MIN_MEASURED, type Correction } from '../food/learning';

@Component({
  selector: 'app-settings',
  imports: [DecimalPipe, IonButton, IonContent, IonHeader, IonInput, IonItem, IonLabel, IonList, IonListHeader, IonTitle, IonToolbar],
  template: `
    <ion-header><ion-toolbar><ion-title>Settings</ion-title></ion-toolbar></ion-header>
    <ion-content>
      <ion-list inset>
        <ion-item>
          <ion-input
            label="Your name" labelPlacement="stacked"
            [value]="settings.person()" (ionChange)="settings.setPerson($event.detail.value ?? '')"
          />
        </ion-item>
        <ion-item>
          <ion-input
            label="Passcode" labelPlacement="stacked" type="password" autocomplete="off"
            [value]="settings.passcode()" (ionChange)="settings.setPasscode($event.detail.value ?? '')"
          />
        </ion-item>
      </ion-list>
      <p class="hint">What the app learns is kept under your name, so use the same one each time.</p>

      <ion-list inset>
        <ion-list-header><ion-label>My measures</ion-label></ion-list-header>
        @for (measure of learning.data().measures; track measure.id) {
          <ion-item>
            <ion-label>{{ measure.name }}<p>{{ measure.ml }} ml</p></ion-label>
            <ion-button slot="end" fill="clear" color="danger" (click)="learning.removeMeasure(measure.id)">Remove</ion-button>
          </ion-item>
        }
        <ion-item>
          <ion-input label="Name" labelPlacement="stacked" placeholder="My rice spoon" [value]="measureName()" (ionInput)="measureName.set($event.detail.value ?? '')" />
          <ion-input label="Holds (ml)" labelPlacement="stacked" type="number" inputmode="decimal" [value]="measureMl()" (ionInput)="measureMl.set($event.detail.value ?? '')" />
          <ion-button slot="end" [disabled]="!measureName().trim() || !(+measureMl() > 0)" (click)="addMeasure()">Add</ion-button>
        </ion-item>
      </ion-list>

      <ion-list inset>
        <ion-list-header><ion-label>What it has learned</ion-label></ion-list-header>
        @for (c of learning.data().corrections; track c.person + c.foodType) {
          <ion-item>
            <ion-label class="ion-text-wrap">
              {{ c.foodType.replace('_', ' ') }} ({{ c.person }})
              <p>{{ describe(c) }} Usual portion {{ c.usualGrams | number: '1.0-0' }} g.</p>
            </ion-label>
            <ion-button slot="end" fill="clear" color="danger" (click)="learning.reset(c.person, c.foodType)">Reset</ion-button>
          </ion-item>
        } @empty {
          <ion-item><ion-label class="ion-text-wrap"><p>Nothing yet. Tick "I measured this" on a food to teach it.</p></ion-label></ion-item>
        }
      </ion-list>

      <div class="ion-padding">
        @if (message(); as text) { <p role="status">{{ text }}</p> }
        <ion-button expand="block" fill="outline" [disabled]="!log.meals().length" (click)="exportCsv()">Export meals (CSV)</ion-button>
        <ion-button expand="block" fill="outline" color="danger" [disabled]="!log.meals().length" (click)="clearMeals()">Clear meals</ion-button>
        <p class="hint">Clearing meals never touches your measures or what the app has learned.</p>
        <ion-button expand="block" fill="outline" (click)="backUp()">Back up measures and learning</ion-button>
        <input #file type="file" accept="application/json,.json" hidden (change)="restore(file)" />
        <ion-button expand="block" fill="outline" (click)="file.click()">Restore from a backup</ion-button>
        <p class="hint">Everything is stored only on this phone. Deleting the app deletes it all.</p>
        <h2>Food data {{ version }}</h2>
        @for (source of sources; track source) { <p class="hint">{{ source }}</p> }
      </div>
    </ion-content>
  `,
  styles: `
    .hint { color: var(--ion-color-medium); font-size: 0.9rem; }
    ion-content > .hint { padding: 0 24px; }
    h2 { font-size: 1rem; }
  `,
})
export class SettingsPage {
  readonly settings = inject(SettingsService);
  readonly log = inject(MealLogService);
  readonly learning = inject(LearningService);
  private readonly alerts = inject(AlertController);
  readonly version = DATA_VERSION;
  readonly sources = DATA_SOURCES;
  readonly measureName = signal('');
  readonly measureMl = signal<string | number>('');
  readonly message = signal<string | null>(null);

  describe(c: Correction): string {
    if (c.count < MIN_MEASURED) return `${c.count} of ${MIN_MEASURED} measured meals so far.`;
    return `Photo guesses are multiplied by ${c.averageRatio.toFixed(2)}, from ${c.count} measured meals.`;
  }

  async addMeasure(): Promise<void> {
    await this.learning.addMeasure(this.measureName(), Number(this.measureMl()));
    this.measureName.set('');
    this.measureMl.set('');
  }

  exportCsv(): Promise<void> {
    return saveFile(`plate-${dayKey(new Date())}.csv`, toCsv(this.log.meals()), 'text/csv');
  }

  async clearMeals(): Promise<void> {
    await this.ask('Clear all meals?', "This can't be undone. Export them first if you want a copy.", 'Clear', () => this.log.clear());
  }

  backUp(): Promise<void> {
    const text = JSON.stringify(this.learning.data(), null, 2);
    return saveFile(`plate-learning-${dayKey(new Date())}.json`, text, 'application/json');
  }

  async restore(input: HTMLInputElement): Promise<void> {
    const text = await input.files?.[0]?.text();
    input.value = '';
    if (text == null) return;
    await this.ask('Restore this backup?', 'It replaces your current measures and learning.', 'Restore', async () => {
      const worked = await this.learning.restore(text);
      this.message.set(worked ? 'Backup restored.' : "That file isn't a Plate backup. Nothing was changed.");
    });
  }

  private async ask(header: string, message: string, action: string, run: () => Promise<void>): Promise<void> {
    const alert = await this.alerts.create({
      header,
      message,
      buttons: [{ text: 'Cancel', role: 'cancel' }, { text: action, role: 'destructive', handler: () => void run() }],
    });
    await alert.present();
  }
}
