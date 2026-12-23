import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useApp } from '../store.jsx';
import { CATEGORIES } from '../ui.jsx';

export default function Raise() {
  const { code } = useParams(); const { notify } = useApp(); const nav = useNavigate();
  const [room, setRoom] = useState(undefined); const [f, setF] = useState({ category: CATEGORIES[0], priority: 'Normal', description: '' });
  const [file, setFile] = useState(null); const [busy, setBusy] = useState(false);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => { if (!code) return setRoom(null); api('/rooms/' + encodeURIComponent(code)).then(setRoom).catch(() => setRoom(null)); }, [code]);

  async function submit(e) {
    e.preventDefault(); if (!file) return notify('Please add a photo of the room.', 'err');
    const fd = new FormData(); fd.append('room_code', room.code); Object.entries(f).forEach(([k, v]) => fd.append(k, v)); fd.append('photo', file);
    setBusy(true);
    try { const t = await api('/tickets', { method: 'POST', form: fd }); notify(`Ticket ${t.ref} raised` + (t.assigned ? ' and assigned to maintenance.' : '. It will be assigned as soon as someone is free.')); nav('/tickets?ref=' + t.ref); }
    catch (er) { notify(er.message, 'err'); setBusy(false); }
  }
  if (room === undefined) return <section className="auth wide"><div className="card">Loading room...</div></section>;
  if (!room) return <section className="auth wide"><div className="card pop"><h1>Room not found</h1><p className="mut">Scan a valid room QR code or choose one from the home page.</p><Link className="btn" to="/">Back to scanner</Link></div></section>;
  return (<section className="auth wide"><form onSubmit={submit} className="card pop">
    <div className="roomtag"><span className="pulse" /><div><small>You scanned</small><h1>{room.name}</h1><small>Block {room.block} - Floor {room.floor} - {room.code}</small></div></div>
    <label>What needs cleaning?<select value={f.category} onChange={e => setF({ ...f, category: e.target.value })}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
    <label>Priority<div className="seg">{['Low', 'Normal', 'Urgent'].map(p => <label key={p}><input type="radio" name="priority" checked={f.priority === p} onChange={() => setF({ ...f, priority: p })} /><span className={p === 'Urgent' ? 'u' : ''}>{p}</span></label>)}</div></label>
    <label>Details<textarea rows="3" placeholder="Short note, for example: spilled water near the door" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></label>
    <label className={'drop' + (file ? ' has' : '')}><input type="file" accept="image/*" capture="environment" onChange={e => setFile(e.target.files[0] || null)} />
      {preview && <img src={preview} alt="Room preview" />}<span>Tap to take or upload a photo of the room</span></label>
    <button className="btn big" disabled={busy}>{busy ? 'Submitting...' : 'Submit ticket'}</button></form></section>);
}
