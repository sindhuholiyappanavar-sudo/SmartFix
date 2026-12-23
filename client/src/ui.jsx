import { useEffect, useState } from 'react';
export const STEPS = ['Open', 'Assigned', 'In Progress', 'Resolved'];
export const CATEGORIES = ['Room cleaning', 'Washroom', 'Dustbin full', 'Floor spill', 'Other'];
export const img = n => (n ? '/uploads/' + n : '/noimg.svg');
export function ago(d) {
  if (!d) return 'never'; const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return 'just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400) return Math.floor(s / 3600) + ' h ago'; return Math.floor(s / 86400) + ' d ago';
}
export function Count({ n }) {
  const [v, setV] = useState(0);
  useEffect(() => { const t0 = performance.now(); let raf; const f = t => { const p = Math.min(1, (t - t0) / 900); setV(Math.round(n * (1 - (1 - p) ** 3))); if (p < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf); }, [n]);
  return <b>{v}</b>;
}
export function Steps({ status }) {
  const i = STEPS.indexOf(status);
  return <div className="steps" style={{ '--n': i }}>{STEPS.map((s, k) => <span key={s} className={k <= i ? 'on' : ''}><i />{s}</span>)}</div>;
}
export const Pill = ({ p }) => <span className={'pill ' + (p === 'Urgent' ? 'urgent' : p === 'Low' ? 'low' : '')}>{p}</span>;
