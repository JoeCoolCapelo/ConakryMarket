const { Pool } = require('pg');

const pool = new Pool({
  user: process.env.PGUSER || 'postgres',
  host: process.env.PGHOST || 'CM',
  database: process.env.PGDATABASE || 'cm_db',
  password: process.env.PGPASSWORD || '1234',
  port: process.env.PGPORT || 5432,
});

pool.on('error', (err, client) => {
  console.error('Erreur inattendue sur le client PostgreSQL', err);
  process.exit(-1);
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};
