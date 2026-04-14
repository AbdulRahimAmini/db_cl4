require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'orphan_welfare_secret_2024';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/orphan_mgmt';

// ── Middleware ─────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// ── MongoDB Connection ────────────────────────────────────────────────────
mongoose.connect(MONGODB_URI, {
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 45000,
})
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.error('MongoDB error:', err));

// ── Schemas با ایندکس‌های بهینه ──────────────────────────────────────────
const UserSchema = new mongoose.Schema({
  uid:      { type: String, index: true },
  username: { type: String, unique: true, index: true },
  password: String,
  fullName: String,
  role: { type: String, enum: ['admin', 'editor', 'viewer'], default: 'viewer' }
}, { timestamps: true });

const OrphanSchema = new mongoose.Schema({
  id:           { type: String, unique: true, index: true },
  name:         { type: String, index: true },
  age:          Number,
  father: String, grandfather: String,
  mother: String, guardian: String, guardianFather: String,
  mobile: String, address: String, notes: String,
  status:       { type: String, default: 'Healthy', index: true },
  school:       { type: String, index: true },
  edutype: String, grade: String,
  photo:        String,   // base64 — فقط در GET /:id برگشت داده می‌شود
  attachments:  Array,
  studentType:  { type: String, default: 'orphan', index: true },
  createdAt: String, updatedAt: String
}, { strict: false });

const SchoolSchema = new mongoose.Schema({
  id:   { type: String, unique: true, index: true },
  name: String, address: String, phone: String, notes: String,
  createdAt: String
}, { strict: false });

const ScoreSchema = new mongoose.Schema({
  id:       { type: String, index: true },
  orphanId: { type: String, index: true },
  month: String, season: String,
  subject: String, score: Number
}, { strict: false });

const GraduateSchema = new mongoose.Schema({
  id: { type: String, unique: true, index: true }
}, { strict: false });

const BookSchema = new mongoose.Schema({
  id: { type: String, unique: true, index: true }
}, { strict: false });

const BookTxSchema = new mongoose.Schema({
  id: { type: String, unique: true, index: true }
}, { strict: false });

const ConfigSchema = new mongoose.Schema({
  key:   { type: String, unique: true, index: true },
  value: mongoose.Schema.Types.Mixed
});

// ── Models ────────────────────────────────────────────────────────────────
const User     = mongoose.model('User',     UserSchema);
const Orphan   = mongoose.model('Orphan',   OrphanSchema);
const School   = mongoose.model('School',   SchoolSchema);
const Score    = mongoose.model('Score',    ScoreSchema);
const Graduate = mongoose.model('Graduate', GraduateSchema);
const Book     = mongoose.model('Book',     BookSchema);
const BookTx   = mongoose.model('BookTx',   BookTxSchema);
const Config   = mongoose.model('Config',   ConfigSchema);

// ── Auth Middleware ───────────────────────────────────────────────────────
function auth(req, res, next) {
  const token = req.headers['authorization']?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'No token' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch { res.status(401).json({ error: 'Invalid token' }); }
}

function adminOnly(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  next();
}

// ── Seed default users ──────────────────────────────────────────────────
async function seedUsers() {
  const count = await User.countDocuments();
  if (count === 0) {
    const defaults = [
      { uid: 'u1', username: 'admin',  password: await bcrypt.hash('admin123', 10), fullName: 'System Administrator', role: 'admin' },
      { uid: 'u2', username: 'editor', password: await bcrypt.hash('edit123',  10), fullName: 'Data Editor',          role: 'editor' },
      { uid: 'u3', username: 'viewer', password: await bcrypt.hash('view123',  10), fullName: 'Read-Only Viewer',      role: 'viewer' },
    ];
    await User.insertMany(defaults);
    console.log('Default users seeded');
  }
}
mongoose.connection.once('open', seedUsers);

// ── Helper: ذخیره سریع با bulkWrite ──────────────────────────────────────
// به‌جای deleteMany+insertMany، هر سند را upsert می‌کند
// → امن‌تر، سریع‌تر، بدون از دست دادن داده در صورت خطا
async function syncCollection(Model, list, keyField = 'id') {
  if (!list || !list.length) {
    await Model.deleteMany({});
    return;
  }
  const ops = list.map(doc => ({
    updateOne: {
      filter: { [keyField]: doc[keyField] },
      update:  { $set: doc },
      upsert:  true
    }
  }));
  await Model.bulkWrite(ops, { ordered: false });
  // حذف مواردی که دیگر در لیست نیستند
  const currentIds = list.map(d => d[keyField]).filter(Boolean);
  await Model.deleteMany({ [keyField]: { $nin: currentIds } });
}

// ══════════════════════════════════════════════════════════════════════════
// AUTH ROUTES
// ══════════════════════════════════════════════════════════════════════════
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'نام کاربری و رمز عبور الزامی است' });
    const user = await User.findOne({ username });
    if (!user) return res.status(401).json({ error: 'نام کاربری یا رمز عبور اشتباه است' });
    const valid = await bcrypt.compare(password, user.password);
    if (!valid)  return res.status(401).json({ error: 'نام کاربری یا رمز عبور اشتباه است' });
    const token = jwt.sign(
      { id: user._id, uid: user.uid, username: user.username, fullName: user.fullName, role: user.role },
      JWT_SECRET, { expiresIn: '24h' }
    );
    res.json({ token, user: { id: user.uid || user._id.toString(), username: user.username, fullName: user.fullName, role: user.role } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ══════════════════════════════════════════════════════════════════════════
// USERS ROUTES (admin only)
// ══════════════════════════════════════════════════════════════════════════
app.get('/api/users', auth, adminOnly, async (req, res) => {
  const users = await User.find({}, '-password');
  res.json(users.map(u => ({ id: u.uid || u._id.toString(), username: u.username, fullName: u.fullName, role: u.role })));
});

app.post('/api/users', auth, adminOnly, async (req, res) => {
  try {
    const { id, username, password, fullName, role } = req.body;
    const hashed = await bcrypt.hash(password, 10);
    const u = new User({ uid: id || 'u'+Date.now(), username, password: hashed, fullName, role });
    await u.save();
    res.json({ id: u.uid, username: u.username, fullName: u.fullName, role: u.role });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

app.put('/api/users/:uid', auth, adminOnly, async (req, res) => {
  try {
    const { username, password, fullName, role } = req.body;
    const update = { username, fullName, role };
    if (password) update.password = await bcrypt.hash(password, 10);
    await User.findOneAndUpdate({ uid: req.params.uid }, update);
    res.json({ ok: true });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

app.delete('/api/users/:uid', auth, adminOnly, async (req, res) => {
  await User.findOneAndDelete({ uid: req.params.uid });
  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════════════════
// ORPHANS ROUTES
// ══════════════════════════════════════════════════════════════════════════

// لیست سبک: بدون photo و attachments — حجم ارسالی ۹۰٪ کاهش می‌یابد
app.get('/api/orphans', auth, async (req, res) => {
  const list = await Orphan.find({}, '-__v -_id -photo -attachments').lean();
  res.json(list);
});

// دریافت یک یتیم با عکس و ضمائم کامل
app.get('/api/orphans/:id', auth, async (req, res) => {
  const doc = await Orphan.findOne({ id: req.params.id }, '-__v -_id').lean();
  if (!doc) return res.status(404).json({ error: 'Not found' });
  res.json(doc);
});

app.post('/api/orphans', auth, async (req, res) => {
  try {
    await Orphan.findOneAndUpdate({ id: req.body.id }, req.body, { upsert: true, new: true });
    res.json({ ok: true });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

// ذخیره انبوه بهینه با bulkWrite
app.put('/api/orphans', auth, async (req, res) => {
  try {
    await syncCollection(Orphan, req.body, 'id');
    res.json({ ok: true, count: req.body.length });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

// ذخیره یک یتیم — از این endpoint در frontend استفاده کنید
app.put('/api/orphans/:id', auth, async (req, res) => {
  try {
    await Orphan.findOneAndUpdate({ id: req.params.id }, req.body, { upsert: true });
    res.json({ ok: true });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

app.delete('/api/orphans/:id', auth, async (req, res) => {
  await Orphan.findOneAndDelete({ id: req.params.id });
  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════════════════
// SCHOOLS ROUTES
// ══════════════════════════════════════════════════════════════════════════
app.get('/api/schools', auth, async (req, res) => {
  const list = await School.find({}, '-__v -_id').lean();
  res.json(list);
});

app.put('/api/schools', auth, async (req, res) => {
  try {
    await syncCollection(School, req.body, 'id');
    res.json({ ok: true });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

app.put('/api/schools/:id', auth, async (req, res) => {
  await School.findOneAndUpdate({ id: req.params.id }, req.body, { upsert: true });
  res.json({ ok: true });
});

app.delete('/api/schools/:id', auth, async (req, res) => {
  await School.findOneAndDelete({ id: req.params.id });
  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════════════════
// SCORES ROUTES
// ══════════════════════════════════════════════════════════════════════════
app.get('/api/scores', auth, async (req, res) => {
  const list = await Score.find({}, '-__v -_id').lean();
  res.json(list);
});

// نمرات یک یتیم خاص — کارآمدتر از دریافت همه نمرات
app.get('/api/scores/orphan/:orphanId', auth, async (req, res) => {
  const list = await Score.find({ orphanId: req.params.orphanId }, '-__v -_id').lean();
  res.json(list);
});

app.put('/api/scores', auth, async (req, res) => {
  try {
    const list = req.body;
    await Score.deleteMany({});
    if (list.length) await Score.insertMany(list, { ordered: false }).catch(() => {});
    res.json({ ok: true });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

// ══════════════════════════════════════════════════════════════════════════
// CONFIG
// ══════════════════════════════════════════════════════════════════════════
app.get('/api/config/:key', auth, async (req, res) => {
  const doc = await Config.findOne({ key: req.params.key }).lean();
  res.json(doc ? doc.value : null);
});

app.put('/api/config/:key', auth, async (req, res) => {
  await Config.findOneAndUpdate({ key: req.params.key }, { value: req.body }, { upsert: true });
  res.json({ ok: true });
});

// ══════════════════════════════════════════════════════════════════════════
// GRADUATES
// ══════════════════════════════════════════════════════════════════════════
app.get('/api/graduates', auth, async (req, res) => {
  const list = await Graduate.find({}, '-__v -_id').lean();
  res.json(list);
});

app.put('/api/graduates', auth, async (req, res) => {
  try {
    await syncCollection(Graduate, req.body, 'id');
    res.json({ ok: true });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

// ══════════════════════════════════════════════════════════════════════════
// BOOKS
// ══════════════════════════════════════════════════════════════════════════
app.get('/api/books', auth, async (req, res) => {
  const list = await Book.find({}, '-__v -_id').lean();
  res.json(list);
});

app.put('/api/books', auth, async (req, res) => {
  try {
    await syncCollection(Book, req.body, 'id');
    res.json({ ok: true });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

// ══════════════════════════════════════════════════════════════════════════
// BOOK TRANSACTIONS
// ══════════════════════════════════════════════════════════════════════════
app.get('/api/book-tx', auth, async (req, res) => {
  const list = await BookTx.find({}, '-__v -_id').lean();
  res.json(list);
});

app.put('/api/book-tx', auth, async (req, res) => {
  try {
    await syncCollection(BookTx, req.body, 'id');
    res.json({ ok: true });
  } catch(e) { res.status(400).json({ error: e.message }); }
});

// ── Catch-all → serve frontend ─────────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Start ─────────────────────────────────────────────────────────────────
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
