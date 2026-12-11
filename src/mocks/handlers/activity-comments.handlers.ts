import { http, HttpResponse } from 'msw';
import type { ActivityCommentApi } from '../../app/features/seances/models/activity-comment.api-model';

/** Commentaires stockés par activité. Vide au départ : l'activité liée à la séance n'a pas encore de commentaire. */
const comments = new Map<string, ActivityCommentApi>();

export const activityCommentsHandlers = [
  http.get('*/api/activities/:id/comment', ({ params }) => {
    const comment = comments.get(String(params['id']));
    // Pas encore de commentaire : 204 sans corps, comme le back.
    return comment === undefined
      ? new HttpResponse(null, { status: 204 })
      : HttpResponse.json(comment);
  }),
  http.put('*/api/activities/:id/comment', async ({ params, request }) => {
    const id = String(params['id']);
    const body = (await request.json()) as { text: string };
    const comment: ActivityCommentApi = {
      activityId: id,
      text: body.text,
      source: 'saisie-manuelle',
      model: null,
      generatedAt: new Date().toISOString(),
    };
    comments.set(id, comment);
    return HttpResponse.json(comment);
  }),
];
