const crud = require('./crudFactory');
const HttpError = require('../utils/HttpError');
const { listAll } = require('../services/dataService');
const { validateGenre } = require('../services/validators');

// Genre names must be unique
const check = async (data, existing) => {
  const all = await listAll('genres');
  const name = data.genreName.toLowerCase();
  if (all.some((g) => g.genreName.toLowerCase() === name && g.docId !== existing?.docId)) {
    throw new HttpError(409, `Genre "${data.genreName}" already exists.`);
  }
};

module.exports = crud({ collection: 'genres', key: 'genre', validate: validateGenre, check });
