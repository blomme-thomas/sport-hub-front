import { http, HttpResponse } from 'msw';

/** Bilan JSON d'une semaine pour le développement sans back. Le contenu réel est produit par le back. */
export const weekExportsHandlers = [
  http.get('*/api/exports/weeks/:week', ({ params }) =>
    HttpResponse.json(
      {
        kind: 'bilan-semaine',
        schemaVersion: 1,
        periode: { semaine: String(params['week']) },
        notesPourLAnalyse: 'Fichier de démonstration (mock MSW).',
      },
      {
        headers: {
          'content-disposition': `attachment; filename="bilan-semaine-${String(params['week'])}.json"`,
        },
      },
    ),
  ),
];
