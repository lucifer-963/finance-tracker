const { Op } = require('sequelize');
const moment = require('moment');
const { Transaction, IncomeSource, ExpenseCategory } = require('../models');

async function getMonthlyReport(req, res) {
  try {
    const year = parseInt(req.query.year, 10) || moment().year();
    const month = parseInt(req.query.month, 10) || moment().month() + 1;
    const start = moment({ year, month: month - 1 }).startOf('month').format('YYYY-MM-DD');
    const end = moment({ year, month: month - 1 }).endOf('month').format('YYYY-MM-DD');

    const transactions = await Transaction.findAll({
      where: {
        user_id: req.userId,
        transaction_date: { [Op.gte]: start, [Op.lte]: end },
      },
      include: [
        { model: IncomeSource, attributes: ['id', 'name'], required: false },
        { model: ExpenseCategory, attributes: ['id', 'name'], required: false },
      ],
      order: [['transaction_date', 'ASC']],
    });

    let incomeTotal = 0;
    let expenseTotal = 0;
    const incomeBySource = {};
    const expenseByCategory = {};
    const items = transactions.map((t) => {
      const amt = Number(t.amount);
      const item = {
        id: t.id,
        type: t.type,
        amount: amt,
        currency: t.currency || 'INR',
        date: t.transaction_date,
        description: t.description,
        source: t.IncomeSource ? t.IncomeSource.name : null,
        category: t.ExpenseCategory ? t.ExpenseCategory.name : null,
      };
      if (t.type === 'income') {
        incomeTotal += amt;
        const key = item.source || 'Uncategorized';
        incomeBySource[key] = (incomeBySource[key] || 0) + amt;
      } else {
        expenseTotal += amt;
        const key = item.category || 'Uncategorized';
        expenseByCategory[key] = (expenseByCategory[key] || 0) + amt;
      }
      return item;
    });

    return res.json({
      period: { year, month, start, end },
      summary: {
        income: Math.round(incomeTotal * 100) / 100,
        expenses: Math.round(expenseTotal * 100) / 100,
        net: Math.round((incomeTotal - expenseTotal) * 100) / 100,
      },
      incomeBySource: Object.entries(incomeBySource).map(([name, total]) => ({
        name,
        total: Math.round(total * 100) / 100,
      })),
      expenseByCategory: Object.entries(expenseByCategory).map(([name, total]) => ({
        name,
        total: Math.round(total * 100) / 100,
      })),
      transactions: items,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to generate report' });
  }
}

module.exports = { getMonthlyReport };

