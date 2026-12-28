import type { SportFamily, SportShare, SportSplitView } from '../models/sport-split.model';
import { TEXTS } from '@shared/texts/texts';

/** Durée d'une famille de sport, telle que la fournit `bySport` de `GET /api/stats/dashboard`. */
export interface SportDurationInput {
  readonly family: SportFamily;
  readonly durationSeconds: number;
}

const FAMILY_ORDER: readonly SportFamily[] = [
  'running',
  'cycling',
  'swimming',
  'strength',
  'other',
];

const FAMILY_LABELS: Record<SportFamily, string> = {
  running: TEXTS.dashboard.sports.running,
  cycling: TEXTS.dashboard.sports.cycling,
  swimming: TEXTS.dashboard.sports.swimming,
  strength: TEXTS.dashboard.sports.strength,
  other: TEXTS.dashboard.sports.other,
};

const FAMILY_COLORS: Record<SportFamily, string> = {
  running: '--sh-accent-text',
  cycling: '--sh-success',
  swimming: '--sh-orange',
  strength: '--sh-violet',
  other: '--sh-teal',
};

/**
 * Répartition par famille de sport, à partir des durées par type de la période (`bySport` du back).
 * Les pourcentages sont entiers et totalisent 100 (méthode des plus grands restes). Une famille sans durée
 * n'apparaît pas. `formatTotal` formate la durée totale affichée au centre du donut.
 */
export function toSportSplit(
  bySport: readonly SportDurationInput[],
  formatTotal: (seconds: number) => string,
): SportSplitView {
  const seconds = new Map<SportFamily, number>();
  for (const item of bySport) {
    seconds.set(item.family, (seconds.get(item.family) ?? 0) + item.durationSeconds);
  }
  const present = FAMILY_ORDER.filter((family) => (seconds.get(family) ?? 0) > 0);
  const total = present.reduce((sum, family) => sum + (seconds.get(family) ?? 0), 0);
  if (total === 0) {
    return { shares: [], totalLabel: formatTotal(0) };
  }

  const exact = present.map((family) => ({
    family,
    raw: ((seconds.get(family) ?? 0) / total) * 100,
  }));
  const floors = exact.map((item) => Math.floor(item.raw));
  let missing = 100 - floors.reduce((sum, value) => sum + value, 0);
  const byRemainder = exact
    .map((item, index) => ({ index, remainder: item.raw - Math.floor(item.raw) }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { index } of byRemainder) {
    if (missing === 0) break;
    floors[index] = (floors[index] ?? 0) + 1;
    missing -= 1;
  }

  const shares: SportShare[] = exact.map((item, index) => ({
    family: item.family,
    label: FAMILY_LABELS[item.family],
    percent: floors[index] ?? 0,
    durationLabel: formatTotal(seconds.get(item.family) ?? 0),
    colorVariable: FAMILY_COLORS[item.family],
  }));
  return { shares, totalLabel: formatTotal(total) };
}
