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

app.use(express.urlencoded({ extended: true }));

app.get('/login', (req, res) => {
  res.send(`<meta name="viewport" content="width=device-width,initial-scale=1">
  <div style="font-family:sans-serif;max-width:340px;margin:60px auto;padding:24px;border:1px solid #ddd;border-radius:16px">
  <h2>ERP Tambak</h2><p>Silakan login</p>
  <form method="POST" action="/login">
  <input name="username" placeholder="Username" required style="width:100%;padding:12px;margin:6px 0;box-sizing:border-box">
  <input name="password" type="password" placeholder="Password" required style="width:100%;padding:12px;margin:6px 0;box-sizing:border-box">
  <button style="width:100%;padding:12px;background:#0a7d4f;color:#fff;border:0;border-radius:8px">Login</button>
  </form></div>`);
});

app.post('/login', (req, res) => {
  const pass = process.env.ADMIN_PASSWORD || 'tambak123';
  if (req.body.username === 'admin' && req.body.password === pass) {
    res.setHeader('Set-Cookie', 'login=1; Path=/; HttpOnly');
    return res.redirect('/dashboard');
  }
  res.send('Username atau password salah. <a href="/login">Coba lagi</a>');
});

app.get('/dashboard', (req, res) => {
  if (!(req.headers.cookie || '').includes('login=1')) return res.redirect('/login');
  res.send('<h1>Dashboard ERP Tambak</h1><p>Selamat datang, admin!</p>');
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Jalan di port ' + PORT));
module.exports = app;
