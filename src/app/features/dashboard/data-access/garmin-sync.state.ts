import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { GarminSyncApi } from '../models/garmin-sync.api-model';
import { GarminSyncApiService } from './garmin-sync.api';

/**
 * État de la synchronisation Garmin déclenchée depuis le tableau de bord. Une erreur HTTP est déjà notifiée
 * par l'intercepteur, donc `sync()` renvoie simplement `null` dans ce cas. Fourni au niveau de la page.
 */
@Injectable()
export class GarminSyncState {
  private readonly api = inject(GarminSyncApiService);
  private readonly syncingValue = signal(false);

  readonly isSyncing = this.syncingValue.asReadonly();

  /** Lance une synchronisation et renvoie son résumé, ou `null` si elle échoue ou si une autre est déjà en cours. */
  async sync(): Promise<GarminSyncApi | null> {
    if (this.syncingValue()) {
      return null;
    }
    this.syncingValue.set(true);
    try {
      return await firstValueFrom(this.api.run());
    } catch {
      return null;
    } finally {
      this.syncingValue.set(false);
    }
  }
}
