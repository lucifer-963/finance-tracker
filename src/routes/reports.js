const express = require('express');
const authMiddleware = require('../middleware/auth');
const reportsController = require('../controllers/reportsController');

const router = express.Router();
router.use(authMiddleware);

// Monthly income vs expenses report
router.get('/monthly', reportsController.getMonthlyReport);

module.exports = router;
