require('dotenv').config();
const { Sequelize } = require('sequelize');

const sequelize = new Sequelize(
  // process.env.DB_NAME || 'finance_tracker',
  // process.env.DB_USER || 'postgres',
  // process.env.DB_PASSWORD || 'postgres',
  process.env.DATABASE_URL,
  {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    dialect: 'postgres',
    logging: process.env.NODE_ENV === 'development' ? console.log : false,
    dialectOptions: {
      ssl: {
        require: true,
        rejectUnauthorized: false,
    }
  },
    define: {
      underscored: true,
      timestamps: true,
    },
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
  }
);

module.exports = sequelize;
