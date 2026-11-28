import { useState } from 'react';
import Home from './Home.jsx';
import Admin from './Admin.jsx';
import { api } from './shared.jsx';

function AuthModal({ onLogin, onClose }) {
  const [registering, setRegistering] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    try {
      onLogin(await api('/api/auth/' + (registering ? 'register' : 'login'), 'POST', form));
    } catch (e2) { setErr(e2.message); }
  };

  return (
    <div className="overlay">
      <form className="modal" onSubmit={submit}>
        <h3>{registering ? 'Register' : 'Login'}</h3>
        {registering && <label>Name <input value={form.name} onChange={set('name')} required /></label>}
        <label>Email <input type="email" value={form.email} onChange={set('email')} required /></label>
        <label>Password <input type="password" value={form.password} onChange={set('password')} required minLength={6} /></label>
        <div className="error">{err}</div>
        <div className="row">
          <button type="submit">Continue</button>
          <button type="button" className="light" onClick={() => setRegistering(!registering)}>
            {registering ? 'I have an account' : 'I need an account'}
          </button>
          <button type="button" className="light" onClick={onClose}>Close</button>
        </div>
      </form>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  const [view, setView] = useState('home');
  const [showAuth, setShowAuth] = useState(false);

  const onLogin = (r) => {
    localStorage.setItem('token', r.token);
    localStorage.setItem('user', JSON.stringify(r.user));
    setUser(r.user);
    setShowAuth(false);
  };
  const logout = () => { localStorage.clear(); setUser(null); setView('home'); };
  const isAdmin = user && user.role === 'admin';

  return (
    <>
      <header>
        <h1>🌴 Sunset Resort {view === 'admin' && '– Admin'}</h1>
        <nav>
          {user ? (
            <>
              Hi, {user.name}
              {isAdmin && (
                <button onClick={() => setView(view === 'admin' ? 'home' : 'admin')}>
                  {view === 'admin' ? 'View website' : 'Admin panel'}
                </button>
              )}
              <button onClick={logout}>Logout</button>
            </>
          ) : (
            <button onClick={() => setShowAuth(true)}>Login / Register</button>
          )}
        </nav>
      </header>

      {view === 'admin' && isAdmin ? <Admin /> : <Home user={user} askLogin={() => setShowAuth(true)} />}
      {showAuth && <AuthModal onLogin={onLogin} onClose={() => setShowAuth(false)} />}
    </>
  );
}
