const express = require('express');
const authMiddleware = require('../middleware/auth');
const budgetsController = require('../controllers/budgetsController');

const router = express.Router();
router.use(authMiddleware);

router.get('/', budgetsController.listBudgets);
router.post('/', budgetsController.upsertBudget);
router.delete('/:id', budgetsController.deleteBudget);

module.exports = router;
