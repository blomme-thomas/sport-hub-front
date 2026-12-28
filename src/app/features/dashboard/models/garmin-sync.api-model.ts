/** Résumé d'une synchronisation Garmin (`POST /api/garmin-sync/run`, `SyncGarminActivitiesResponseDto` côté back). */
export interface GarminSyncApi {
  /** Activités enregistrées pour la première fois. */
  created: number;
  /** Activités déjà connues que Garmin a modifiées. */
  updated: number;
  /** Activités déjà connues et inchangées. */
  ignored: number;
}
