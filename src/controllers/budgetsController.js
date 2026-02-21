const { Op } = require('sequelize');
const moment = require('moment');
const { Budget, ExpenseCategory, Transaction, User } = require('../models');
const { checkAndNotifyBudgetOverruns } = require('../services/notificationService');

async function listBudgets(req, res) {
  try {
    const year = parseInt(req.query.year, 10) || moment().year();
    const month = parseInt(req.query.month, 10) || moment().month() + 1;

    const budgets = await Budget.findAll({
      where: { user_id: req.userId, month, year },
      include: [{ model: ExpenseCategory, attributes: ['id', 'name'] }],
    });

    const start = moment({ year, month: month - 1 }).startOf('month').format('YYYY-MM-DD');
    const end = moment({ year, month: month - 1 }).endOf('month').format('YYYY-MM-DD');

    const spentByCategory = {};
    const expenseTransactions = await Transaction.findAll({
      where: {
        user_id: req.userId,
        type: 'expense',
        transaction_date: { [Op.gte]: start, [Op.lte]: end },
        expense_category_id: { [Op.not]: null },
      },
      attributes: ['expense_category_id', 'amount'],
    });
    for (const t of expenseTransactions) {
      const id = t.expense_category_id;
      spentByCategory[id] = (spentByCategory[id] || 0) + Number(t.amount);
    }

    const list = budgets.map((b) => {
      const spent = spentByCategory[b.expense_category_id] || 0;
      const limit = Number(b.amount);
      const remaining = Math.max(0, limit - spent);
      const over = spent > limit ? Math.round((spent - limit) * 100) / 100 : 0;
      return {
        id: b.id,
        category: b.ExpenseCategory ? b.ExpenseCategory.name : null,
        expense_category_id: b.expense_category_id,
        budgetAmount: limit,
        spent: Math.round(spent * 100) / 100,
        remaining: Math.round(remaining * 100) / 100,
        overBudget: Math.round(over * 100) / 100,
        percentUsed: limit > 0 ? Math.round((spent / limit) * 100) : 0,
      };
    });

    const user = await User.findByPk(req.userId, { attributes: ['email'] });
    if (user && user.email) {
      checkAndNotifyBudgetOverruns(req.userId, user.email, month, year).catch((err) =>
        console.error('Budget notification check failed:', err)
      );
    }

    return res.json({ month, year, budgets: list });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list budgets' });
  }
}

async function upsertBudget(req, res) {
  try {
    const { expense_category_id, amount, month, year } = req.body;
    if (!expense_category_id || amount === undefined || amount === null) {
      return res.status(400).json({ error: 'expense_category_id and amount are required' });
    }
    const amt = Math.round(Number(amount) * 100) / 100;
    if (amt < 0) return res.status(400).json({ error: 'Amount must be non-negative' });

    const m = parseInt(month, 10) || moment().month() + 1;
    const y = parseInt(year, 10) || moment().year();

    const category = await ExpenseCategory.findOne({
      where: { id: expense_category_id, user_id: req.userId },
    });
    if (!category) return res.status(404).json({ error: 'Expense category not found' });

    const [budget] = await Budget.findOrCreate({
      where: { user_id: req.userId, expense_category_id, month: m, year: y },
      defaults: { amount: amt },
    });
    if (budget.amount !== amt) {
      budget.amount = amt;
      await budget.save();
    }
    const withCat = await Budget.findByPk(budget.id, {
      include: [{ model: ExpenseCategory, attributes: ['id', 'name'] }],
    });
    return res.json(withCat);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to set budget' });
  }
}

async function deleteBudget(req, res) {
  try {
    const budget = await Budget.findOne({
      where: { id: req.params.id, user_id: req.userId },
    });
    if (!budget) return res.status(404).json({ error: 'Budget not found' });
    await budget.destroy();
    return res.json({ message: 'Deleted' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to delete budget' });
  }
}

module.exports = {
  listBudgets,
  upsertBudget,
  deleteBudget,
};

