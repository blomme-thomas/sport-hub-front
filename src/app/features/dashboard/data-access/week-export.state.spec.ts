import { TestBed } from '@angular/core/testing';
import { HttpResponse, http } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../../../mocks/server';
import { statsTestProviders } from '../../../../mocks/training-stats.testing';
import { isoWeekOf, shiftIsoWeek } from '../../../shared/utils/iso-week';
import { localIsoDate } from '../../../shared/utils/iso-date';
import { DashboardState } from './dashboard.state';
import { WeekExportApi } from './week-export.api';
import { WeekExportState } from './week-export.state';

/** Noms de fichiers déclenchés par `saveBlob` (un lien `<a download>` cliqué). */
let downloads: string[];

function setup(): WeekExportState {
  TestBed.configureTestingModule({
    providers: [...statsTestProviders(), WeekExportApi, DashboardState, WeekExportState],
  });
  return TestBed.inject(WeekExportState);
}

describe('WeekExportState', () => {
  beforeEach(() => {
    downloads = [];
    URL.createObjectURL = vi.fn(() => 'blob:week-export');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push(this.download);
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('demande le bilan de la semaine ISO en cours et enregistre le fichier reçu', async () => {
    const week = isoWeekOf(localIsoDate());
    const requested: string[] = [];
    server.use(
      http.get('*/api/exports/weeks/:week', ({ params }) => {
        requested.push(String(params['week']));
        return HttpResponse.json({ kind: 'bilan-semaine' });
      }),
    );
    const state = setup();

    await state.exportWeek();

    expect(requested).toEqual([week]);
    expect(downloads).toEqual([`bilan-semaine-${week}.json`]);
    expect(state.isExporting()).toBe(false);
  });

  it('exporte la semaine choisie avec la navigation', async () => {
    const previous = shiftIsoWeek(isoWeekOf(localIsoDate()), -1);
    const requested: string[] = [];
    server.use(
      http.get('*/api/exports/weeks/:week', ({ params }) => {
        requested.push(String(params['week']));
        return HttpResponse.json({ kind: 'bilan-semaine' });
      }),
    );
    const state = setup();

    TestBed.inject(DashboardState).previousWeek();
    await state.exportWeek();

    expect(requested).toEqual([previous]);
    expect(downloads).toEqual([`bilan-semaine-${previous}.json`]);
  });

  it('ne lance pas de second export pendant qu un export est en cours', async () => {
    const requested: string[] = [];
    server.use(
      http.get('*/api/exports/weeks/:week', async ({ params }) => {
        requested.push(String(params['week']));
        await new Promise((resolve) => setTimeout(resolve, 20));
        return HttpResponse.json({ kind: 'bilan-semaine' });
      }),
    );
    const state = setup();

    const first = state.exportWeek();
    await state.exportWeek();
    await first;

    expect(requested).toHaveLength(1);
  });

  it('revient à l arrêt et n enregistre rien quand le back échoue', async () => {
    server.use(
      http.get('*/api/exports/weeks/:week', () =>
        HttpResponse.json(
          {
            type: 'urn:test',
            title: 'Not Found',
            status: 404,
            detail: 'Semaine introuvable',
            code: 'NOT_FOUND',
          },
          { status: 404, headers: { 'content-type': 'application/problem+json' } },
        ),
      ),
    );
    const state = setup();

    await state.exportWeek();

    expect(downloads).toEqual([]);
    expect(state.isExporting()).toBe(false);
  });
});
