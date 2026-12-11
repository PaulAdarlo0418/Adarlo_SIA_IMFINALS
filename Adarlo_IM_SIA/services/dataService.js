// Data layer for the REST API. Same rules as the website had before:
//  - every document uses an incremental number as its document ID ("1", "2", ...) and also stores it
//    inside the document (movieId, genreId, ...). The next number comes from the "counters" collection,
//    read inside a transaction so two requests can never get the same ID.
//  - Firestore has no foreign keys, so references are checked here before saving / deleting.
const { FieldValue } = require('firebase-admin/firestore');
const db = require('../configuration/firebaseConfig');
const HttpError = require('../utils/HttpError');

// collection name -> name of its ID field
const ID_FIELD = {
  movies: 'movieId',
  genres: 'genreId',
  directors: 'directorId',
  actors: 'actorId',
  movieActors: 'movieActorId',
  reviews: 'reviewId',
};
const LABEL = {
  movies: 'Movie',
  genres: 'Genre',
  directors: 'Director',
  actors: 'Actor',
  movieActors: 'Cast entry',
  reviews: 'Review',
};
const COLLECTION_NAMES = Object.keys(ID_FIELD);

const col = (name) => db.collection(name);
const docRef = (name, id) => db.collection(name).doc(String(id));

// Old movies used releaseDate / gotOscar / poster. Show them with the new names.
const normalizeMovie = (d) => ({
  ...d,
  releaseYear: d.releaseYear ?? d.releaseDate ?? '',
  receivedOscar: d.receivedOscar ?? d.gotOscar ?? false,
  posterURL: d.posterURL ?? d.poster ?? '',
  legacy: d.movieId === undefined,
});

// Firestore document -> plain JSON object (timestamps become ISO date strings)
const serialize = (name, snap) => {
  const raw = { ...snap.data(), docId: snap.id };
  for (const key of Object.keys(raw)) {
    if (raw[key] && typeof raw[key].toDate === 'function') raw[key] = raw[key].toDate().toISOString();
  }
  return name === 'movies' ? normalizeMovie(raw) : raw;
};

// READ: all documents of a collection (optionally filtered by equality), sorted by numeric ID
const listAll = async (name, filters = {}) => {
  let query = col(name);
  for (const [field, value] of Object.entries(filters)) query = query.where(field, '==', value);
  const snap = await query.get();
  const field = ID_FIELD[name];
  return snap.docs
    .map((d) => serialize(name, d))
    .sort((a, b) => (a[field] ?? Infinity) - (b[field] ?? Infinity));
};

const getOne = async (name, docId) => {
  const snap = await docRef(name, docId).get();
  if (!snap.exists) throw new HttpError(404, `${LABEL[name]} not found.`);
  return serialize(name, snap);
};

// Throws 400 unless every referenced document exists. refs = [[collection, id, label], ...]
const assertRefs = async (refs) => {
  for (const [name, id, label] of refs) {
    const snap = await docRef(name, id).get();
    if (!snap.exists) throw new HttpError(400, `${label} #${id} does not exist.`);
  }
};

// CREATE: saves a document under the next incremental ID and returns that ID
const createRecord = (name, data, refs = []) => {
  const idField = ID_FIELD[name];
  const counterRef = db.collection('counters').doc(name);
  return db.runTransaction(async (tx) => {
    // Transactions need all reads before any writes
    for (const [refName, refId, label] of refs) {
      const snap = await tx.get(docRef(refName, refId));
      if (!snap.exists) throw new HttpError(400, `${label} #${refId} does not exist.`);
    }
    const counter = await tx.get(counterRef);
    let id = (counter.exists ? Number(counter.data().last) : 0) + 1;
    // Skip numbers already used (for example documents added by hand in the console)
    while ((await tx.get(docRef(name, id))).exists) id++;

    // The generated ID always wins, even if `data` carries an ID field
    tx.set(docRef(name, id), { ...data, [idField]: id });
    tx.set(counterRef, { last: id });
    return id;
  });
};

// UPDATE: the document must exist and its references must still be valid
const updateRecord = async (name, docId, data, refs = []) => {
  const ref = docRef(name, docId);
  if (!(await ref.get()).exists) throw new HttpError(404, `${LABEL[name]} not found.`);
  await assertRefs(refs);
  await ref.update(data);
};

// Movies saved long ago used other field names; they are removed whenever a movie is saved again
const LEGACY_MOVIE_FIELDS = {
  releaseDate: FieldValue.delete(),
  gotOscar: FieldValue.delete(),
  poster: FieldValue.delete(),
};

const countWhere = async (name, field, value) => (await col(name).where(field, '==', value).get()).size;

// DELETE: blocks deletes that would leave broken references,
// and removes a movie's cast links and reviews together with the movie.
const deleteRecord = async (name, docId) => {
  const ref = docRef(name, docId);
  if (!(await ref.get()).exists) throw new HttpError(404, `${LABEL[name]} not found.`);
  const id = Number(docId);

  if (name === 'genres') {
    const n = await countWhere('movies', 'genreId', id);
    if (n) throw new HttpError(409, `Cannot delete: ${n} movie(s) still use this genre.`);
  }
  if (name === 'directors') {
    const n = await countWhere('movies', 'directorId', id);
    if (n) throw new HttpError(409, `Cannot delete: ${n} movie(s) still use this director.`);
  }
  if (name === 'actors') {
    const n = await countWhere('movieActors', 'actorId', id);
    if (n) throw new HttpError(409, `Cannot delete: this actor is still in the cast of ${n} movie(s). Remove them from the cast first.`);
  }

  if (name === 'movies' && !Number.isNaN(id)) {
    const batch = db.batch();
    for (const child of ['movieActors', 'reviews']) {
      const snap = await col(child).where('movieId', '==', id).get();
      snap.forEach((d) => batch.delete(d.ref));
    }
    batch.delete(ref);
    await batch.commit();
    return;
  }

  await ref.delete();
};

module.exports = {
  db,
  ID_FIELD,
  LABEL,
  COLLECTION_NAMES,
  LEGACY_MOVIE_FIELDS,
  docRef,
  listAll,
  getOne,
  assertRefs,
  createRecord,
  updateRecord,
  deleteRecord,
};
