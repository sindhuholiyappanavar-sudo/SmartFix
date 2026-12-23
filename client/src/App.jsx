import { Routes, Route, Navigate, NavLink, Link, useLocation } from 'react-router-dom';
import { useApp } from './store.jsx';
import Home from './pages/Home.jsx';
import { Login, Register } from './pages/Auth.jsx';
import Raise from './pages/Raise.jsx';
import MyTickets from './pages/MyTickets.jsx';
import Staff from './pages/Staff.jsx';
import Admin from './pages/Admin.jsx';

function Guard({ roles, children }) {
  const { user } = useApp(); const loc = useLocation();
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname + loc.search }} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}
function Nav() {
  const { user, logout } = useApp();
  return (
    <header className="nav"><Link className="logo" to="/"><span className="mark"><b /></span>SmartFix</Link>
      <nav>
        {user ? <>
          {['student', 'staff', 'admin'].includes(user.role) && <NavLink to="/" end>Scan</NavLink>}
          {['student', 'staff'].includes(user.role) && <NavLink to="/tickets">My tickets</NavLink>}
          {user.role === 'maintenance' && <NavLink to="/staff">My work</NavLink>}
          {user.role === 'admin' && <NavLink to="/admin">Admin</NavLink>}
          <span className="who">{user.name}</span><button className="btn ghost sm" onClick={logout}>Log out</button>
        </> : <><NavLink to="/login">Log in</NavLink><Link className="btn sm" to="/register">Create account</Link></>}
      </nav></header>
  );
}
export default function App() {
  const loc = useLocation();
  return (<>
    <Nav />
    <main key={loc.pathname} className="page-enter">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/raise/:code?" element={<Guard roles={['student', 'staff', 'admin']}><Raise /></Guard>} />
        <Route path="/tickets" element={<Guard roles={['student', 'staff', 'admin']}><MyTickets /></Guard>} />
        <Route path="/staff" element={<Guard roles={['maintenance']}><Staff /></Guard>} />
        <Route path="/admin" element={<Guard roles={['admin']}><Admin /></Guard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </main>
    <footer className="foot">SmartFix - campus cleaning tickets, solved faster.</footer>
  </>);
}
