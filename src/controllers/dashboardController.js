const { Op } = require('sequelize');
const moment = require('moment');
const { Transaction } = require('../models');

async function getDashboard(req, res) {
  try {
    const now = moment();
    const startOfMonth = now.clone().startOf('month').format('YYYY-MM-DD');
    const endOfMonth = now.clone().endOf('month').format('YYYY-MM-DD');

    const transactions = await Transaction.findAll({
      where: {
        user_id: req.userId,
        transaction_date: { [Op.gte]: startOfMonth, [Op.lte]: endOfMonth },
      },
      attributes: ['type', 'amount'],
    });

    let incomeTotal = 0;
    let expenseTotal = 0;
    for (const t of transactions) {
      const amt = Number(t.amount);
      if (t.type === 'income') incomeTotal += amt;
      else expenseTotal += amt;
    }
    const savings = incomeTotal - expenseTotal;

    const monthsData = [];
    for (let i = 5; i >= 0; i--) {
      const d = now.clone().subtract(i, 'months');
      const start = d.clone().startOf('month').format('YYYY-MM-DD');
      const end = d.clone().endOf('month').format('YYYY-MM-DD');
      const monthTransactions = await Transaction.findAll({
        where: {
          user_id: req.userId,
          transaction_date: { [Op.gte]: start, [Op.lte]: end },
        },
        attributes: ['type', 'amount'],
      });
      let inc = 0;
      let exp = 0;
      for (const t of monthTransactions) {
        const a = Number(t.amount);
        if (t.type === 'income') inc += a;
        else exp += a;
      }
      monthsData.push({
        month: d.format('YYYY-MM'),
        label: d.format('MMM YYYY'),
        income: Math.round(inc * 100) / 100,
        expenses: Math.round(exp * 100) / 100,
        savings: Math.round((inc - exp) * 100) / 100,
      });
    }

    return res.json({
      currentMonth: {
        income: Math.round(incomeTotal * 100) / 100,
        expenses: Math.round(expenseTotal * 100) / 100,
        savings: Math.round(savings * 100) / 100,
      },
      byMonth: monthsData,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to load dashboard' });
  }
}

module.exports = { getDashboard };

