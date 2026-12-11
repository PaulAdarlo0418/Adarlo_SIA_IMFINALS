// Cast = the "movieActors" collection: links one actor to one movie, with the character they play
const crud = require('./crudFactory');
const HttpError = require('../utils/HttpError');
const { listAll, getOne } = require('../services/dataService');
const { assertCanEditMovie } = require('../services/ownership');
const { validateCast } = require('../services/validators');

module.exports = crud({
  collection: 'movieActors',
  key: 'cast',
  validate: validateCast,
  // The cast belongs to the movie: only the user who added the movie can add, change or remove cast
  authorize: async (record, req) => assertCanEditMovie(await getOne('movies', record.movieId), req.user),
  // Only the character name can change; the movie and actor of a cast entry stay fixed
  validateUpdate: (body, existing) =>
    validateCast({ movieId: existing.movieId, actorId: existing.actorId, characterName: body.characterName }),
  refs: (d) => [
    ['movies', d.movieId, 'Movie'],
    ['actors', d.actorId, 'Actor'],
  ],
  // An actor can be added to a movie only once
  check: async (data, existing) => {
    const same = await listAll('movieActors', { movieId: data.movieId, actorId: data.actorId });
    if (same.some((c) => c.docId !== existing?.docId)) {
      throw new HttpError(409, "That actor is already in this movie's cast.");
    }
  },
  filterKeys: ['movieId', 'actorId'],
});
