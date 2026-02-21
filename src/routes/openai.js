const express = require('express');
const authMiddleware = require('../middleware/auth');
const openaiController = require('../controllers/openaiController');

const router = express.Router();
router.use(authMiddleware);

router.get('/suggest-category', openaiController.suggestCategory);
router.get('/financial-tips', openaiController.financialTips);

module.exports = router;
