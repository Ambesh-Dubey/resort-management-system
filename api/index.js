// Express backend (runs as a Vercel serverless function)
const express = require('express');
const bcrypt = require('bcryptjs');
const { ObjectId } = require('mongodb');
const getDb = require('../lib/db');
const { sign, getUser } = require('../lib/auth');

const app = express();
app.use(express.json());

// Catch errors from async routes
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => res.status(500).json({ error: e.message }));

const needLogin = (req, res, next) => {
  const u = getUser(req);
  if (!u) return res.status(401).json({ error: 'Please log in' });
  req.user = u;
  next();
};
const needAdmin = (req, res, next) =>
  needLogin(req, res, () => {
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admins only' });
    next();
  });

/* ---------- AUTH ---------- */
app.post('/api/auth/register', wrap(async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password required' });
  const db = await getDb();
  const mail = email.toLowerCase().trim();
  if (await db.collection('users').findOne({ email: mail })) return res.status(400).json({ error: 'Email already registered' });
  const role = mail === (process.env.ADMIN_EMAIL || '').toLowerCase().trim() ? 'admin' : 'customer';
  const user = { name, email: mail, password: await bcrypt.hash(password, 10), role, createdAt: new Date() };
  user._id = (await db.collection('users').insertOne(user)).insertedId;
  res.json({ token: sign(user), user: { name, email: mail, role } });
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const { email, password } = req.body || {};
  const db = await getDb();
  const user = await db.collection('users').findOne({ email: (email || '').toLowerCase().trim() });
  if (!user || !(await bcrypt.compare(password || '', user.password)))
    return res.status(400).json({ error: 'Wrong email or password' });
  res.json({ token: sign(user), user: { name: user.name, email: user.email, role: user.role } });
}));

app.get('/api/customers', needAdmin, wrap(async (req, res) => {
  const db = await getDb();
  res.json(await db.collection('users').find({}, { projection: { password: 0 } }).toArray());
}));

/* ---------- ROOMS ---------- */
app.get('/api/rooms', wrap(async (req, res) => {
  const db = await getDb();
  const { checkIn, checkOut } = req.query;
  const list = await db.collection('rooms').find().sort({ price: 1 }).toArray();
  if (checkIn && checkOut) {
    const busy = await db.collection('bookings')
      .find({ status: { $ne: 'cancelled' }, checkIn: { $lt: checkOut }, checkOut: { $gt: checkIn } }).toArray();
    const busyIds = new Set(busy.map((b) => b.roomId));
    list.forEach((r) => (r.available = !busyIds.has(r._id.toString())));
  }
  res.json(list);
}));

app.post('/api/rooms', needAdmin, wrap(async (req, res) => {
  const body = Array.isArray(req.body) ? req.body : [req.body];
  const docs = body.map((r) => ({
    name: r.name, type: r.type || 'Room', price: Number(r.price),
    capacity: Number(r.capacity) || 2, description: r.description || '',
  }));
  if (docs.some((d) => !d.name || !d.price)) return res.status(400).json({ error: 'Name and price required' });
  const db = await getDb();
  await db.collection('rooms').insertMany(docs);
  res.status(201).json({ ok: true });
}));

app.delete('/api/rooms/:id', needAdmin, wrap(async (req, res) => {
  const db = await getDb();
  await db.collection('rooms').deleteOne({ _id: new ObjectId(req.params.id) });
  res.json({ ok: true });
}));

/* ---------- BOOKINGS ---------- */
app.get('/api/bookings', needLogin, wrap(async (req, res) => {
  const db = await getDb();
  const filter = req.user.role === 'admin' ? {} : { userId: req.user.id };
  res.json(await db.collection('bookings').find(filter).sort({ createdAt: -1 }).toArray());
}));

app.post('/api/bookings', needLogin, wrap(async (req, res) => {
  const { roomId, checkIn, checkOut, guests, paymentMethod } = req.body || {};
  if (!roomId || !checkIn || !checkOut) return res.status(400).json({ error: 'Missing details' });
  const nights = Math.round((new Date(checkOut) - new Date(checkIn)) / 86400000);
  if (!(nights > 0)) return res.status(400).json({ error: 'Check-out must be after check-in' });

  const db = await getDb();
  const room = await db.collection('rooms').findOne({ _id: new ObjectId(roomId) });
  if (!room) return res.status(404).json({ error: 'Room not found' });
  if (Number(guests) > room.capacity) return res.status(400).json({ error: 'Too many guests for this room' });

  const clash = await db.collection('bookings').findOne({
    roomId, status: { $ne: 'cancelled' }, checkIn: { $lt: checkOut }, checkOut: { $gt: checkIn },
  });
  if (clash) return res.status(400).json({ error: 'Sorry, this room is already booked for those dates' });

  const booking = {
    roomId, roomName: room.name, userId: req.user.id, userName: req.user.name, userEmail: req.user.email,
    checkIn, checkOut, nights, guests: Number(guests) || 1, total: nights * room.price,
    paymentMethod: paymentMethod || 'Pay at resort', paymentStatus: 'unpaid', status: 'pending', createdAt: new Date(),
  };
  await db.collection('bookings').insertOne(booking);
  res.status(201).json(booking);
}));

app.patch('/api/bookings/:id', needLogin, wrap(async (req, res) => {
  const { status, paymentStatus } = req.body || {};
  const db = await getDb();
  const b = await db.collection('bookings').findOne({ _id: new ObjectId(req.params.id) });
  if (!b) return res.status(404).json({ error: 'Booking not found' });
  const admin = req.user.role === 'admin';
  if (!admin && (b.userId !== req.user.id || status !== 'cancelled' || paymentStatus))
    return res.status(403).json({ error: 'Not allowed' });

  const set = {};
  if (['pending', 'confirmed', 'cancelled'].includes(status)) set.status = status;
  if (admin && ['unpaid', 'paid'].includes(paymentStatus)) set.paymentStatus = paymentStatus;
  await db.collection('bookings').updateOne({ _id: b._id }, { $set: set });
  res.json({ ok: true });
}));

module.exports = app;
