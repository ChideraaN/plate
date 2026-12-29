import { Injectable, signal } from '@angular/core';
import { readJson, writeJson } from './storage';

@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly _passcode = signal(readJson('plate.passcode', ''));
  readonly passcode = this._passcode.asReadonly();

  private readonly _person = signal(readJson('plate.person', ''));
  /** Who uses this phone. Corrections are kept per person. */
  readonly person = this._person.asReadonly();

  setPerson(value: string): void {
    this._person.set(value.trim());
    writeJson('plate.person', this._person());
  }

  setPasscode(value: string): void {
    this._passcode.set(value.trim());
    writeJson('plate.passcode', this._passcode());
  }
}
