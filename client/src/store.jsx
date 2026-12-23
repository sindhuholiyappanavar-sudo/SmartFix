import { createContext, useContext, useState, useCallback } from 'react';
const Ctx = createContext();
export function Provider({ children }) {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('sf_user') || 'null'));
  const [toast, setToast] = useState(null);
  const login = (token, u) => { localStorage.setItem('sf_token', token); localStorage.setItem('sf_user', JSON.stringify(u)); setUser(u); };
  const logout = () => { localStorage.removeItem('sf_token'); localStorage.removeItem('sf_user'); setUser(null); };
  const notify = useCallback((msg, type = 'ok') => { const k = Date.now(); setToast({ msg, type, k }); setTimeout(() => setToast(t => (t && t.k === k ? null : t)), 4200); }, []);
  return <Ctx.Provider value={{ user, login, logout, notify }}>{children}{toast && <div key={toast.k} className={'toast ' + toast.type} role="status">{toast.msg}</div>}</Ctx.Provider>;
}
export const useApp = () => useContext(Ctx);
