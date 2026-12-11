const crud = require('./crudFactory');
const HttpError = require('../utils/HttpError');
const { listAll } = require('../services/dataService');
const { validatePerson } = require('../services/validators');

const personKey = (p) => `${String(p.firstName).trim().toLowerCase()} ${String(p.lastName).trim().toLowerCase()}`;

// Directors and actors work the same way: the same first + last name cannot be added twice
const people = (collection, key) =>
  crud({
    collection,
    key,
    validate: validatePerson,
    check: async (data, existing) => {
      const all = await listAll(collection);
      if (all.some((p) => personKey(p) === personKey(data) && p.docId !== existing?.docId)) {
        throw new HttpError(409, `${data.firstName} ${data.lastName} already exists.`);
      }
    },
  });

module.exports = {
  directors: people('directors', 'director'),
  actors: people('actors', 'actor'),
};
