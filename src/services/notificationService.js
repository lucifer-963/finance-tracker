const nodemailer = require('nodemailer');

const SMTP_CONFIG = {
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_SECURE === 'true' || false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASSWORD,
  },
};
const FROM_EMAIL = process.env.SMTP_FROM_EMAIL || 'noreply@finance-tracker.local';

function isConfigured() {
  return Boolean(SMTP_CONFIG.auth.user && SMTP_CONFIG.auth.pass && FROM_EMAIL);
}

async function sendBudgetOverrunEmail(toEmail, categoryName, budgetAmount, spent, month, year) {
  if (!isConfigured()) {
    console.warn('SMTP not configured; skipping budget overrun email.');
    return;
  }

  const transporter = nodemailer.createTransport(SMTP_CONFIG);
  const over = (spent - budgetAmount).toFixed(2);
  
  const msg = {
    to: toEmail,
    from: FROM_EMAIL,
    subject: `Budget overrun: ${categoryName}`,
    text: `You have exceeded your budget for "${categoryName}" in ${month}/${year}. Budget: ${budgetAmount}, Spent: ${spent.toFixed(2)}, Over by: ${over}.`,
    html: `<p>You have exceeded your budget for <strong>${categoryName}</strong> in ${month}/${year}.</p><p>Budget: ${budgetAmount} | Spent: ${spent.toFixed(2)} | Over by: ${over}</p>`,
  };

  try {
    await transporter.sendMail(msg);
      console.log(`Budget overrun email sent to ${toEmail} for category "${categoryName}".`);
  } catch (err) {
    console.error('SMTP error:', err.message);
  }
}

async function checkAndNotifyBudgetOverruns(userId, userEmail, month, year) {
  if (!userEmail || !isConfigured()) return;
  const { Budget, ExpenseCategory, Transaction } = require('../models');
  const { Op } = require('sequelize');
  const moment = require('moment');
  const start = moment({ year, month: month - 1 }).startOf('month').format('YYYY-MM-DD');
  const end = moment({ year, month: month - 1 }).endOf('month').format('YYYY-MM-DD');

  const budgets = await Budget.findAll({
    where: { user_id: userId, month, year },
    include: [{ model: ExpenseCategory, attributes: ['id', 'name'] }],
  });
  const expenses = await Transaction.findAll({
    where: {
      user_id: userId,
      type: 'expense',
      transaction_date: { [Op.gte]: start, [Op.lte]: end },
      expense_category_id: { [Op.not]: null },
    },
    attributes: ['expense_category_id', 'amount'],
  });
  const spentByCat = {};
  for (const t of expenses) {
    spentByCat[t.expense_category_id] = (spentByCat[t.expense_category_id] || 0) + Number(t.amount);
  }
  for (const b of budgets) {
    const spent = spentByCat[b.expense_category_id] || 0;
    const limit = Number(b.amount);
    if (spent > limit && b.ExpenseCategory) {
      await sendBudgetOverrunEmail(
        userEmail,
        b.ExpenseCategory.name,
        limit,
        spent,
        month,
        year
      );
    }
  }
}

module.exports = { sendBudgetOverrunEmail, checkAndNotifyBudgetOverruns, isConfigured };