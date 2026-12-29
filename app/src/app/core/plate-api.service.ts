import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { VisualFood } from '../food/food-types';
import { SettingsService } from './settings.service';

/** The app only ever talks to our own server. The Claude key lives there. */
@Injectable({ providedIn: 'root' })
export class PlateApiService {
  private readonly http = inject(HttpClient);
  private readonly settings = inject(SettingsService);

  async identify(image: string, note: string): Promise<VisualFood[]> {
    const body = { image, note: note.trim() || undefined };
    return (await this.post<{ foods: VisualFood[] }>('/api/identify', body)).foods;
  }

  private async post<T>(url: string, body: unknown): Promise<T> {
    const headers = { 'x-passcode': this.settings.passcode() };
    try {
      return await firstValueFrom(this.http.post<T>(url, body, { headers }));
    } catch (error) {
      const message = error instanceof HttpErrorResponse ? error.error?.error : null;
      throw new Error(message ?? "Couldn't reach the server. Check your connection.");
    }
  }
}
