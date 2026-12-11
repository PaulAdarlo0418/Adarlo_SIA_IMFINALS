const express = require('express');
const requireAuth = require('../middleware/requireAuth');

// Standard routes for a collection. Reading is public; changing needs a logged-in user.
module.exports = (c) => {
  const router = express.Router();
  router.get('/', c.list);
  router.get('/:id', c.getById);
  router.post('/', requireAuth, c.create);
  router.put('/:id', requireAuth, c.replace);
  router.patch('/:id', requireAuth, c.patch);
  router.delete('/:id', requireAuth, c.remove);
  return router;
};
