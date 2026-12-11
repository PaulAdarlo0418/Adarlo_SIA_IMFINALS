// Checks and cleans what the website sends. Throws HttpError(400, message) for bad input.
const HttpError = require('../utils/HttpError');

const bad = (message) => {
  throw new HttpError(400, message);
};

// A typed link must be a web link (http / https). Returns "" for an empty value.
const cleanUrl = (raw = '') => {
  const value = String(raw).trim();
  if (!value) return '';
  const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withProtocol);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
};

// ----- reusable field checks -----
const text = (label) => (v) => {
  const t = String(v ?? '').trim();
  if (!t) bad(`${label} is required.`);
  return t;
};
const optionalText = (v) => String(v ?? '').trim();
const wholeNumber = (label, min, max) => (v) => {
  const n = Number(v);
  if (v === '' || v === null || !Number.isInteger(n) || n < min || n > max) bad(`${label} must be a whole number from ${min} to ${max}.`);
  return n;
};
const idNumber = (label) => (v) => {
  const n = Number(v);
  if (v === '' || v === null || !Number.isInteger(n) || n < 1) bad(`${label} must be a valid ID number.`);
  return n;
};
const link = (label) => (v) => {
  const t = String(v ?? '').trim();
  if (!t) return '';
  const cleaned = cleanUrl(t);
  if (!cleaned) bad(`${label} must be a valid web link (http or https).`);
  return cleaned;
};
const imageLink = (label) => (v) => {
  const t = String(v ?? '').trim();
  return t.startsWith('data:image/') ? t : link(label)(t);
};

// Runs `rules` over `body`.
//  - normal: every key in `required` must be present; keys in `defaults` fall back to their default.
//  - partial (PATCH): only the keys that were sent are checked and returned.
const run = (body, rules, { required = [], defaults = {}, partial = false } = {}) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) bad('Send the data as a JSON object.');
  const out = {};
  for (const [key, rule] of Object.entries(rules)) {
    if (body[key] === undefined) {
      if (partial) continue;
      if (required.includes(key)) bad(`${key} is required.`);
      if (key in defaults) out[key] = defaults[key];
      continue;
    }
    out[key] = rule(body[key]);
  }
  if (partial && Object.keys(out).length === 0) bad('Nothing to update: no known fields were sent.');
  return out;
};

const movieRules = {
  title: text('Title'),
  description: optionalText,
  releaseYear: wholeNumber('Release year', 1888, 2100),
  genreId: idNumber('Genre'),
  directorId: idNumber('Director'),
  duration: (v) => {
    const n = Number(v);
    if (v === '' || v === null || !(n > 0)) bad('Duration must be in minutes (more than 0).');
    return n;
  },
  rating: (v) => {
    const n = Number(v);
    if (v === '' || v === null || Number.isNaN(n) || n < 0 || n > 10) bad('Rating must be from 0 to 10.');
    return n;
  },
  receivedOscar: (v) => (typeof v === 'boolean' ? v : bad('receivedOscar must be true or false.')),
  posterURL: imageLink('posterURL'),
  trailerUrl: link('trailerUrl'),
};
const validateMovie = (body, partial = false) =>
  run(body, movieRules, {
    partial,
    required: ['title', 'releaseYear', 'genreId', 'directorId', 'duration', 'rating'],
    defaults: { description: '', receivedOscar: false, posterURL: '', trailerUrl: '' },
  });

const personRules = {
  firstName: text('First name'),
  lastName: text('Last name'),
  nationality: text('Nationality'),
  birthyear: wholeNumber('Birth year', 1850, 2100),
  photoURL: imageLink('photoURL'),
};
const validatePerson = (body, partial = false) =>
  run(body, personRules, {
    partial,
    required: ['firstName', 'lastName', 'nationality', 'birthyear'],
    defaults: { photoURL: '' },
  });

const genreRules = { genreName: text('Genre name'), description: optionalText };
const validateGenre = (body, partial = false) =>
  run(body, genreRules, { partial, required: ['genreName'], defaults: { description: '' } });

const castRules = {
  movieId: idNumber('movieId'),
  actorId: idNumber('actorId'),
  characterName: text('Character name'),
};
const validateCast = (body, partial = false) =>
  run(body, castRules, { partial, required: ['movieId', 'actorId', 'characterName'] });

const reviewRules = {
  movieId: idNumber('movieId'),
  reviewerName: text('Reviewer name'),
  rating: wholeNumber('Review rating', 1, 10),
  comment: optionalText,
};
const validateReview = (body, partial = false) =>
  run(body, reviewRules, { partial, required: ['movieId', 'reviewerName', 'rating'], defaults: { comment: '' } });

module.exports = {
  validateMovie,
  validatePerson,
  validateGenre,
  validateCast,
  validateReview,
};
