const express = require('express');
const { Pool } = require('pg');

const app = express();
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

app.get('/', (req, res) => {
  res.send('<h1>ERP Tambak</h1><p>Server jalan!</p>');
});

app.get('/api/health', async (req, res) => {
  try {
    const r = await pool.query('SELECT NOW() as waktu');
    res.json({ ok: true, waktu: r.rows[0].waktu });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Jalan di port ' + PORT));
module.exports = app;
