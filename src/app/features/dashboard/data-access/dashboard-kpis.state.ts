import { Injectable, Signal, computed, inject, resource } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppError } from '../../../core/http/app-error';
import { toAppError } from '../../../core/http/problem-details.mapper';
import type { DashboardKpisResponseApi } from '../models/dashboard-kpis.api-model';
import type { DashboardKpi } from '../models/dashboard-kpi.model';
import { DashboardKpisApi } from './dashboard-kpis.api';
import { DashboardState } from './dashboard.state';
import { keepLast } from './hold-last';
import type { DashboardPeriod } from '../models/training-stats.model';
import { toDashboardKpis, toSportSplitView } from './dashboard-kpis.mapper';
import type { SportSplitView } from '../models/sport-split.model';
import type { ZonesCardView } from '../models/zones-card.model';
import { toZonesCardView } from './zones-card.mapper';

/**
 * État du bandeau d'indicateurs. Sa période suit la temporalité choisie en haut à droite.
 * `kpis` vaut `undefined` tant que la réponse n'est pas reçue.
 * Fourni au niveau de la page, séparément de `DashboardState` pour que les erreurs restent indépendantes.
 */
@Injectable()
export class DashboardKpisState {
  private readonly api = inject(DashboardKpisApi);
  private readonly dashboard = inject(DashboardState);

  /** Période et lundi de la semaine choisie : tout changement recharge les indicateurs. */
  private readonly response = resource<
    DashboardKpisResponseApi,
    { period: DashboardPeriod; anchor: string }
  >({
    params: () => ({ period: this.dashboard.period(), anchor: this.dashboard.anchor() }),
    loader: ({ params }) => firstValueFrom(this.api.get(params.period, params.anchor)),
  });

  /** Réponse brute, partagée avec « Vos performances » pour ne pas la demander deux fois. */
  readonly raw: Signal<DashboardKpisResponseApi | undefined> = keepLast(
    () => (this.response.hasValue() ? this.response.value() : undefined),
    (response) => response,
  );

  /** Indicateurs ; gardés pendant un rechargement pour éviter un affichage vide. */
  readonly kpis: Signal<DashboardKpi[] | undefined> = keepLast(
    () => (this.response.hasValue() ? this.response.value() : undefined),
    toDashboardKpis,
  );

  /** Répartition par sport de la période choisie ; gardée pendant un rechargement, comme `kpis`. */
  readonly sportSplit: Signal<SportSplitView | undefined> = keepLast(
    () => (this.response.hasValue() ? this.response.value() : undefined),
    toSportSplitView,
  );

  /** Vue de la carte Zones d'entraînement, dérivée de `hrTimeInZone` ; gardée pendant un rechargement. */
  readonly zones: Signal<ZonesCardView | undefined> = keepLast(
    () => (this.response.hasValue() ? this.response.value() : undefined),
    (api) => toZonesCardView(api.hrTimeInZone),
  );

  readonly isLoading = computed(() => this.response.isLoading());

  readonly error = computed<AppError | null>(() => {
    const error = this.response.error();
    if (error === undefined) {
      return null;
    }
    return error instanceof AppError ? error : toAppError(error);
  });

  reload(): void {
    this.response.reload();
  }
}
