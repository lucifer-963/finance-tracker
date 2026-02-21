const express = require('express');
const authMiddleware = require('../middleware/auth');
const incomeSourcesController = require('../controllers/incomeSourcesController');

const router = express.Router();
router.use(authMiddleware);

router.get('/', incomeSourcesController.listIncomeSources);
router.post('/', incomeSourcesController.createIncomeSource);
router.put('/:id', incomeSourcesController.updateIncomeSource);
router.delete('/:id', incomeSourcesController.deleteIncomeSource);

module.exports = router;
