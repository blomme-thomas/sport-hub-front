import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AppError } from '../../../core/http/app-error';
import { toAppError } from '../../../core/http/problem-details.mapper';
import { addIsoDays, localIsoDate } from '../../../shared/utils/iso-date';
import { isoWeekOf, mondayOfIsoWeek } from '../../../shared/utils/iso-week';
import {
  disciplineStyleOf,
  type DisciplineStyle,
} from '../../../shared/ui/discipline/discipline-style';
import {
  FAMILY_LABELS,
  type WeekMiniDiscipline,
  type WeekMiniLegendEntry,
  type WeekMiniSession,
} from '../models/week-mini-calendar.model';
import type { ActivitySummaryApi } from '../models/recent-activity.api-model';
import { RecentActivitiesApi } from './recent-activities.api';
import { WeekSessionsApi } from './week-sessions.api';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
/** Activités réalisées chargées pour la grille ; au-delà, les excédentaires ne s'affichent pas. */
const ACTIVITY_PAGE_SIZE = 100;

/**
 * Case du mini-calendrier : sa date, ses séances (planifiées ou réalisées) triées par heure,
 * et si elle appartient à la période affichée.
 */
export interface WeekMiniDay {
  date: string;
  sessions: WeekMiniSession[];
  /** Activités réalisées du jour, affichées comme repères non interactifs. */
  realized?: readonly WeekMiniRealized[];
  inPeriod: boolean;
}

/** Activité réalisée affichée dans une case : libellé « discipline, durée », heure de début et pictogramme. */
export interface WeekMiniRealized {
  id: string;
  label: string;
  startTime: string;
  discipline: DisciplineStyle;
}

/**
 * État du mini-calendrier du tableau de bord. La vue (semaine ou mois) suit la granularité choisie en haut à droite
 * du tableau de bord ; la navigation avance d'une semaine ou d'un mois. Un changement de période recharge les séances ;
 * une réponse périmée est ignorée. Lecture seule. Fourni au niveau de la page.
 */
@Injectable()
export class WeekMiniCalendarState {
  private readonly api = inject(WeekSessionsApi);
  private readonly activitiesApi = inject(RecentActivitiesApi);
  /** Date de référence : un jour de la période affichée (semaine ou mois). */
  private readonly anchorValue = signal(localIsoDate());
  private readonly sessionsValue = signal<readonly WeekMiniSession[]>([]);
  private readonly activitiesValue = signal<readonly ActivitySummaryApi[]>([]);
  private readonly labelsValue = signal<ReadonlyMap<string, WeekMiniDiscipline>>(new Map());
  private readonly loadingValue = signal(true);
  private readonly errorValue = signal<AppError | null>(null);
  private latestRequest = 0;
  private loaded = false;

  /** Période affichée : la semaine ou le mois qui contient la date de référence. */
  private readonly period = computed(() => periodOf(this.anchorValue()));

  /** Plage interrogée : la période, étendue aux jours de semaine voisins pour une grille de mois complète. */
  private readonly range = computed(() => gridRangeOf(this.period()));

  readonly isLoading = this.loadingValue.asReadonly();
  readonly error = this.errorValue.asReadonly();
  readonly isEmpty = computed(
    () =>
      !this.loadingValue() &&
      this.sessionsValue().length === 0 &&
      this.activitiesValue().length === 0,
  );

  readonly title = computed(() => capitalize(formatMonth(this.period().start)));

  readonly days = computed<WeekMiniDay[]>(() => {
    const { start, end } = this.period();
    const { from, to } = this.range();
    const byDate = new Map<string, WeekMiniSession[]>();
    for (const session of this.sessionsValue()) {
      byDate.set(session.date, [...(byDate.get(session.date) ?? []), session]);
    }
    const byActivity = new Map<string, WeekMiniRealized[]>();
    for (const item of this.activitiesValue()) {
      const date = localIsoDate(new Date(item.startedAt));
      byActivity.set(date, [...(byActivity.get(date) ?? []), this.realizedOf(item)]);
    }
    return datesBetween(from, to).map((date) => ({
      date,
      inPeriod: date >= start && date <= end,
      sessions: [...(byDate.get(date) ?? [])]
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
        .map((session) => ({
          ...session,
          disciplineLabel: this.disciplineLabelOf(session.disciplineTypeKey),
        })),
      realized: [...(byActivity.get(date) ?? [])].sort((a, b) =>
        a.startTime.localeCompare(b.startTime),
      ),
    }));
  });

  /**
   * Légende : une entrée par famille de sport des séances et des activités réalisées de la période (vélo pour indoor cycling et vélo virtuel).
   * Un type absent du référentiel garde sa propre entrée.
   */
  readonly legend = computed<WeekMiniLegendEntry[]>(() => {
    const labels = this.labelsValue();
    const types = new Set(this.sessionsValue().map((session) => session.disciplineTypeKey));
    const entries = new Map<string, WeekMiniLegendEntry>();
    for (const typeKey of types) {
      const discipline = labels.get(typeKey);
      if (discipline === undefined) {
        entries.set(typeKey, { typeKey, label: typeKey });
      } else {
        const family = discipline.family;
        entries.set(family, { typeKey: family, label: FAMILY_LABELS[family] ?? discipline.label });
      }
    }
    for (const item of this.activitiesValue()) {
      // La famille vient du référentiel pour le type de l'activité ; à défaut, celle que fournit l'API.
      const discipline = labels.get(item.type);
      const family = discipline?.family ?? item.family;
      entries.set(family, {
        typeKey: family,
        label: FAMILY_LABELS[family] ?? discipline?.label ?? family,
      });
    }
    return [...entries.values()];
  });

  /** Libellé du référentiel pour un type, ou le type brut s'il est inconnu. */
  private disciplineLabelOf(typeKey: string): string {
    return this.labelsValue().get(typeKey)?.label ?? typeKey;
  }

  private realizedOf(item: ActivitySummaryApi): WeekMiniRealized {
    const started = new Date(item.startedAt);
    const minutes = Math.round(item.durationSeconds / 60);
    return {
      id: item.id,
      label: `${this.disciplineLabelOf(item.type)}, ${minutes} min`,
      startTime: `${String(started.getHours()).padStart(2, '0')}:${String(started.getMinutes()).padStart(2, '0')}`,
      discipline: disciplineStyleOf(item.type),
    };
  }

  /** Séances planifiées et activités réalisées d'un jour, pour la modale du jour. */
  dayOf(iso: string): { sessions: WeekMiniSession[]; activities: ActivitySummaryApi[] } {
    return {
      sessions: this.sessionsValue()
        .filter((session) => session.date === iso)
        .map((session) => ({
          ...session,
          disciplineLabel: this.disciplineLabelOf(session.disciplineTypeKey),
        })),
      activities: this.activitiesValue().filter(
        (item) => localIsoDate(new Date(item.startedAt)) === iso,
      ),
    };
  }

  constructor() {
    // Chaque changement de période (navigation, ou bascule Semaine/Mois) recharge les séances de la plage.
    effect(() => {
      const { from, to } = this.range();
      untracked(() => void this.load(from, to));
    });
  }

  previous(): void {
    this.anchorValue.set(shiftPeriod(this.anchorValue(), -1));
  }

  next(): void {
    this.anchorValue.set(shiftPeriod(this.anchorValue(), 1));
  }

  today(): void {
    this.anchorValue.set(localIsoDate());
  }

  reload(): Promise<void> {
    const { from, to } = this.range();
    return this.load(from, to);
  }

  private async load(from: string, to: string): Promise<void> {
    const request = ++this.latestRequest;
    // Le chargement initial affiche « Chargement » ; un changement de période garde la grille en place.
    if (!this.loaded) {
      this.loadingValue.set(true);
    }
    this.errorValue.set(null);
    // Les libellés du référentiel ne changent pas d'une période à l'autre : on ne les demande qu'une fois.
    const needLabels = this.labelsValue().size === 0;
    try {
      const [sessions, activities, labels] = await Promise.all([
        firstValueFrom(this.api.list(from, to)),
        firstValueFrom(this.activitiesApi.inRange(from, to, ACTIVITY_PAGE_SIZE)),
        needLabels ? firstValueFrom(this.api.disciplines()) : Promise.resolve(null),
      ]);
      if (request !== this.latestRequest) {
        return;
      }
      this.sessionsValue.set(sessions);
      this.activitiesValue.set(activities);
      if (labels !== null) {
        this.labelsValue.set(labels);
      }
      this.loaded = true;
    } catch (error) {
      if (request === this.latestRequest) {
        this.sessionsValue.set([]);
        this.activitiesValue.set([]);
        this.errorValue.set(error instanceof AppError ? error : toAppError(error));
      }
    } finally {
      if (request === this.latestRequest) {
        this.loadingValue.set(false);
      }
    }
  }
}

interface Period {
  start: string;
  end: string;
}

/** Mois civil qui contient la date. */
function periodOf(anchor: string): Period {
  return { start: `${anchor.slice(0, 7)}-01`, end: lastDayOfMonth(anchor) };
}

/** Grille à six semaines fixes, du lundi de la semaine du 1er du mois : la hauteur ne dépend pas du mois. */
const GRID_DAYS = 6 * 7;

function gridRangeOf(period: Period): { from: string; to: string } {
  const from = mondayOfIsoWeek(isoWeekOf(period.start));
  return { from, to: addIsoDays(from, GRID_DAYS - 1) };
}

/** Mois décalé de `count` mois, en gardant un jour de référence valide. */
function shiftPeriod(anchor: string, count: number): string {
  const year = Number(anchor.slice(0, 4));
  const month = Number(anchor.slice(5, 7)) - 1 + count;
  return new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10);
}

function lastDayOfMonth(iso: string): string {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
}

/** Toutes les dates `YYYY-MM-DD` de `from` à `to` incluses. */
function datesBetween(from: string, to: string): string[] {
  const count = (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MS_PER_DAY + 1;
  return Array.from({ length: count }, (_, index) => addIsoDays(from, index));
}

function formatMonth(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`));
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
