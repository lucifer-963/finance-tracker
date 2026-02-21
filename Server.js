require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const passport = require('passport');
const { sequelize } = require('./src/models');

require('./src/config/passport');

const authRoutes = require('./src/routes/auth');
const incomeSourcesRoutes = require('./src/routes/incomeSources');
const expenseCategoriesRoutes = require('./src/routes/expenseCategories');
const transactionsRoutes = require('./src/routes/transactions');
const dashboardRoutes = require('./src/routes/dashboard');
const reportsRoutes = require('./src/routes/reports');
const budgetsRoutes = require('./src/routes/budgets');
const openaiRoutes = require('./src/routes/openai');
const importRoutes = require('./src/routes/import');
const anomaliesRoutes = require('./src/routes/anomalies');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(passport.initialize());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.use('/api/auth', authRoutes);
app.use('/api/income-sources', incomeSourcesRoutes);
app.use('/api/expense-categories', expenseCategoriesRoutes);
app.use('/api/transactions', transactionsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/budgets', budgetsRoutes);
app.use('/api/openai', openaiRoutes);
app.use('/api/import', importRoutes);
app.use('/api/anomalies', anomaliesRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

function start() {
  return sequelize.authenticate().then(() => sequelize.sync({ alter: true })).then(() => {
    console.log('Database connected and synced.');
    app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
    });
  }).catch((err) => {
    console.error('Unable to start server:', err.message);
    process.exit(1);
  });
}

start();
