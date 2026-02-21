const { Op } = require('sequelize');
const moment = require('moment');
const { suggestExpenseCategory, getFinancialTips, isConfigured } = require('../services/openaiService');
const { Transaction, ExpenseCategory } = require('../models');

async function suggestCategory(req, res) {
  try {
    const description = req.query.description || req.query.q || '';
    if (!description.trim()) {
      return res.status(400).json({ error: 'description (or q) is required' });
    }
    if (!isConfigured()) {
      return res.status(503).json({ error: 'AI service not configured', suggested: null });
    }
    const suggested = await suggestExpenseCategory(description.trim());
    if (!suggested) {
      return res.status(502).json({ error: 'AI suggestion unavailable', suggested: null });
    }
    return res.json({ suggested });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Suggestion failed' });
  }
}

async function financialTips(req, res) {
  try {
    if (!isConfigured()) {
      return res.status(503).json({ error: 'AI service not configured', tips: null });
    }
    const now = moment();
    const start = now.clone().startOf('month').format('YYYY-MM-DD');
    const end = now.clone().endOf('month').format('YYYY-MM-DD');
    const transactions = await Transaction.findAll({
      where: { user_id: req.userId, transaction_date: { [Op.gte]: start, [Op.lte]: end } },
      attributes: ['type', 'amount', 'expense_category_id'],
      include: [{ model: ExpenseCategory, attributes: ['name'], required: false }],
    });
    let incomeTotal = 0;
    let expenseTotal = 0;
    const categoryTotals = {};
    for (const t of transactions) {
      const amt = Number(t.amount);
      if (t.type === 'income') incomeTotal += amt;
      else {
        expenseTotal += amt;
        const name = t.ExpenseCategory ? t.ExpenseCategory.name : 'Uncategorized';
        categoryTotals[name] = (categoryTotals[name] || 0) + amt;
      }
    }
    const topCategories = Object.entries(categoryTotals)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, total]) => `${name}: ${total.toFixed(2)}`)
      .join(', ');
    const savings = incomeTotal - expenseTotal;
    const tips = await getFinancialTips(incomeTotal, expenseTotal, savings, topCategories || 'None');
    if (!tips) {
      return res.status(502).json({ error: 'AI tips unavailable', tips: null });
    }
    return res.json({ tips });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to get tips' });
  }
}

module.exports = {
  suggestCategory,
  financialTips,
};

