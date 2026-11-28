import { useEffect, useState } from 'react';
import { api, Badge, addDays } from './shared.jsx';

export default function Home({ user, askLogin }) {
  const [ci, setCi] = useState(addDays(0));
  const [co, setCo] = useState(addDays(1));
  const [guests, setGuests] = useState(1);
  const [rooms, setRooms] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [pick, setPick] = useState(null);
  const [pay, setPay] = useState('Pay at resort');
  const [err, setErr] = useState('');

  const nights = Math.round((new Date(co) - new Date(ci)) / 86400000);

  const loadRooms = () =>
    api(`/api/rooms?checkIn=${ci}&checkOut=${co}`).then(setRooms).catch((e) => setErr(e.message));
  const loadBookings = () => (user ? api('/api/bookings').then(setBookings) : setBookings([]));

  useEffect(() => { loadRooms(); }, []);
  useEffect(() => { loadBookings(); }, [user]);

  const startBooking = (room) => {
    if (!user) return askLogin();
    if (!(nights > 0)) return alert('Check-out must be after check-in');
    setErr('');
    setPick(room);
  };

  const confirmBooking = async () => {
    try {
      await api('/api/bookings', 'POST', { roomId: pick._id, checkIn: ci, checkOut: co, guests, paymentMethod: pay });
      setPick(null);
      loadRooms();
      loadBookings();
      alert('Booking placed! The resort will confirm it shortly.');
    } catch (e) { setErr(e.message); }
  };

  const cancel = async (id) => {
    if (!confirm('Cancel this booking?')) return;
    await api('/api/bookings/' + id, 'PATCH', { status: 'cancelled' });
    loadRooms();
    loadBookings();
  };

  return (
    <main>
      <section className="card">
        <h2>Find a room</h2>
        <div className="row">
          <label>Check-in <input type="date" value={ci} min={addDays(0)} onChange={(e) => setCi(e.target.value)} /></label>
          <label>Check-out <input type="date" value={co} onChange={(e) => setCo(e.target.value)} /></label>
          <label>Guests <input type="number" min="1" value={guests} style={{ width: 80 }} onChange={(e) => setGuests(e.target.value)} /></label>
          <label><button onClick={loadRooms}>Check availability</button></label>
        </div>
      </section>

      {err && !pick && <p className="error">{err}</p>}
      <section className="grid">
        {rooms.length === 0 && <p>No rooms added yet. Log in as admin and add some.</p>}
        {rooms.map((r) => {
          const tooMany = Number(guests) > r.capacity;
          const can = r.available !== false && !tooMany;
          return (
            <div className="card" key={r._id}>
              <h3>{r.name} <span className="badge">{r.type}</span></h3>
              <p>{r.description}</p>
              <p>Sleeps up to {r.capacity}</p>
              <p className="price">₹{r.price} <small>/ night</small></p>
              <p>
                {r.available === false ? <span className="badge bad">Booked for these dates</span> : <span className="badge ok">Available</span>}{' '}
                {tooMany && <span className="badge bad">Too many guests</span>}
              </p>
              <button disabled={!can} onClick={() => startBooking(r)}>Book</button>
            </div>
          );
        })}
      </section>

      {user && (
        <section className="card">
          <h2>My bookings</h2>
          <div className="scroll">
            {bookings.length === 0 ? <p>No bookings yet.</p> : (
              <table>
                <thead><tr><th>Room</th><th>Dates</th><th>Total</th><th>Status</th><th>Payment</th><th></th></tr></thead>
                <tbody>
                  {bookings.map((b) => (
                    <tr key={b._id}>
                      <td>{b.roomName}</td>
                      <td>{b.checkIn} → {b.checkOut}</td>
                      <td>₹{b.total}<br /><small>{b.paymentMethod}</small></td>
                      <td><Badge text={b.status} /></td>
                      <td><Badge text={b.paymentStatus} /></td>
                      <td>{b.status !== 'cancelled' && <button className="red" onClick={() => cancel(b._id)}>Cancel</button>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {pick && (
        <div className="overlay">
          <div className="modal">
            <h3>Confirm booking</h3>
            <p>
              <b>{pick.name}</b><br />
              {ci} → {co} ({nights} night{nights > 1 ? 's' : ''})<br />
              Total: <b>₹{nights * pick.price}</b>
            </p>
            <label>Payment method
              <select value={pay} onChange={(e) => setPay(e.target.value)}>
                <option>Pay at resort</option>
                <option>UPI</option>
                <option>Credit / Debit card</option>
                <option>Bank transfer</option>
              </select>
            </label>
            <div className="error">{err}</div>
            <div className="row">
              <button onClick={confirmBooking}>Book now</button>
              <button className="light" onClick={() => setPick(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
