// Clean-up tools used by the website's "Migrate old movies" and "Remove duplicates" buttons.
const { db, ID_FIELD, COLLECTION_NAMES, docRef, listAll, createRecord } = require('./dataService');
const { canEditMovie } = require('./ownership');

const norm = (s) => String(s ?? '').trim().toLowerCase();
const personKey = (p) => `${norm(p.firstName)} ${norm(p.lastName)}`;

// What makes two records "the same" in each collection
const DUPLICATE_KEYS = {
  genres: (g) => norm(g.genreName),
  directors: personKey,
  actors: personKey,
  movies: (m) => `${norm(m.title)}|${m.releaseYear}`,
};

// Groups of records that share a key. In each group the lowest ID comes first (the one to keep).
const duplicateGroups = (name, rows) => {
  const idField = ID_FIELD[name];
  const map = new Map();
  for (const row of rows) {
    if (row[idField] === undefined) continue; // old-format movies are handled by the migration
    const key = DUPLICATE_KEYS[name](row);
    map.set(key, [...(map.get(key) ?? []), row]);
  }
  return [...map.values()].filter((g) => g.length > 1).map((g) => g.sort((a, b) => a[idField] - b[idField]));
};

// Finds (or creates) a record so migrated movies always have a valid genre / director
const ensureRecord = async (name, field, value, extra) => {
  const snap = await db.collection(name).where(field, '==', value).get();
  if (!snap.empty) return Number(snap.docs[0].id);
  return createRecord(name, { [field]: value, ...extra });
};

// Converts movies saved with auto IDs and the old field names into the new structure
// (numeric ID + releaseYear / receivedOscar / posterURL + genreId / directorId).
const migrateLegacyMovies = async () => {
  const snap = await db.collection('movies').get();
  const legacy = snap.docs.filter((d) => d.data().movieId === undefined);
  if (!legacy.length) return 0;

  const genreId = await ensureRecord('genres', 'genreName', 'Uncategorized', {
    description: 'Default genre for migrated movies. Edit each movie to pick the right one.',
  });
  const directorId = await ensureRecord('directors', 'lastName', 'Director', {
    firstName: 'Unknown',
    nationality: 'Unknown',
    birthyear: 0,
  });

  let done = 0;
  for (const old of legacy) {
    const d = old.data();
    // Create the new document first, then delete the old one, so nothing is lost on failure
    await createRecord(
      'movies',
      {
        title: d.title ?? '',
        description: d.description ?? '',
        releaseYear: Number(d.releaseYear ?? d.releaseDate) || 0,
        genreId,
        directorId,
        duration: Number(d.duration) || 0,
        rating: Number(d.rating) || 0,
        receivedOscar: Boolean(d.receivedOscar ?? d.gotOscar),
        posterURL: d.posterURL ?? d.poster ?? '',
        trailerUrl: d.trailerUrl ?? '',
      },
      [['genres', genreId, 'Genre'], ['directors', directorId, 'Director']]
    );
    await old.ref.delete();
    done++;
  }
  return done;
};

// Keeps the oldest copy (lowest ID) of every repeated genre, director, actor and movie,
// and moves everything that pointed at a removed copy over to the kept one.
// Movies owned by another user are never removed: only copies this user may delete are cleaned up.
const removeDuplicates = async (user) => {
  const data = Object.fromEntries(await Promise.all(COLLECTION_NAMES.map(async (n) => [n, await listAll(n)])));
  const updates = new Map(); // path -> { ref, data }
  const deletes = new Map(); // path -> ref
  const pathOf = (c, row) => `${c}/${row.docId}`;
  const gone = (c, row) => deletes.has(pathOf(c, row));
  const update = (c, row, fields) => {
    Object.assign(row, fields); // keep the local copy in step with what we save
    const path = pathOf(c, row);
    updates.set(path, { ref: docRef(c, row.docId), data: { ...updates.get(path)?.data, ...fields } });
  };
  const remove = (c, row) => deletes.set(pathOf(c, row), docRef(c, row.docId));
  const removed = { genres: 0, directors: 0, actors: 0, movies: 0 };

  // Genres and directors: repoint the movies, then remove the extra copies
  for (const [c, field] of [['genres', 'genreId'], ['directors', 'directorId']]) {
    for (const [keep, ...extras] of duplicateGroups(c, data[c])) {
      for (const extra of extras) {
        data.movies.filter((m) => m[field] === extra[field]).forEach((m) => update('movies', m, { [field]: keep[field] }));
        remove(c, extra);
        removed[c]++;
      }
    }
  }

  // Actors: repoint the cast links
  for (const [keep, ...extras] of duplicateGroups('actors', data.actors)) {
    for (const extra of extras) {
      data.movieActors.filter((l) => l.actorId === extra.actorId).forEach((l) => update('movieActors', l, { actorId: keep.actorId }));
      remove('actors', extra);
      removed.actors++;
    }
  }

  // The same actor must not appear twice in one movie
  const pairs = new Set();
  for (const link of [...data.movieActors].sort((a, b) => a.movieActorId - b.movieActorId)) {
    const key = `${link.movieId}|${link.actorId}`;
    if (pairs.has(key)) remove('movieActors', link);
    else pairs.add(key);
  }

  // Movies: move cast and reviews to the kept movie (skipping ones it already has)
  for (const [keep, ...allExtras] of duplicateGroups('movies', data.movies)) {
    const extras = allExtras.filter((m) => canEditMovie(m, user));
    for (const extra of extras) {
      for (const link of data.movieActors.filter((l) => l.movieId === extra.movieId && !gone('movieActors', l))) {
        const has = data.movieActors.some(
          (o) => o !== link && o.movieId === keep.movieId && o.actorId === link.actorId && !gone('movieActors', o)
        );
        if (has) remove('movieActors', link);
        else update('movieActors', link, { movieId: keep.movieId });
      }
      for (const review of data.reviews.filter((r) => r.movieId === extra.movieId)) {
        const has = data.reviews.some(
          (o) =>
            o !== review && o.movieId === keep.movieId && !gone('reviews', o) &&
            norm(o.reviewerName) === norm(review.reviewerName) && norm(o.comment) === norm(review.comment)
        );
        if (has) remove('reviews', review);
        else update('reviews', review, { movieId: keep.movieId });
      }
      remove('movies', extra);
      removed.movies++;
    }
  }

  // Save everything (a batch is limited to 500 writes)
  const ops = [
    ...[...updates.entries()].filter(([path]) => !deletes.has(path)).map(([, u]) => ['update', u.ref, u.data]),
    ...[...deletes.values()].map((ref) => ['delete', ref]),
  ];
  for (let i = 0; i < ops.length; i += 400) {
    const batch = db.batch();
    for (const [type, ref, fields] of ops.slice(i, i + 400)) {
      if (type === 'update') batch.update(ref, fields);
      else batch.delete(ref);
    }
    await batch.commit();
  }
  return removed;
};

module.exports = { migrateLegacyMovies, removeDuplicates };
