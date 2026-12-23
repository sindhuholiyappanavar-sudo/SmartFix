import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../store.jsx';

export function Login() {
  const { login, notify } = useApp(); const nav = useNavigate(); const loc = useLocation();
  const [f, setF] = useState({ email: '', pass: '' });
  async function submit(e) {
    e.preventDefault();
    try { const { token, user } = await api('/auth/login', { method: 'POST', body: f }); login(token, user);
      nav(loc.state?.from || { admin: '/admin', maintenance: '/staff' }[user.role] || '/', { replace: true });
    } catch (er) { notify(er.message, 'err'); }
  }
  return (<section className="auth"><form onSubmit={submit} className="card pop"><h1>Welcome back</h1><p className="mut">Log in to raise or manage tickets.</p>
    <label>Email<input type="email" required autoFocus value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></label>
    <label>Password<input type="password" required value={f.pass} onChange={e => setF({ ...f, pass: e.target.value })} /></label>
    <button className="btn">Log in</button><p className="mut">New here? <Link to="/register">Create an account</Link></p></form></section>);
}
export function Register() {
  const { notify } = useApp(); const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', phone: '', role: 'student', pass: '' });
  const set = k => e => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    try { await api('/auth/register', { method: 'POST', body: f }); notify('Account created. Log in to continue.'); nav('/login'); } catch (er) { notify(er.message, 'err'); }
  }
  return (<section className="auth"><form onSubmit={submit} className="card pop"><h1>Create your account</h1><p className="mut">Students and staff can raise cleaning tickets.</p>
    <label>Full name<input required value={f.name} onChange={set('name')} /></label><label>Email<input type="email" required value={f.email} onChange={set('email')} /></label>
    <label>Phone<input value={f.phone} onChange={set('phone')} /></label>
    <label>I am a<select value={f.role} onChange={set('role')}><option value="student">Student</option><option value="staff">Staff member</option></select></label>
    <label>Password<input type="password" required minLength={6} value={f.pass} onChange={set('pass')} /></label><button className="btn">Create account</button></form></section>);
}
