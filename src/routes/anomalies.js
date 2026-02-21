const express = require('express');
const authMiddleware = require('../middleware/auth');
const anomaliesController = require('../controllers/anomaliesController');

const router = express.Router();
router.use(authMiddleware);

router.get('/', anomaliesController.getAnomalies);

module.exports = router;
