const path = require('path');
const fs = require('fs');
const { parse } = require('csv-parse/sync');
const pdfParse = require('pdf-parse');
const { Op } = require('sequelize');
const { Transaction, ExpenseCategory } = require('../models');

function normalizeDate(input) {
  if (!input) return null;

  const raw = String(input).trim();

  // Already valid YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw;
  }

  // Match DD/MM/YY or DD/MM/YYYY or with -
  const match = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (match) {
    let [, day, month, year] = match;

    if (year.length === 2) {
      year = '20' + year; // assumes 20xx
    }

    day = day.padStart(2, '0');
    month = month.padStart(2, '0');

    const formatted = `${year}-${month}-${day}`;

    // Final validation check
    const dateObj = new Date(formatted);
    if (!isNaN(dateObj.getTime())) {
      return formatted;
    }
  }

  return null; // invalid date
}

function hashRow(date, amount, description) {
  return `${String(date).trim()}|${Number(amount)}|${String(description || '')
    .trim()
    .slice(0, 200)}`;
}

async function findDuplicates(userId, rows) {
  const hashes = rows.map((r) => hashRow(r.date, r.amount, r.description));

  const existing = await Transaction.findAll({
    where: { user_id: userId },
    attributes: ['transaction_date', 'amount', 'description'],
  });

  const existingHashes = new Set(
    existing.map((t) =>
      hashRow(t.transaction_date, t.amount, t.description)
    )
  );

  return rows.map((r, i) => ({
    ...r,
    duplicate: existingHashes.has(hashes[i]),
  }));
}

async function parseCSV(buffer) {
  const text = buffer.toString('utf8');

  const records = parse(text, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });

  const rows = [];

  for (const row of records) {
    const dateRaw =
      row.date || row.Date || row.DATE || row.transaction_date;

    const amountRaw =
      row.amount || row.Amount || row.AMOUNT;

    const description =
      row.description ||
      row.Description ||
      row.DESCRIPTION ||
      row.memo ||
      row.Memo ||
      row.narrative ||
      '';

    const type = (row.type || row.Type || '').toLowerCase();

    if (!dateRaw || amountRaw == null) continue;

    const formattedDate = normalizeDate(dateRaw);
    if (!formattedDate) continue; // skip invalid dates

    const num = parseFloat(
      String(amountRaw).replace(/[^\d.-]/g, '')
    );

    rows.push({
      date: formattedDate,
      amount: Number.isNaN(num) ? 0 : num,
      description: String(description).trim().slice(0, 500),
      type:
        type === 'income' || type === 'credit'
          ? 'income'
          : 'expense',
    });
  }

  return rows;
}

async function parsePDF(buffer) {
  const data = await pdfParse(buffer);
  const text = data.text || '';
  const lines = text.split(/\n/).filter((l) => l.trim());

  const rows = [];

  const dateRe =
    /(\d{4}-\d{2}-\d{2})|(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4})/;

  const amountRe = /[-+]?\d+[,.]?\d*/;

  for (const line of lines) {
    const dateMatch = line.match(dateRe);
    const numMatch = line.match(amountRe);

    if (!dateMatch || !numMatch) continue;

    const formattedDate = normalizeDate(dateMatch[0]);
    if (!formattedDate) continue;

    const amount = parseFloat(
      numMatch[0].replace(',', '.')
    );

    rows.push({
      date: formattedDate,
      amount: Number.isNaN(amount) ? 0 : amount,
      description: line.trim().slice(0, 500),
      type: amount >= 0 ? 'income' : 'expense',
    });
  }

  return rows;
}

async function importStatement(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const buffer = fs.readFileSync(req.file.path);
    const ext = path
      .extname(req.file.originalname || '')
      .toLowerCase();

    let rows = [];

    if (ext === '.csv') {
      rows = await parseCSV(buffer);
    } else if (ext === '.pdf') {
      rows = await parsePDF(buffer);
    } else {
      fs.unlinkSync(req.file.path);
      return res
        .status(400)
        .json({ error: 'Only CSV and PDF supported' });
    }

    fs.unlinkSync(req.file.path);

    const withDup = await findDuplicates(req.userId, rows);

    const categories = await ExpenseCategory.findAll({
      where: { user_id: req.userId },
      attributes: ['id', 'name'],
    });

    const toCreate = [];

    for (const row of withDup) {
      if (row.duplicate) continue;

      toCreate.push({
        user_id: req.userId,
        type: row.type,
        amount: Math.round(row.amount * 100) / 100,
        transaction_date: row.date, // already normalized
        description: row.description || null,
        expense_category_id: null, // Category to be set manually by user
        income_source_id: null,
        currency: 'INR',
      });
    }

    if (toCreate.length > 0) {
      await Transaction.bulkCreate(toCreate);
    }

    return res.json({
      totalRows: rows.length,
      duplicates: withDup.filter((r) => r.duplicate).length,
      imported: toCreate.length,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      error:
        'Import failed: ' +
        (err.message || 'Unknown error'),
    });
  }
}

module.exports = {
  importStatement,
};