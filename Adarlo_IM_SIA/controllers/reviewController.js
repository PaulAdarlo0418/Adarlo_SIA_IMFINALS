const { Timestamp } = require('firebase-admin/firestore');
const crud = require('./crudFactory');
const { validateReview } = require('../services/validators');

module.exports = crud({
  collection: 'reviews',
  key: 'review',
  validate: validateReview,
  // A review stays attached to its movie; only the reviewer name, rating and comment can change
  validateUpdate: (body, existing) =>
    validateReview({
      movieId: existing.movieId,
      reviewerName: body.reviewerName ?? existing.reviewerName,
      rating: body.rating ?? existing.rating,
      comment: body.comment ?? existing.comment,
    }),
  refs: (d) => (d.movieId === undefined ? [] : [['movies', d.movieId, 'Movie']]),
  extraCreate: () => ({ reviewDate: Timestamp.now() }),
  filterKeys: ['movieId'],
});
