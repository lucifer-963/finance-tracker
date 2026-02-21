const { Op } = require('sequelize');
const { Transaction, IncomeSource, ExpenseCategory } = require('../models');

function roundAmount(value) {
  const n = Number(value);
  if (Number.isNaN(n)) return null;
  return Math.round(n * 100) / 100;
}

async function listTransactions(req, res) {
  try {
    const { type, from, to, categoryId, sourceId } = req.query;
    const where = { user_id: req.userId };
    if (type) where.type = type;
    if (from || to) {
      where.transaction_date = {};
      if (from) where.transaction_date[Op.gte] = from;
      if (to) where.transaction_date[Op.lte] = to;
    }
    if (categoryId) where.expense_category_id = categoryId;
    if (sourceId) where.income_source_id = sourceId;

    const list = await Transaction.findAll({
      where,
      include: [
        { model: IncomeSource, attributes: ['id', 'name'], required: false },
        { model: ExpenseCategory, attributes: ['id', 'name'], required: false },
      ],
      order: [
        ['transaction_date', 'DESC'],
        ['id', 'DESC'],
      ],
    });
    return res.json(list);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list transactions' });
  }
}

async function createTransaction(req, res) {
  try {
    const {
      type,
      amount,
      transaction_date,
      description,
      income_source_id,
      expense_category_id,
      currency,
    } = req.body;
    if (!type || !['income', 'expense'].includes(type)) {
      return res.status(400).json({ error: 'type must be income or expense' });
    }
    const amt = roundAmount(amount);
    if (amt === null) return res.status(400).json({ error: 'Valid amount is required' });
    if (!transaction_date) {
      return res.status(400).json({ error: 'transaction_date is required' });
    }
    const curr = (currency && String(currency).toUpperCase().slice(0, 3)) || 'INR';

    const transaction = await Transaction.create({
      user_id: req.userId,
      type,
      amount: amt,
      transaction_date,
      description: description ? String(description).trim() : null,
      income_source_id: type === 'income' ? income_source_id || null : null,
      expense_category_id: type === 'expense' ? expense_category_id || null : null,
      currency: curr,
    });
    const withAssoc = await Transaction.findByPk(transaction.id, {
      include: [
        { model: IncomeSource, attributes: ['id', 'name'], required: false },
        { model: ExpenseCategory, attributes: ['id', 'name'], required: false },
      ],
    });
    return res.status(201).json(withAssoc);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to create transaction' });
  }
}

async function getTransaction(req, res) {
  try {
    const transaction = await Transaction.findOne({
      where: { id: req.params.id, user_id: req.userId },
      include: [
        { model: IncomeSource, attributes: ['id', 'name'], required: false },
        { model: ExpenseCategory, attributes: ['id', 'name'], required: false },
      ],
    });
    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });
    return res.json(transaction);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to get transaction' });
  }
}

async function updateTransaction(req, res) {
  try {
    const transaction = await Transaction.findOne({
      where: { id: req.params.id, user_id: req.userId },
    });
    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });

    const {
      type,
      amount,
      transaction_date,
      description,
      income_source_id,
      expense_category_id,
      currency,
    } = req.body;
    if (type && ['income', 'expense'].includes(type)) transaction.type = type;
    const amt = amount !== undefined ? roundAmount(amount) : null;
    if (amt !== null) transaction.amount = amt;
    if (transaction_date) transaction.transaction_date = transaction_date;
    if (description !== undefined) {
      transaction.description = description ? String(description).trim() : null;
    }
    if (currency && /^[A-Za-z]{3}$/.test(currency)) {
      transaction.currency = currency.toUpperCase().slice(0, 3);
    }
    if (transaction.type === 'income') {
      transaction.income_source_id =
        income_source_id !== undefined ? income_source_id || null : transaction.income_source_id;
      transaction.expense_category_id = null;
    } else {
      transaction.expense_category_id =
        expense_category_id !== undefined
          ? expense_category_id || null
          : transaction.expense_category_id;
      transaction.income_source_id = null;
    }
    await transaction.save();
    const withAssoc = await Transaction.findByPk(transaction.id, {
      include: [
        { model: IncomeSource, attributes: ['id', 'name'], required: false },
        { model: ExpenseCategory, attributes: ['id', 'name'], required: false },
      ],
    });
    return res.json(withAssoc);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to update transaction' });
  }
}

async function deleteTransaction(req, res) {
  try {
    const transaction = await Transaction.findOne({
      where: { id: req.params.id, user_id: req.userId },
    });
    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });
    await transaction.destroy();
    return res.json({ message: 'Deleted' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to delete transaction' });
  }
}

async function uploadReceipt(req, res) {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const transaction = await Transaction.findOne({
      where: { id: req.params.id, user_id: req.userId },
    });
    if (!transaction) return res.status(404).json({ error: 'Transaction not found' });
    transaction.receipt_path = req.file.filename;
    await transaction.save();
    const withAssoc = await Transaction.findByPk(transaction.id, {
      include: [
        { model: IncomeSource, attributes: ['id', 'name'], required: false },
        { model: ExpenseCategory, attributes: ['id', 'name'], required: false },
      ],
    });
    return res.json(withAssoc);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to upload receipt' });
  }
}

module.exports = {
  listTransactions,
  createTransaction,
  getTransaction,
  updateTransaction,
  deleteTransaction,
  uploadReceipt,
};

