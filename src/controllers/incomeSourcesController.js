const { IncomeSource } = require('../models');

async function listIncomeSources(req, res) {
  try {
    const list = await IncomeSource.findAll({
      where: { user_id: req.userId },
      order: [['name', 'ASC']],
    });
    return res.json(list);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to list income sources' });
  }
}

async function createIncomeSource(req, res) {
  try {
    const name = req.body.name && String(req.body.name).trim();
    if (!name) return res.status(400).json({ error: 'Name is required' });
    const source = await IncomeSource.create({ user_id: req.userId, name });
    return res.status(201).json(source);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to create income source' });
  }
}

async function updateIncomeSource(req, res) {
  try {
    const source = await IncomeSource.findOne({
      where: { id: req.params.id, user_id: req.userId },
    });
    if (!source) return res.status(404).json({ error: 'Income source not found' });
    const name = req.body.name && String(req.body.name).trim();
    if (name) source.name = name;
    await source.save();
    return res.json(source);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to update income source' });
  }
}

async function deleteIncomeSource(req, res) {
  try {
    const source = await IncomeSource.findOne({
      where: { id: req.params.id, user_id: req.userId },
    });
    if (!source) return res.status(404).json({ error: 'Income source not found' });
    await source.destroy();
    return res.json({ message: 'Deleted' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Failed to delete income source' });
  }
}

module.exports = {
  listIncomeSources,
  createIncomeSource,
  updateIncomeSource,
  deleteIncomeSource,
};

