const sequelize = require('../db/connect');
const User = require('./User');
const IncomeSource = require('./IncomeSource');
const ExpenseCategory = require('./ExpenseCategory');
const Transaction = require('./Transaction');
const Budget = require('./Budget');

User.hasMany(IncomeSource, { foreignKey: 'user_id' });
IncomeSource.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(ExpenseCategory, { foreignKey: 'user_id' });
ExpenseCategory.belongsTo(User, { foreignKey: 'user_id' });

User.hasMany(Transaction, { foreignKey: 'user_id' });
Transaction.belongsTo(User, { foreignKey: 'user_id' });
IncomeSource.hasMany(Transaction, { foreignKey: 'income_source_id' });
Transaction.belongsTo(IncomeSource, { foreignKey: 'income_source_id' });
ExpenseCategory.hasMany(Transaction, { foreignKey: 'expense_category_id' });
Transaction.belongsTo(ExpenseCategory, { foreignKey: 'expense_category_id' });

User.hasMany(Budget, { foreignKey: 'user_id' });
Budget.belongsTo(User, { foreignKey: 'user_id' });
ExpenseCategory.hasMany(Budget, { foreignKey: 'expense_category_id' });
Budget.belongsTo(ExpenseCategory, { foreignKey: 'expense_category_id' });

module.exports = {
  sequelize,
  User,
  IncomeSource,
  ExpenseCategory,
  Transaction,
  Budget,
};
