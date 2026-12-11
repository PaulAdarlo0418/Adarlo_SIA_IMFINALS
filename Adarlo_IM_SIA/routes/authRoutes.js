const express = require('express');
const { login } = require('../controllers/authController');

const router = express.Router();
router.post('/login', login); // public: this is how you get a token
module.exports = router;
