import { useCallback, useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { api } from '../api.js';
import { useApp } from '../store.jsx';
import { ago, Count, img, STEPS } from '../ui.jsx';

const TABS = [['overview', 'Overview'], ['tickets', 'Tickets'], ['rooms', 'Rooms and QR'], ['users', 'Users'], ['rounds', 'Rounds log']];

function useLoad(path) {
  const [d, setD] = useState(null);
  const load = useCallback(() => api(path).then(setD).catch(() => setD([])), [path]);
  useEffect(() => { load(); }, [load]);
  return [d, load];
}
function Bars({ rows, max }) {
  return rows.map(r => <div className="bar" key={r.name}><span>{r.name}</span><i style={{ '--w': Math.min(100, Math.round(r.n / max * 100)) + '%' }} /><b>{r.n}</b></div>);
}
function Overview() {
  const [d] = useLoad('/admin/overview'); if (!d || !d.counts) return null; const c = d.counts;
  return (<>
    <div className="kpis">{[['Total', c.total], ['Unassigned', c.open], ['Assigned', c.assigned], ['In progress', c.progress], ['Resolved', c.resolved]]
      .map(([l, n], i) => <div className="card rv" style={{ '--i': i }} key={l}><small>{l}</small><Count n={n} /></div>)}</div>
    <div className="grid two"><div className="card"><h3>Tickets by category</h3><Bars rows={d.cats} max={Math.max(1, c.total)} /></div>
      <div className="card"><h3>Workload per cleaner</h3><Bars rows={d.load} max={5} /></div></div></>);
}
function Tickets() {
  const { notify } = useApp(); const [rows, load] = useLoad('/admin/tickets'); const [staff] = useLoad('/admin/maintenance');
  const patch = async (id, body) => { try { await api('/admin/tickets/' + id, { method: 'PATCH', body }); notify('Ticket updated.'); load(); } catch (e) { notify(e.message, 'err'); } };
  const del = async id => { if (!confirm('Delete this ticket?')) return; await api('/admin/tickets/' + id, { method: 'DELETE' }); notify('Ticket deleted.'); load(); };
  if (!rows) return null;
  return (<div className="card tablewrap"><table><thead><tr><th>Ticket</th><th>Room</th><th>Raised by</th><th>Photo</th><th>Status</th><th>Assigned to</th><th /></tr></thead><tbody>
    {rows.map(t => <tr key={t.id}><td><b>{t.ref}</b><br /><small className="mut">{t.category} - {t.priority} - {ago(t.created_at)}</small></td><td>{t.rname}</td><td>{t.uname}</td>
      <td>{t.photo && <a href={img(t.photo)} target="_blank" rel="noreferrer"><img className="thumb" src={img(t.photo)} alt="" /></a>}</td>
      <td><select value={t.status} onChange={e => patch(t.id, { status: e.target.value })}>{STEPS.map(s => <option key={s}>{s}</option>)}</select></td>
      <td><select value={t.assigned_to || 0} onChange={e => patch(t.id, { assigned_to: +e.target.value })}><option value={0}>Unassigned</option>{(staff || []).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></td>
      <td><button className="btn ghost sm danger" onClick={() => del(t.id)}>Delete</button></td></tr>)}</tbody></table></div>);
}
function Rooms() {
  const { notify } = useApp(); const [rooms, load] = useLoad('/rooms'); const [f, setF] = useState({ code: '', name: '', block: '', floor: '' });
  const add = async e => { e.preventDefault(); try { await api('/admin/rooms', { method: 'POST', body: f }); notify('Room added. Print its QR below.'); setF({ code: '', name: '', block: '', floor: '' }); load(); } catch (er) { notify(er.message, 'err'); } };
  const del = async id => { if (!confirm('Delete this room and its tickets?')) return; await api('/admin/rooms/' + id, { method: 'DELETE' }); notify('Room deleted.'); load(); };
  const set = k => e => setF({ ...f, [k]: e.target.value });
  return (<>
    <form className="card inline noprint" onSubmit={add}><input placeholder="Code (A-103)" required value={f.code} onChange={set('code')} /><input placeholder="Room name" required value={f.name} onChange={set('name')} />
      <input placeholder="Block" required size="4" value={f.block} onChange={set('block')} /><input placeholder="Floor" size="4" value={f.floor} onChange={set('floor')} /><button className="btn sm">Add room</button></form>
    <div className="between"><h2>Room QR codes</h2><button className="btn ghost sm noprint" onClick={() => window.print()}>Print all</button></div>
    <div className="grid qrs">{(rooms || []).map((r, i) => <div className="card qrcard rv" style={{ '--i': i % 6 }} key={r.id}>
      <div className="qr"><QRCodeSVG value={`${location.origin}/raise/${encodeURIComponent(r.code)}`} size={150} fgColor="#10263B" /></div>
      <h3>{r.name}</h3><small className="mut">{r.code} - Block {r.block}</small><div className="noprint"><button className="btn ghost sm danger" onClick={() => del(r.id)}>Delete</button></div></div>)}</div></>);
}
function Users() {
  const { user, notify } = useApp(); const [rows, load] = useLoad('/admin/users'); const empty = { name: '', email: '', phone: '', block: '', role: 'maintenance', pass: '' }; const [f, setF] = useState(empty);
  const set = k => e => setF({ ...f, [k]: e.target.value });
  const add = async e => { e.preventDefault(); try { await api('/admin/users', { method: 'POST', body: f }); notify('User added.'); setF(empty); load(); } catch (er) { notify(er.message, 'err'); } };
  const toggle = async id => { await api(`/admin/users/${id}/toggle`, { method: 'PATCH' }); load(); };
  const del = async id => { if (!confirm('Delete this user?')) return; await api('/admin/users/' + id, { method: 'DELETE' }); notify('User deleted.'); load(); };
  return (<>
    <form className="card inline" onSubmit={add}><input placeholder="Name" required value={f.name} onChange={set('name')} /><input type="email" placeholder="Email" required value={f.email} onChange={set('email')} />
      <input placeholder="Phone" value={f.phone} onChange={set('phone')} /><input placeholder="Block" size="4" value={f.block} onChange={set('block')} />
      <select value={f.role} onChange={set('role')}><option value="maintenance">Maintenance</option><option value="admin">Admin</option><option value="staff">Staff</option><option value="student">Student</option></select>
      <input type="password" placeholder="Password" required minLength={6} value={f.pass} onChange={set('pass')} /><button className="btn sm">Add user</button></form>
    <div className="card tablewrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Block</th><th>Status</th><th /></tr></thead><tbody>
      {(rows || []).map(r => <tr key={r.id}><td>{r.name}</td><td>{r.email}</td><td><span className="pill low">{r.role}</span></td><td>{r.block}</td><td>{r.active ? 'Active' : 'Disabled'}</td>
        <td className="acts">{r.id !== user.id && <><button className="btn ghost sm" onClick={() => toggle(r.id)}>{r.active ? 'Disable' : 'Enable'}</button><button className="btn ghost sm danger" onClick={() => del(r.id)}>Delete</button></>}</td></tr>)}</tbody></table></div></>);
}
function Rounds() {
  const [rows] = useLoad('/admin/rounds'); if (!rows) return null;
  return (<div className="card tablewrap"><table><thead><tr><th>When</th><th>Room</th><th>Checked by</th><th>Result</th><th>Note</th></tr></thead><tbody>
    {rows.map(r => <tr key={r.id}><td>{ago(r.checked_at)}</td><td>{r.rname}</td><td>{r.uname}</td><td><span className={'pill ' + (r.result === 'Clean' ? 'low' : 'urgent')}>{r.result}</span></td><td>{r.note}</td></tr>)}
    {!rows.length && <tr><td colSpan="5">No rounds logged yet.</td></tr>}</tbody></table></div>);
}
export default function Admin() {
  const [tab, setTab] = useState('overview');
  const View = { overview: Overview, tickets: Tickets, rooms: Rooms, users: Users, rounds: Rounds }[tab];
  return (<section className="page"><h1>Admin console</h1>
    <div className="tabs">{TABS.map(([k, l]) => <a key={k} href="#" className={tab === k ? 'on' : ''} onClick={e => { e.preventDefault(); setTab(k); }}>{l}</a>)}</div>
    <View key={tab} /></section>);
}
