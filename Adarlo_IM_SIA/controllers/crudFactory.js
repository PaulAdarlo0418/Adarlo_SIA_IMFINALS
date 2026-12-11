// Builds the standard handlers (list, get, create, replace, patch, remove) for one collection,
// so genres, directors, actors, cast and reviews don't each repeat the same code.
const { LABEL, listAll, getOne, createRecord, updateRecord, deleteRecord } = require('../services/dataService');

module.exports = ({
  collection,
  key,                                  // name used in the JSON answer, e.g. "genre"
  validate,                             // (body, partial) => cleaned fields
  validateUpdate = (body, existing, partial) => validate(body, partial),
  refs = () => [],                      // (data) => [[collection, id, label], ...] that must exist
  check = async () => {},               // (data, existing) => throws 409 if it would break a rule
  extraCreate = () => ({}),             // (data, req) => extra fields added when creating (review date, owner)
  extraUpdate = () => ({}),             // extra fields written when replacing
  ownerFields = () => ({}),             // (existing, req) => extra fields written on every PUT / PATCH
  authorize = async () => {},           // (record, req) => throws 401 / 403 if this user may not do this
  present = (record) => record,         // (record, req) => what is sent back to the website
  filterKeys = [],                      // query parameters that filter the list, e.g. ?movieId=3
}) => {
  const label = LABEL[collection];
  const answer = async (message, id, status, req, res) =>
    res.status(status).json({ message, [key]: present(await getOne(collection, String(id)), req) });

  return {
    list: async (req, res) => {
      const filters = {};
      for (const k of filterKeys) {
        if (req.query[k] !== undefined) filters[k] = Number(req.query[k]);
      }
      res.json((await listAll(collection, filters)).map((r) => present(r, req)));
    },

    getById: async (req, res) => res.json(present(await getOne(collection, req.params.id), req)),

    create: async (req, res) => {
      const data = validate(req.body, false);
      await authorize(data, req);
      await check(data, null);
      const id = await createRecord(collection, { ...data, ...extraCreate(data, req) }, refs(data));
      await answer(`${label} created successfully`, id, 201, req, res);
    },

    // PUT: send the whole record again
    replace: async (req, res) => {
      const existing = await getOne(collection, req.params.id);
      await authorize(existing, req);
      const data = validateUpdate(req.body, existing, false);
      await check({ ...existing, ...data }, existing);
      await updateRecord(collection, req.params.id, { ...data, ...extraUpdate(data), ...ownerFields(existing, req) }, refs(data));
      await answer(`${label} updated successfully`, req.params.id, 200, req, res);
    },

    // PATCH: send only the fields that change
    patch: async (req, res) => {
      const existing = await getOne(collection, req.params.id);
      await authorize(existing, req);
      const data = validateUpdate(req.body, existing, true);
      await check({ ...existing, ...data }, existing);
      await updateRecord(collection, req.params.id, { ...data, ...ownerFields(existing, req) }, refs(data));
      await answer(`${label} updated successfully`, req.params.id, 200, req, res);
    },

    remove: async (req, res) => {
      const existing = await getOne(collection, req.params.id);
      await authorize(existing, req);
      await deleteRecord(collection, req.params.id);
      res.json({ message: `${label} deleted successfully`, [key]: present(existing, req) });
    },
  };
};
