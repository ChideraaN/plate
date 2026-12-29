import { Component } from '@angular/core';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { calendarOutline, settingsOutline, todayOutline } from 'ionicons/icons';

@Component({
  selector: 'app-tabs',
  imports: [IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs],
  template: `
    <ion-tabs>
      <ion-tab-bar slot="top">
        <ion-tab-button tab="today"><ion-icon name="today-outline" /><ion-label>Today</ion-label></ion-tab-button>
        <ion-tab-button tab="history"><ion-icon name="calendar-outline" /><ion-label>History</ion-label></ion-tab-button>
        <ion-tab-button tab="settings"><ion-icon name="settings-outline" /><ion-label>Settings</ion-label></ion-tab-button>
      </ion-tab-bar>
    </ion-tabs>
  `,
})
export class TabsPage {
  constructor() {
    addIcons({ calendarOutline, settingsOutline, todayOutline });
  }
}
