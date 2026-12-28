import { Injectable, computed, inject, resource, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { keepLast } from './hold-last';
import { AppError } from '../../../core/http/app-error';
import { toAppError } from '../../../core/http/problem-details.mapper';
import type { TrainingStatsResponseApi } from '../models/training-stats.api-model';
import {
  type DashboardPeriod,
  type DashboardView,
  type Granularity,
  granularityOf,
} from '../models/training-stats.model';
import { TrainingStatsApi } from './training-stats.api';
import { toDashboardView } from './training-stats.mapper';
import { addIsoDays, localIsoDate } from '../../../shared/utils/iso-date';
import { isoWeekOf, mondayOfIsoWeek, type IsoWeek } from '../../../shared/utils/iso-week';
import { fill, TEXTS } from '../../../shared/texts/texts';

const MILLISECONDS_PER_DAY = 86_400_000;
const WEEKS_SHOWN = 8;
const MONTHS_SHOWN = 6;

interface DateRange {
  from: string;
  to: string;
}

interface StatsParams {
  granularity: Granularity;
  /** Lundi de la semaine choisie (`YYYY-MM-DD`) : il désigne aussi le mois affiché. */
  anchor: string;
}

/**
 * État du tableau de bord : granularité, semaine choisie et statistiques chargées pour la plage qui se termine
 * par la semaine choisie (8 semaines ISO ou 6 mois, en UTC). Par défaut la semaine choisie est la semaine en cours.
 * Fourni au niveau de la page, il est partagé avec la modale d'agrandissement, qui ne déclenche donc aucun appel
 * supplémentaire, et avec les blocs qui suivent la semaine (indicateurs, objectif, export).
 */
@Injectable()
export class DashboardState {
  private readonly api = inject(TrainingStatsApi);
  private readonly periodValue = signal<DashboardPeriod>('week');
  /** Lundi de la semaine choisie ; aujourd'hui par défaut. */
  private readonly anchorValue = signal(mondayOf(localIsoDate()));

  /** Granularité des graphiques, dérivée de la période (semaines ou mois). */
  readonly granularity = computed<Granularity>(() => granularityOf(this.periodValue()));

  /** Semaine ISO choisie, `AAAA-Www`. */
  readonly week = computed<IsoWeek>(() => isoWeekOf(this.anchorValue()));

  /** Libellé de la semaine choisie, par exemple « Semaine 50 · du 14 au 20 déc. ». */
  readonly weekLabel = computed(() => {
    const monday = this.anchorValue();
    return fill(TEXTS.dashboard.weekExport.weekLabel, {
      week: this.week().slice(6),
      from: formatDay(monday),
      to: formatDay(addIsoDays(monday, 6)),
    });
  });

  /** Lundi de la semaine choisie (`YYYY-MM-DD`), transmis aux indicateurs. */
  readonly anchor = this.anchorValue.asReadonly();

  private readonly stats = resource<TrainingStatsResponseApi, StatsParams>({
    params: () => ({ granularity: this.granularity(), anchor: this.anchorValue() }),
    loader: ({ params }) =>
      firstValueFrom(
        this.api.get({
          granularity: params.granularity,
          ...rangeFor(params.granularity, anchorDate(params.anchor)),
        }),
      ),
  });

  readonly period = this.periodValue.asReadonly();

  /** Vue du tableau de bord ; garde la précédente pendant un rechargement pour éviter un affichage vide. */
  readonly view = keepLast(
    () => (this.stats.hasValue() ? this.stats.value() : undefined),
    (response): DashboardView => ({
      ...toDashboardView(response),
      period: this.periodValue(),
    }),
  );

  readonly isLoading = computed(() => this.stats.isLoading());

  readonly error = computed<AppError | null>(() => {
    const error = this.stats.error();
    if (error === undefined) {
      return null;
    }
    return error instanceof AppError ? error : toAppError(error);
  });

  readonly isEmpty = computed(
    () =>
      this.stats.hasValue() &&
      this.stats.value().periods.every((period) => period.totals.count === 0),
  );

  setPeriod(period: DashboardPeriod): void {
    this.periodValue.set(period);
  }

  /**
   * Bascule de granularité depuis la modale d'un graphique : semaine → 7 jours, mois → 3 mois. Sans effet si la
   * granularité est déjà celle demandée.
   */
  setGranularity(granularity: Granularity): void {
    if (granularityOf(this.periodValue()) === granularity) {
      return;
    }
    this.periodValue.set(granularity);
  }

  /** Semaine précédente ; en vue mois, le mois affiché suit la semaine choisie. */
  previousWeek(): void {
    this.anchorValue.set(addIsoDays(this.anchorValue(), -7));
  }

  nextWeek(): void {
    this.anchorValue.set(addIsoDays(this.anchorValue(), 7));
  }

  /** Revient à la semaine en cours. */
  currentWeek(): void {
    this.anchorValue.set(mondayOf(localIsoDate()));
  }

  reload(): void {
    this.stats.reload();
  }
}

/** Lundi de la semaine ISO qui contient le jour `YYYY-MM-DD`. */
function mondayOf(iso: string): string {
  return mondayOfIsoWeek(isoWeekOf(iso));
}

/** Midi UTC du jour choisi : garde le même jour calendaire quel que soit le fuseau. */
function anchorDate(anchor: string): Date {
  return new Date(`${anchor}T12:00:00Z`);
}

/** Jour court en français, par exemple « 14 déc. ». */
function formatDay(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`));
}

function rangeFor(granularity: Granularity, now: Date): DateRange {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();

  if (granularity === 'month') {
    return {
      from: isoDay(Date.UTC(year, month - (MONTHS_SHOWN - 1), 1)),
      to: isoDay(Date.UTC(year, month + 1, 0)),
    };
  }

  const daysSinceMonday = (now.getUTCDay() + 6) % 7;
  const monday = Date.UTC(year, month, now.getUTCDate() - daysSinceMonday);
  return {
    from: isoDay(monday - (WEEKS_SHOWN - 1) * 7 * MILLISECONDS_PER_DAY),
    to: isoDay(monday + 6 * MILLISECONDS_PER_DAY),
  };
}

function isoDay(timestamp: number): string {
  return new Date(timestamp).toISOString().slice(0, 10);
}
