const HttpError = require('../utils/HttpError');

// A movie can be changed or deleted only by the user who added it.
// Movies added before owners were recorded have no owner: any logged-in user may edit them,
// and the first person who saves one becomes its owner.
const canEditMovie = (movie, user) => Boolean(user) && (!movie.createdBy || movie.createdBy === user.uid);

const assertCanEditMovie = (movie, user) => {
  if (canEditMovie(movie, user)) return;
  throw user
    ? new HttpError(403, 'Only the user who added this movie can change or delete it.')
    : new HttpError(401, 'Please log in to make changes.');
};

module.exports = { canEditMovie, assertCanEditMovie };
