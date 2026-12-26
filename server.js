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

app.get('/kolam', async (req, res) => {
  if (!(req.headers.cookie || '').includes('login=1')) return res.redirect('/login');
  await pool.query(`CREATE TABLE IF NOT EXISTS kolam (
    id SERIAL PRIMARY KEY, nama TEXT, luas TEXT, tanggal_tebar DATE, jumlah_benur INT)`);
  const { rows } = await pool.query('SELECT * FROM kolam ORDER BY id DESC');
  const daftar = rows.map(k =>
    `<li><b>${k.nama}</b> - ${k.luas} m2, tebar ${k.tanggal_tebar ? new Date(k.tanggal_tebar).toLocaleDateString('id-ID') : '-'}, ${k.jumlah_benur} benur</li>`
  ).join('') || '<li>Belum ada kolam</li>';
  res.send(`<meta name="viewport" content="width=device-width,initial-scale=1">
  <div style="font-family:sans-serif;max-width:420px;margin:30px auto;padding:20px">
  <h2>Data Kolam</h2><ul>${daftar}</ul><h3>Tambah Kolam</h3>
  <form method="POST" action="/kolam">
  <input name="nama" placeholder="Nama kolam, contoh Kolam A1" required style="width:100%;padding:12px;margin:5px 0;box-sizing:border-box">
  <input name="luas" placeholder="Luas (m2)" required style="width:100%;padding:12px;margin:5px 0;box-sizing:border-box">
  <label>Tanggal tebar</label>
  <input name="tanggal_tebar" type="date" required style="width:100%;padding:12px;margin:5px 0;box-sizing:border-box">
  <input name="jumlah_benur" type="number" placeholder="Jumlah benur" required style="width:100%;padding:12px;margin:5px 0;box-sizing:border-box">
  <button style="width:100%;padding:12px;background:#0a7d4f;color:#fff;border:0;border-radius:8px">Simpan Kolam</button>
  </form></div>`);
});

app.post('/kolam', async (req, res) => {
  if (!(req.headers.cookie || '').includes('login=1')) return res.redirect('/login');
  const { nama, luas, tanggal_tebar, jumlah_benur } = req.body;
  await pool.query(
    'INSERT INTO kolam (nama, luas, tanggal_tebar, jumlah_benur) VALUES ($1,$2,$3,$4)',
    [nama, luas, tanggal_tebar, jumlah_benur]);
  res.redirect('/kolam');
});

app.get('/perbaiki', async (req, res) => {
  await pool.query('ALTER TABLE kolam ADD COLUMN IF NOT EXISTS luas TEXT');
  await pool.query('ALTER TABLE kolam ADD COLUMN IF NOT EXISTS tanggal_tebar DATE');
  await pool.query('ALTER TABLE kolam ADD COLUMN IF NOT EXISTS jumlah_benur INT');
  res.send('Berhasil diperbaiki. <a href="/kolam">Balik ke Data Kolam</a>');
});

app.get('/kolam-hapus', async (req, res) => {
  if (!(req.headers.cookie || '').includes('login=1')) return res.redirect('/login');
  const { rows } = await pool.query('SELECT * FROM kolam ORDER BY id DESC');
  const daftar = rows.map(k =>
    `<div style="display:flex;justify-content:space-between;margin:10px 0">
     <span><b>${k.nama}</b></span>
     <form method="POST" action="/kolam-hapus/${k.id}" onsubmit="return confirm('Hapus ${k.nama}?')">
     <button style="background:#c0392b;color:#fff;border:0;padding:8px 14px;border-radius:8px">Hapus</button>
     </form></div>`).join('');
  res.send(`<meta name="viewport" content="width=device-width,initial-scale=1">
  <div style="font-family:sans-serif;max-width:420px;margin:30px auto;padding:20px">
  <h2>Hapus Kolam</h2>${daftar}
  <p><a href="/kolam">Balik ke Data Kolam</a></p></div>`);
});

app.post('/kolam-hapus/:id', async (req, res) => {
  if (!(req.headers.cookie || '').includes('login=1')) return res.redirect('/login');
  await pool.query('DELETE FROM kolam WHERE id=$1', [req.params.id]);
  res.redirect('/kolam-hapus');
});

app.get('/pakan', async (req, res) => {
  if (!(req.headers.cookie || '').includes('login=1')) return res.redirect('/login');
  await pool.query(`CREATE TABLE IF NOT EXISTS pakan (
    id SERIAL PRIMARY KEY, kolam_id INT, tanggal DATE, jumlah_kg NUMERIC, jenis TEXT)`);
  const kolam = (await pool.query('SELECT * FROM kolam ORDER BY nama')).rows;
  const pilihan = kolam.map(k => `<option value="${k.id}">${k.nama}</option>`).join('');
  const { rows } = await pool.query(
    `SELECT p.*, k.nama FROM pakan p LEFT JOIN kolam k ON k.id=p.kolam_id ORDER BY p.tanggal DESC, p.id DESC`);
  const daftar = rows.map(p =>
    `<li>${new Date(p.tanggal).toLocaleDateString('id-ID')} - <b>${p.nama}</b>: ${p.jumlah_kg} kg ${p.jenis || ''}</li>`
  ).join('') || '<li>Belum ada catatan pakan</li>';
  res.send(`<meta name="viewport" content="width=device-width,initial-scale=1">
  <div style="font-family:sans-serif;max-width:420px;margin:30px auto;padding:20px">
  <h2>Catatan Pakan</h2><ul>${daftar}</ul><h3>Tambah Pakan</h3>
  <form method="POST" action="/pakan">
  <select name="kolam_id" required style="width:100%;padding:12px;margin:5px 0;box-sizing:border-box">${pilihan}</select>
  <label>Tanggal</label>
  <input name="tanggal" type="date" required style="width:100%;padding:12px;margin:5px 0;box-sizing:border-box">
  <input name="jumlah_kg" type="number" step="0.1" placeholder="Jumlah pakan (kg)" required style="width:100%;padding:12px;margin:5px 0;box-sizing:border-box">
  <input name="jenis" placeholder="Jenis pakan, contoh 781" style="width:100%;padding:12px;margin:5px 0;box-sizing:border-box">
  <button style="width:100%;padding:12px;background:#0a7d4f;color:#fff;border:0;border-radius:8px">Simpan Pakan</button>
  </form><p><a href="/kolam">Data Kolam</a></p></div>`);
});

app.post('/pakan', async (req, res) => {
  if (!(req.headers.cookie || '').includes('login=1')) return res.redirect('/login');
  const { kolam_id, tanggal, jumlah_kg, jenis } = req.body;
  await pool.query(
    'INSERT INTO pakan (kolam_id, tanggal, jumlah_kg, jenis) VALUES ($1,$2,$3,$4)',
    [kolam_id, tanggal, jumlah_kg, jenis]);
  res.redirect('/pakan');
});

app.get('/pakan2', async (req, res) => {
  try {
    if (!(req.headers.cookie || '').includes('login=1')) return res.redirect('/login');
    await pool.query(`CREATE TABLE IF NOT EXISTS pakan (
      id SERIAL PRIMARY KEY, kolam_id INT, tanggal DATE, jumlah_kg NUMERIC, jenis TEXT)`);
    const kolam = (await pool.query('SELECT * FROM kolam ORDER BY nama')).rows;
    const pilihan = kolam.map(k => `<option value="${k.id}">${k.nama}</option>`).join('');
    const { rows } = await pool.query(
      `SELECT p.*, k.nama FROM pakan p LEFT JOIN kolam k ON k.id=p.kolam_id ORDER BY p.tanggal DESC, p.id DESC`);
    const daftar = rows.map(p =>
      `<li>${p.tanggal} - <b>${p.nama}</b>: ${p.jumlah_kg} kg ${p.jenis || ''}</li>`
    ).join('') || '<li>Belum ada catatan pakan</li>';
    res.send(`<meta name="viewport" content="width=device-width,initial-scale=1">
    <div style="font-family:sans-serif;max-width:420px;margin:30px auto;padding:20px">
    <h2>Catatan Pakan</h2><ul>${daftar}</ul><h3>Tambah Pakan</h3>
    <form method="POST" action="/pakan">
    <select name="kolam_id" required style="width:100%;padding:12px;margin:5px 0;box-sizing:border-box">${pilihan}</select>
    <input name="tanggal" type="date" required style="width:100%;padding:12px;margin:5px 0;box-sizing:border-box">
    <input name="jumlah_kg" type="number" step="0.1" placeholder="Jumlah pakan (kg)" required style="width:100%;padding:12px;margin:5px 0;box-sizing:border-box">
    <input name="jenis" placeholder="Jenis pakan, contoh 781" style="width:100%;padding:12px;margin:5px 0;box-sizing:border-box">
    <button style="width:100%;padding:12px;background:#0a7d4f;color:#fff;border:0;border-radius:8px">Simpan Pakan</button>
    </form></div>`);
  } catch (e) { res.send('Error: ' + e.message); }
});

app.get('/perbaiki-pakan', async (req, res) => {
  try {
    await pool.query('DROP TABLE IF EXISTS pakan');
    await pool.query(`CREATE TABLE pakan (
      id SERIAL PRIMARY KEY, kolam_id INT, tanggal DATE, jumlah_kg NUMERIC, jenis TEXT)`);
    res.redirect('/pakan2');
  } catch (e) { res.send('Error: ' + e.message); }
});

app.get('/menu', (req, res) => {
  if (!(req.headers.cookie || '').includes('login=1')) return res.redirect('/login');
  res.send(`<meta name="viewport" content="width=device-width,initial-scale=1">
  <div style="font-family:sans-serif;max-width:420px;margin:30px auto;padding:20px">
  <h2>ERP Tambak</h2>
  <a href="/kolam" style="display:block;padding:16px;margin:10px 0;background:#0a7d4f;color:#fff;text-align:center;border-radius:10px;text-decoration:none">Data Kolam</a>
  <a href="/pakan2" style="display:block;padding:16px;margin:10px 0;background:#0a7d4f;color:#fff;text-align:center;border-radius:10px;text-decoration:none">Catatan Pakan</a>
  <a href="/kolam-hapus" style="display:block;padding:16px;margin:10px 0;background:#555;color:#fff;text-align:center;border-radius:10px;text-decoration:none">Hapus Kolam</a>
  </div>`);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Jalan di port ' + PORT));
module.exports = app;
