import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../store.jsx';
import { ago, Count, img, Pill, Steps } from '../ui.jsx';

function Ticket({ t, i, reload }) {
  const { notify } = useApp(); const [remark, setRemark] = useState(''); const [file, setFile] = useState(null);
  const run = async (fn, ok) => { try { await fn(); notify(ok); reload(); } catch (e) { notify(e.message, 'err'); } };
  const resolve = e => { e.preventDefault(); const fd = new FormData(); fd.append('remark', remark); if (file) fd.append('after', file);
    run(() => api(`/staff/tickets/${t.id}/resolve`, { method: 'POST', form: fd }), 'Ticket resolved. Nice work!'); };
  return (<article className="card tk rv" style={{ '--i': i }}><img src={img(t.photo)} alt="" />
    <div><div className="between"><h3>{t.rname}</h3><Pill p={t.priority} /></div>
      <small className="mut">{t.ref} - {t.category} - {ago(t.created_at)}</small><p>{t.description}</p><Steps status={t.status} />
      {t.status === 'Assigned'
        ? <button className="btn sm" onClick={() => run(() => api(`/staff/tickets/${t.id}/start`, { method: 'POST' }), 'Marked as in progress.')}>Start cleaning</button>
        : <form className="inline" onSubmit={resolve}><input placeholder="Remark (optional)" value={remark} onChange={e => setRemark(e.target.value)} />
            <input type="file" accept="image/*" capture="environment" onChange={e => setFile(e.target.files[0])} /><button className="btn sm ok">Mark resolved</button></form>}
    </div></article>);
}
function Round({ r, reload }) {
  const { notify } = useApp(); const [result, setResult] = useState('Clean'); const [note, setNote] = useState('');
  const due = !r.last_check || Date.now() - new Date(r.last_check) > 12 * 3600e3;
  async function submit(e) { e.preventDefault(); try { await api('/staff/rounds', { method: 'POST', body: { room_id: r.id, result, note } }); notify('Round recorded.'); setNote(''); reload(); } catch (er) { notify(er.message, 'err'); } }
  return (<form onSubmit={submit} className={'card round rv' + (due ? ' due' : '')}>
    <div className="between"><h3>{r.name}</h3><span className={'pill ' + (due ? 'urgent' : 'low')}>{due ? 'Round due' : 'Checked'}</span></div>
    <small className="mut">Last check: {ago(r.last_check)}</small><input placeholder="Note" value={note} onChange={e => setNote(e.target.value)} />
    <div className="between"><select value={result} onChange={e => setResult(e.target.value)}><option>Clean</option><option>Needs cleaning</option></select><button className="btn sm">Log check</button></div></form>);
}
export default function Staff() {
  const { user } = useApp(); const [data, setData] = useState({ tickets: [], doneToday: 0 }); const [rooms, setRooms] = useState([]);
  const load = useCallback(() => { api('/staff/tickets').then(setData).catch(() => {}); api('/staff/rounds').then(setRooms).catch(() => {}); }, []);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]); // refresh every 30 s
  return (<section className="page"><div className="between"><h1>Hello, {user.name.split(' ')[0]}</h1>
    <div className="chips"><span className="chip"><Count n={data.tickets.length} /> to do</span><span className="chip ok"><Count n={data.doneToday} /> done today</span></div></div>
    <h2>Assigned to me</h2>
    {!data.tickets.length && <div className="card empty"><p>All clear. Nothing is waiting for you.</p></div>}
    <div className="grid">{data.tickets.map((t, i) => <Ticket key={t.id} t={t} i={i} reload={load} />)}</div>
    <h2>Regular rounds <small className="mut">rooms not checked for the longest time come first</small></h2>
    <div className="grid rooms">{rooms.map(r => <Round key={r.id} r={r} reload={load} />)}</div></section>);
}
