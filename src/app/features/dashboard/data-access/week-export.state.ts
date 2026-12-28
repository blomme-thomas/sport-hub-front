import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { saveBlob } from '../../../shared/utils/download';
import { DashboardState } from './dashboard.state';
import { WeekExportApi } from './week-export.api';

/**
 * Export de la semaine choisie sur le tableau de bord : télécharge le bilan JSON du back (séances avec plan et
 * réalisé, activités non planifiées, totaux) pour le transmettre à une IA qui prépare la semaine suivante. La semaine
 * vient de `DashboardState`, partagée avec les autres blocs. Une erreur HTTP est déjà notifiée par l'intercepteur :
 * l'état revient alors à l'arrêt. Fourni au niveau de la page.
 */
@Injectable()
export class WeekExportState {
  private readonly api = inject(WeekExportApi);
  private readonly dashboard = inject(DashboardState);
  private readonly exportingValue = signal(false);

  readonly isExporting = this.exportingValue.asReadonly();

  /** Télécharge le bilan de la semaine affichée. Sans effet si un export est déjà en cours. */
  async exportWeek(): Promise<void> {
    if (this.exportingValue()) {
      return;
    }
    const week = this.dashboard.week();
    this.exportingValue.set(true);
    try {
      const file = await firstValueFrom(this.api.download(week));
      saveBlob(file, `bilan-semaine-${week}.json`);
    } catch {
      // Notifiée par l'intercepteur HTTP.
    } finally {
      this.exportingValue.set(false);
    }
  }
}
