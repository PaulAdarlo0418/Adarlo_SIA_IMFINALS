const express = require('express');
const router = express.Router();

const requireAuth = require('../middleware/requireAuth');
const movieController = require('../controllers/movieController');

// Reading is public. Creating, changing and deleting need a logged-in user (Bearer token).

// GET - Retrieve all movies (optional ?title= ?genreId= ?directorId= ?search=)
router.get('/', movieController.getAllMovies);

// GET - Retrieve a movie by ID, plus its cast and reviews
router.get('/:id', movieController.getMovieById);
router.get('/:id/cast', movieController.getMovieCast);
router.get('/:id/reviews', movieController.getMovieReviews);

// POST - Create a new movie
router.post('/', requireAuth, movieController.createMovie);

// PUT - Update a movie (send all fields) / PATCH - change only some fields
router.put('/:id', requireAuth, movieController.updateMovie);
router.patch('/:id', requireAuth, movieController.patchMovie);

// DELETE - Delete a movie (its cast links and reviews are deleted with it)
router.delete('/:id', requireAuth, movieController.deleteMovie);

module.exports = router;
