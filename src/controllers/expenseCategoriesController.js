const { ExpenseCategory, Transaction } = require('../models');

async function listExpenseCategories(req, res) {
  try {
    const list = await ExpenseCategory.findAll({
      where: { user_id: req.userId },
      order: [['name', 'ASC']],
    });
    return res.json(list);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list expense categories' });
  }
}

async function createExpenseCategory(req, res) {
  try {
    const name = req.body.name && String(req.body.name).trim();
    if (!name) return res.status(400).json({ error: 'Name is required' });
    const category = await ExpenseCategory.create({ user_id: req.userId, name });
    return res.status(201).json(category);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to create expense category' });
  }
}

async function updateExpenseCategory(req, res) {
  try {
    const category = await ExpenseCategory.findOne({
      where: { id: req.params.id, user_id: req.userId },
    });
    if (!category) return res.status(404).json({ error: 'Expense category not found' });
    const name = req.body.name && String(req.body.name).trim();
    if (name) category.name = name;
    await category.save();
    return res.json(category);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to update expense category' });
  }
}

async function deleteExpenseCategory(req, res) {
  try {
    const category = await ExpenseCategory.findOne({
      where: { id: req.params.id, user_id: req.userId },
    });
    if (!category) return res.status(404).json({ error: 'Expense category not found' });
    await Transaction.update(
      { expense_category_id: null },
      { where: { expense_category_id: category.id, user_id: req.userId } }
    );
    await category.destroy();
    return res.json({
      message: 'Deleted. Existing transactions were unlinked from this category.',
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to delete expense category' });
  }
}

module.exports = {
  listExpenseCategories,
  createExpenseCategory,
  updateExpenseCategory,
  deleteExpenseCategory,
};

