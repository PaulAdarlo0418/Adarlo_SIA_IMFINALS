const express = require('express');
const crudRouter = require('./crudRouter');

const router = express.Router();

router.use('/auth', require('./authRoutes'));
router.use('/movies', require('./movieRoutes'));
router.use('/genres', crudRouter(require('../controllers/genreController')));
router.use('/directors', crudRouter(require('../controllers/personController').directors));
router.use('/actors', crudRouter(require('../controllers/personController').actors));
router.use('/cast', crudRouter(require('../controllers/castController')));
router.use('/reviews', crudRouter(require('../controllers/reviewController')));
router.use('/admin', require('./adminRoutes'));

module.exports = router;
