import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'tabs',
    loadComponent: () => import('./pages/tabs.page').then((m) => m.TabsPage),
    children: [
      { path: 'today', loadComponent: () => import('./pages/today.page').then((m) => m.TodayPage) },
      { path: 'history', loadComponent: () => import('./pages/history.page').then((m) => m.HistoryPage) },
      { path: 'settings', loadComponent: () => import('./pages/settings.page').then((m) => m.SettingsPage) },
      { path: '', redirectTo: 'today', pathMatch: 'full' },
    ],
  },
  { path: 'add', loadComponent: () => import('./pages/add-meal.page').then((m) => m.AddMealPage) },
  { path: '**', redirectTo: 'tabs/today' },
];
