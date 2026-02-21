const { DataTypes } = require('sequelize');
const sequelize = require('../db/connect');

const Transaction = sequelize.define('Transaction', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: 'users', key: 'id' },
    onDelete: 'CASCADE',
  },
  type: {
    type: DataTypes.ENUM('income', 'expense'),
    allowNull: false,
  },
  amount: {
    type: DataTypes.DECIMAL(15, 2),
    allowNull: false,
  },
  transaction_date: {
    type: DataTypes.DATEONLY,
    allowNull: false,
  },
  description: {
    type: DataTypes.STRING(500),
    allowNull: true,
  },
  income_source_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: { model: 'income_sources', key: 'id' },
    onDelete: 'SET NULL',
  },
  expense_category_id: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: { model: 'expense_categories', key: 'id' },
    onDelete: 'SET NULL',
  },
  currency: {
    type: DataTypes.STRING(3),
    allowNull: true,
    defaultValue: 'INR',
  },
  receipt_path: {
    type: DataTypes.STRING(500),
    allowNull: true,
  },
}, {
  tableName: 'transactions',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
});

module.exports = Transaction;
