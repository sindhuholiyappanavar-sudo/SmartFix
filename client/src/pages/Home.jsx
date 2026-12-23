import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { api } from '../api.js';
import { useApp } from '../store.jsx';
import { Count } from '../ui.jsx';

export default function Home() {
  const { user } = useApp(); const nav = useNavigate();
  const [stats, setStats] = useState(null); const [rooms, setRooms] = useState([]);
  const [scanning, setScanning] = useState(false); const [msg, setMsg] = useState('');
  const scanner = useRef(null);
  const cells = useMemo(() => Array.from({ length: 169 }, () => [Math.random() > .5, (Math.random() * 3).toFixed(2)]), []);
  useEffect(() => { api('/stats').then(setStats).catch(() => {}); api('/rooms').then(setRooms).catch(() => {}); }, []);

  function go(text) {
    try { const u = new URL(text); if (u.origin === location.origin && u.pathname.startsWith('/raise/')) return nav(u.pathname); } catch {}
    nav('/raise/' + encodeURIComponent(text));
  }
  useEffect(() => {
    if (!scanning) return;
    const sc = new Html5Qrcode('reader'); scanner.current = sc;
    sc.start({ facingMode: 'environment' }, { fps: 10, qrbox: 230 }, t => { sc.stop().catch(() => {}); go(t); }, () => {})
      .catch(() => setMsg('Camera is blocked or unavailable. Use the room list instead.'));
    return () => { try { sc.isScanning && sc.stop().catch(() => {}); } catch {} };
  }, [scanning]);

  return (<>
    <section className="hero">
      <div className="hero-copy">
        <h1>See a dirty room? Scan it. Snap it. It's handled.</h1>
        <p className="lead">Every room has a QR code. Scan it, add a photo, and the ticket goes straight to the maintenance person who is free right now.</p>
        <div className="row"><button className="btn big" onClick={() => setScanning(true)}>Scan a room QR</button>
          {!user && <Link className="btn ghost big" to="/login">Log in</Link>}</div>
        <form className="manual" onSubmit={e => { e.preventDefault(); const c = e.target.room.value; c && nav('/raise/' + encodeURIComponent(c)); }}>
          <select name="room" required defaultValue=""><option value="">or pick a room manually</option>{rooms.map(r => <option key={r.id} value={r.code}>{r.code} - {r.name}</option>)}</select>
          <button className="btn sm">Open</button></form>
      </div>
      <div className="scanner" aria-hidden="true">
        <div className="qrgrid">{cells.map(([on, d], i) => <i key={i} className={on ? 'on' : ''} style={{ animationDelay: d + 's' }} />)}</div>
        <i className="c tl" /><i className="c tr" /><i className="c bl" /><i className="c br" /><div className="sweep" />
      </div>
      {scanning && <div id="reader">{msg}</div>}
    </section>
    <section className="flow">
      {[['Scan', 'Point your phone at the QR on the wall.'], ['Photo', 'Upload a picture of what needs cleaning.'], ['Auto-assign', 'The nearest free cleaner gets it instantly.'], ['Fixed', 'Track progress until it is resolved.']]
        .map(([t, p], i) => <div className="step rv" style={{ '--i': i }} key={t}><span>{i + 1}</span><h3>{t}</h3><p>{p}</p></div>)}
    </section>
    {stats && <section className="stats"><div><Count n={stats.total} /><small>tickets raised</small></div><div><Count n={stats.resolved} /><small>resolved</small></div><div><Count n={stats.open} /><small>being handled</small></div></section>}
  </>);
}
