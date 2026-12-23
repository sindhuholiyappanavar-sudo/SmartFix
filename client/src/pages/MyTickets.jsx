import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { ago, img, Pill, Steps } from '../ui.jsx';

export default function MyTickets() {
  const [rows, setRows] = useState(null); const [sp] = useSearchParams(); const hl = sp.get('ref');
  useEffect(() => { api('/tickets/mine').then(setRows).catch(() => setRows([])); }, []);
  if (!rows) return <section className="page"><h1>My tickets</h1></section>;
  return (<section className="page"><h1>My tickets</h1>
    {!rows.length && <div className="card empty"><p>No tickets yet. Scan a room QR to raise your first one.</p><Link className="btn" to="/">Scan a room</Link></div>}
    <div className="grid">{rows.map((t, i) => (
      <article key={t.id} className={'card tk rv' + (t.ref === hl ? ' hl' : '')} style={{ '--i': i }}>
        <img src={img(t.photo)} alt="Room photo" />
        <div><div className="between"><h3>{t.rname}</h3><Pill p={t.priority} /></div>
          <small className="mut">{t.ref} - {t.category} - {ago(t.created_at)}</small><p>{t.description}</p><Steps status={t.status} />
          <small className="mut">{t.mname ? <>Handled by <b>{t.mname}</b>{t.mphone && ` (${t.mphone})`}</> : 'Waiting for a free cleaner'}</small>
          {t.status === 'Resolved' && t.after_photo && <p className="after"><img src={img(t.after_photo)} alt="After cleaning" /><small>After cleaning{t.remark && ': ' + t.remark}</small></p>}</div>
      </article>))}</div></section>);
}
