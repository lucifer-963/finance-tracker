const { Op } = require('sequelize');
const moment = require('moment');
const { Transaction, ExpenseCategory } = require('../models');

const ANOMALY_MULTIPLIER = 1.8;
const MIN_MONTHS_HISTORY = 2;

async function getAnomalies(req, res) {
  try {
    const now = moment();
    const currentStart = now.clone().startOf('month').format('YYYY-MM-DD');
    const currentEnd = now.clone().endOf('month').format('YYYY-MM-DD');
    const historyStart = now.clone().subtract(12, 'months').startOf('month').format('YYYY-MM-DD');

    const allExpenses = await Transaction.findAll({
      where: {
        user_id: req.userId,
        type: 'expense',
        transaction_date: { [Op.gte]: historyStart, [Op.lte]: currentEnd },
        expense_category_id: { [Op.not]: null },
      },
      attributes: ['expense_category_id', 'amount', 'transaction_date'],
      include: [{ model: ExpenseCategory, attributes: ['id', 'name'] }],
    });

    const byCategoryByMonth = {};
    for (const t of allExpenses) {
      const catId = t.expense_category_id;
      const monthKey = moment(t.transaction_date).format('YYYY-MM');
      if (!byCategoryByMonth[catId]) byCategoryByMonth[catId] = {};
      byCategoryByMonth[catId][monthKey] =
        (byCategoryByMonth[catId][monthKey] || 0) + Number(t.amount);
    }

    const currentMonthKey = now.format('YYYY-MM');
    const anomalies = [];

    for (const [catId, byMonth] of Object.entries(byCategoryByMonth)) {
      const currentSpend = byMonth[currentMonthKey] || 0;
      const months = Object.keys(byMonth).filter((m) => m !== currentMonthKey);
      if (months.length < MIN_MONTHS_HISTORY || currentSpend <= 0) continue;

      const historicalTotal = months.reduce((sum, m) => sum + (byMonth[m] || 0), 0);
      const avg = historicalTotal / months.length;
      if (avg <= 0) continue;

      const ratio = currentSpend / avg;
      if (ratio >= ANOMALY_MULTIPLIER) {
        const catName =
          allExpenses.find((t) => String(t.expense_category_id) === catId)?.ExpenseCategory?.name ||
          'Category';
        anomalies.push({
          categoryId: parseInt(catId, 10),
          categoryName: catName,
          currentMonthSpend: Math.round(currentSpend * 100) / 100,
          historicalAverage: Math.round(avg * 100) / 100,
          ratio: Math.round(ratio * 100) / 100,
          message: `${catName} spending this month (${currentSpend.toFixed(
            2
          )}) is ${ratio.toFixed(1)}x your average (${avg.toFixed(2)}).`,
        });
      }
    }

    const recentTransactions = await Transaction.findAll({
      where: {
        user_id: req.userId,
        type: 'expense',
        transaction_date: { [Op.gte]: historyStart },
      },
      attributes: ['id', 'amount', 'transaction_date', 'description', 'expense_category_id'],
      include: [{ model: ExpenseCategory, attributes: ['name'], required: false }],
    });
    const avgTxSize =
      recentTransactions.length > 0
        ? recentTransactions.reduce((s, t) => s + Math.abs(Number(t.amount)), 0) /
          recentTransactions.length
        : 0;
    const largeTransactions = recentTransactions.filter(
      (t) => avgTxSize > 0 && Number(t.amount) >= avgTxSize * 3
    );

    return res.json({
      spendingAnomalies: anomalies,
      largeTransactions: largeTransactions.slice(0, 10).map((t) => ({
        id: t.id,
        amount: Number(t.amount),
        date: t.transaction_date,
        description: t.description,
        category: t.ExpenseCategory ? t.ExpenseCategory.name : null,
        message: `Unusually large transaction: ${Number(t.amount).toFixed(2)}`,
      })),
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to compute anomalies' });
  }
}

module.exports = { getAnomalies };

