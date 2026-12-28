import { http, HttpResponse } from 'msw';
import type { GarminSyncApi } from '../../app/features/dashboard/models/garmin-sync.api-model';

/** Résumé de synchronisation simulé : deux nouvelles activités, une modifiée. */
export const garminSyncResponse: GarminSyncApi = { created: 2, updated: 1, ignored: 12 };

export const garminSyncHandlers = [
  http.post('*/api/garmin-sync/run', () => HttpResponse.json(garminSyncResponse)),
];
