const express = require('express');
const authMiddleware = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const transactionsController = require('../controllers/transactionsController');

const router = express.Router();
router.use(authMiddleware);

router.get('/', transactionsController.listTransactions);
router.post('/', transactionsController.createTransaction);
router.get('/:id', transactionsController.getTransaction);
router.put('/:id', transactionsController.updateTransaction);
router.delete('/:id', transactionsController.deleteTransaction);

// Receipt upload
router.post('/:id/receipt', upload.single('receipt'), transactionsController.uploadReceipt);

module.exports = router;
