import { TestBed } from '@angular/core/testing';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { garminSyncResponse } from '../../../../mocks/handlers/garmin-sync.handlers';
import { statsTestProviders } from '../../../../mocks/training-stats.testing';
import { server } from '../../../../mocks/server';
import { GarminSyncApiService } from './garmin-sync.api';
import { GarminSyncState } from './garmin-sync.state';

const SYNC_URL = '*/api/garmin-sync/run';

function setup(): GarminSyncState {
  TestBed.configureTestingModule({
    providers: [...statsTestProviders(), GarminSyncApiService, GarminSyncState],
  });
  return TestBed.inject(GarminSyncState);
}

describe('GarminSyncState', () => {
  it('renvoie le résumé de la synchronisation et repasse à non synchronisant', async () => {
    const state = setup();

    const result = await state.sync();

    expect(result).toEqual(garminSyncResponse);
    expect(state.isSyncing()).toBe(false);
  });

  it('renvoie null quand Garmin est indisponible et ne laisse pas l état bloqué', async () => {
    server.use(
      http.post(SYNC_URL, () =>
        HttpResponse.json(
          {
            type: 'urn:test',
            title: 'Bad Gateway',
            status: 502,
            detail: 'Garmin injoignable',
            code: 'GARMIN_UNAVAILABLE',
          },
          { status: 502, headers: { 'content-type': 'application/problem+json' } },
        ),
      ),
    );
    const state = setup();

    expect(await state.sync()).toBeNull();
    expect(state.isSyncing()).toBe(false);
  });

  it('ignore un second déclenchement pendant qu une synchronisation est en cours', async () => {
    const requested: string[] = [];
    server.use(
      http.post(SYNC_URL, async () => {
        requested.push('POST');
        await new Promise((resolve) => setTimeout(resolve, 20));
        return HttpResponse.json(garminSyncResponse);
      }),
    );
    const state = setup();

    const first = state.sync();
    const second = await state.sync();

    expect(second).toBeNull();
    expect(await first).toEqual(garminSyncResponse);
    expect(requested).toEqual(['POST']);
  });
});
