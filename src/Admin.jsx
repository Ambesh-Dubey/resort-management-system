import { useEffect, useState } from 'react';
import { api, Badge } from './shared.jsx';

const empty = { name: '', type: 'Standard Room', price: '', capacity: 2, description: '' };

const SAMPLE_ROOMS = [
  { name: 'Garden Room 101', type: 'Standard Room', price: 2500, capacity: 2, description: 'Garden view, AC, free Wi-Fi' },
  { name: 'Deluxe Room 201', type: 'Deluxe Room', price: 4500, capacity: 3, description: 'Pool view, balcony, breakfast included' },
  { name: 'Royal Villa', type: 'Villa', price: 9000, capacity: 6, description: 'Private pool, 2 bedrooms, butler service' },
  { name: 'Grand Banquet Hall', type: 'Event Hall', price: 25000, capacity: 200, description: 'Weddings, parties and conferences' },
];

export default function Admin() {
  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [form, setForm] = useState(empty);
  const [err, setErr] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const load = async () => {
    const [r, b, c] = await Promise.all([api('/api/rooms'), api('/api/bookings'), api('/api/customers')]);
    setRooms(r); setBookings(b); setCustomers(c);
  };
  useEffect(() => { load(); }, []);

  const addRoom = async () => {
    try { await api('/api/rooms', 'POST', form); setForm(empty); setErr(''); load(); }
    catch (e) { setErr(e.message); }
  };
  const addSamples = async () => { await api('/api/rooms', 'POST', SAMPLE_ROOMS); load(); };
  const delRoom = async (id) => { if (confirm('Delete this room?')) { await api('/api/rooms/' + id, 'DELETE'); load(); } };
  const update = async (id, body) => { await api('/api/bookings/' + id, 'PATCH', body); load(); };

  const revenue = bookings.filter((b) => b.paymentStatus === 'paid').reduce((s, b) => s + b.total, 0);
  const stats = [
    [rooms.length, 'Rooms'],
    [bookings.length, 'Bookings'],
    [bookings.filter((b) => b.status === 'pending').length, 'Pending'],
    [customers.filter((c) => c.role !== 'admin').length, 'Customers'],
    ['₹' + revenue, 'Revenue (paid)'],
  ];

  return (
    <main>
      <section className="card">
        <h2>Dashboard</h2>
        <div className="stats">
          {stats.map(([n, label]) => <div className="stat card" key={label}><b>{n}</b>{label}</div>)}
        </div>
      </section>

      <section className="card">
        <h2>Rooms &amp; halls</h2>
        <div className="row">
          <label>Name <input value={form.name} onChange={set('name')} placeholder="Deluxe Room 101" /></label>
          <label>Type
            <select value={form.type} onChange={set('type')}>
              <option>Standard Room</option><option>Deluxe Room</option><option>Suite</option><option>Villa</option><option>Event Hall</option>
            </select>
          </label>
          <label>Price / night (₹) <input type="number" min="1" style={{ width: 130 }} value={form.price} onChange={set('price')} /></label>
          <label>Capacity <input type="number" min="1" style={{ width: 90 }} value={form.capacity} onChange={set('capacity')} /></label>
        </div>
        <label>Description <input value={form.description} onChange={set('description')} placeholder="Sea view, AC, breakfast included" /></label>
        <div className="row">
          <button onClick={addRoom}>Add room</button>
          <button className="light" onClick={addSamples}>Add 4 sample rooms</button>
        </div>
        <div className="error">{err}</div>
        <div className="scroll">
          <table>
            <thead><tr><th>Name</th><th>Type</th><th>Price</th><th>Capacity</th><th></th></tr></thead>
            <tbody>
              {rooms.map((r) => (
                <tr key={r._id}>
                  <td>{r.name}</td><td>{r.type}</td><td>₹{r.price}</td><td>{r.capacity}</td>
                  <td><button className="red" onClick={() => delRoom(r._id)}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>Bookings</h2>
        <div className="scroll">
          {bookings.length === 0 ? <p>No bookings yet.</p> : (
            <table>
              <thead><tr><th>Customer</th><th>Room</th><th>Dates</th><th>Total</th><th>Status</th><th>Payment</th><th>Actions</th></tr></thead>
              <tbody>
                {bookings.map((b) => (
                  <tr key={b._id}>
                    <td>{b.userName}<br /><small>{b.userEmail}</small></td>
                    <td>{b.roomName}</td>
                    <td>{b.checkIn} → {b.checkOut}</td>
                    <td>₹{b.total}<br /><small>{b.paymentMethod}</small></td>
                    <td><Badge text={b.status} /></td>
                    <td><Badge text={b.paymentStatus} /></td>
                    <td>
                      <button onClick={() => update(b._id, { status: 'confirmed' })}>Confirm</button>{' '}
                      <button className="red" onClick={() => update(b._id, { status: 'cancelled' })}>Cancel</button>{' '}
                      <button className="light" onClick={() => update(b._id, { paymentStatus: b.paymentStatus === 'paid' ? 'unpaid' : 'paid' })}>
                        Mark {b.paymentStatus === 'paid' ? 'unpaid' : 'paid'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      <section className="card">
        <h2>Customers</h2>
        <div className="scroll">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th></tr></thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c._id}><td>{c.name}</td><td>{c.email}</td><td>{c.role}</td><td>{new Date(c.createdAt).toLocaleDateString()}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
