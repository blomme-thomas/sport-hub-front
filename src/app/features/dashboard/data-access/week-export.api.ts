import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../../../core/config/api-base-url.token';

/** Téléchargement du bilan JSON d'une semaine ISO (`GET /api/exports/weeks/:week`, format `bilan-semaine`). */
@Injectable({ providedIn: 'root' })
export class WeekExportApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  /** Fichier reçu tel quel, pour la semaine ISO `AAAA-Www`. Les erreurs remontent et sont normalisées par l'intercepteur HTTP. */
  download(week: string): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/exports/weeks/${encodeURIComponent(week)}`, {
      responseType: 'blob',
    });
  }
}
