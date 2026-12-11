const express = require('express');
const router = express.Router();

const requireAuth = require('../middleware/requireAuth');
const adminController = require('../controllers/adminController');

router.post('/migrate-legacy', requireAuth, adminController.migrate);
router.post('/remove-duplicates', requireAuth, adminController.dedupe);

module.exports = router;
