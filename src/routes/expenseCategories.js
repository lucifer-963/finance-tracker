const express = require('express');
const authMiddleware = require('../middleware/auth');
const expenseCategoriesController = require('../controllers/expenseCategoriesController');

const router = express.Router();
router.use(authMiddleware);

router.get('/', expenseCategoriesController.listExpenseCategories);
router.post('/', expenseCategoriesController.createExpenseCategory);
router.put('/:id', expenseCategoriesController.updateExpenseCategory);
// When deleting a category: transactions keep existing but expense_category_id is SET NULL (handled by model)
router.delete('/:id', expenseCategoriesController.deleteExpenseCategory);

module.exports = router;
