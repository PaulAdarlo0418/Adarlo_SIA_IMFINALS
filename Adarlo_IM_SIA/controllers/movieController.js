const crud = require('./crudFactory');
const { listAll, getOne, LEGACY_MOVIE_FIELDS } = require('../services/dataService');
const { validateMovie } = require('../services/validators');
const { canEditMovie, assertCanEditMovie } = require('../services/ownership');

// A movie must point to an existing genre and director
const refs = (m) => [
  ...(m.genreId === undefined ? [] : [['genres', m.genreId, 'Genre']]),
  ...(m.directorId === undefined ? [] : [['directors', m.directorId, 'Director']]),
];

// What the website receives: no owner id, just whether THIS user may edit / delete the movie
const present = ({ createdBy, ...movie }, req) => ({ ...movie, canEdit: canEditMovie({ createdBy }, req.user) });

const movies = crud({
  collection: 'movies',
  key: 'movie',
  validate: validateMovie,
  refs,
  present,
  authorize: (movie, req) => assertCanEditMovie(movie, req.user), // only the owner changes / deletes
  extraCreate: (data, req) => ({ createdBy: req.user.uid }),      // the creator becomes the owner
  ownerFields: (movie, req) => (movie.createdBy ? {} : { createdBy: req.user.uid }), // first editor claims an unowned movie
  extraUpdate: () => LEGACY_MOVIE_FIELDS, // saving a movie also drops its old field names
});

// GET /api/movies            all movies
// GET /api/movies?title=dark movies whose title contains "dark"
// GET /api/movies?genreId=3  movies of one genre (also ?directorId=)
// GET /api/movies?search=nolan   same search as the website: title, genre, director or actor
const getAllMovies = async (req, res) => {
  const { title, genreId, directorId, search } = req.query;
  let list = await listAll('movies');

  if (genreId !== undefined) list = list.filter((m) => String(m.genreId) === String(genreId));
  if (directorId !== undefined) list = list.filter((m) => String(m.directorId) === String(directorId));
  if (title) list = list.filter((m) => String(m.title).toLowerCase().includes(String(title).toLowerCase()));

  if (search) {
    const q = String(search).trim().toLowerCase();
    const [genres, directors, actors, links] = await Promise.all([
      listAll('genres'), listAll('directors'), listAll('actors'), listAll('movieActors'),
    ]);
    const by = (rows, field) => Object.fromEntries(rows.map((r) => [r[field], r]));
    const genreById = by(genres, 'genreId');
    const directorById = by(directors, 'directorId');
    const actorById = by(actors, 'actorId');
    const full = (p) => (p ? `${p.firstName} ${p.lastName}` : '');
    list = list.filter((m) => {
      const cast = links.filter((l) => l.movieId === m.movieId).map((l) => full(actorById[l.actorId]));
      const haystack = [m.title, genreById[m.genreId]?.genreName, full(directorById[m.directorId]), ...cast];
      return haystack.some((text) => String(text || '').toLowerCase().includes(q));
    });
  }

  res.json(list.map((m) => present(m, req)));
};

// GET /api/movies/:id/cast  the movie's cast, each entry with the actor's details
const getMovieCast = async (req, res) => {
  const movie = await getOne('movies', req.params.id);
  if (movie.movieId === undefined) return res.json([]);
  const [links, actors] = await Promise.all([listAll('movieActors', { movieId: movie.movieId }), listAll('actors')]);
  const actorById = Object.fromEntries(actors.map((a) => [a.actorId, a]));
  res.json(links.map((l) => ({ ...l, actor: actorById[l.actorId] ?? null })));
};

// GET /api/movies/:id/reviews  the movie's reviews, with their average rating
const getMovieReviews = async (req, res) => {
  const movie = await getOne('movies', req.params.id);
  const reviews = movie.movieId === undefined ? [] : await listAll('reviews', { movieId: movie.movieId });
  const average = reviews.length ? Number((reviews.reduce((s, r) => s + Number(r.rating), 0) / reviews.length).toFixed(1)) : null;
  res.json({ movieId: movie.movieId, count: reviews.length, average, reviews });
};

module.exports = {
  getAllMovies,
  getMovieById: movies.getById,
  createMovie: movies.create,
  updateMovie: movies.replace,
  patchMovie: movies.patch,
  deleteMovie: movies.remove,
  getMovieCast,
  getMovieReviews,
};
