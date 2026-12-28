import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/config/api-base-url.token';
import type { GarminSyncApi } from '../models/garmin-sync.api-model';

/** Accès HTTP à la synchronisation Garmin manuelle ; les erreurs remontent telles quelles à l'état. */
@Injectable({ providedIn: 'root' })
export class GarminSyncApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  /** Synchronise les activités Garmin depuis la dernière activité connue. 502 ou 503 si Garmin refuse l'accès ou est indisponible. */
  run(): Observable<GarminSyncApi> {
    return this.http.post<GarminSyncApi>(`${this.baseUrl}/garmin-sync/run`, null);
  }
}
