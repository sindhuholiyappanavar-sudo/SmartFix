import 'dotenv/config';
import express from 'express'; import cors from 'cors'; import bcrypt from 'bcryptjs'; import jwt from 'jsonwebtoken';
import multer from 'multer'; import path from 'path'; import crypto from 'crypto'; import fs from 'fs'; import { fileURLToPath } from 'url';
import { db } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SECRET = process.env.JWT_SECRET || 'dev-secret';
const UP = path.join(__dirname, 'uploads'); fs.mkdirSync(UP, { recursive: true });
const CATEGORIES = ['Room cleaning', 'Washroom', 'Dustbin full', 'Floor spill', 'Other'];
const STATUSES = ['Open', 'Assigned', 'In Progress', 'Resolved'];
const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const upload = multer({
  storage: multer.diskStorage({ destination: UP, filename: (r, f, cb) => cb(null, crypto.randomBytes(8).toString('hex') + EXT[f.mimetype]) }),
  limits: { fileSize: 5 * 1024 * 1024 }, fileFilter: (r, f, cb) => cb(null, !!EXT[f.mimetype]),
});
const app = express(); app.use(cors()); app.use(express.json());
app.use('/uploads', express.static(UP));

// ---------- helpers ----------
const h = fn => (req, res, next) => fn(req, res, next).catch(next);
const auth = (...roles) => (req, res, next) => {
  try { const u = jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), SECRET);
    if (roles.length && !roles.includes(u.role)) return res.status(403).json({ error: 'Not allowed' });
    req.user = u; next(); } catch { res.status(401).json({ error: 'Please log in again' }); }
};
const newRef = () => 'SF' + new Date().toISOString().slice(2, 10).replace(/-/g, '') + crypto.randomBytes(2).toString('hex').toUpperCase();
const sign = u => jwt.sign({ id: u.id, name: u.name, role: u.role, block: u.block }, SECRET, { expiresIn: '8h' });
const publicUser = u => ({ id: u.id, name: u.name, role: u.role, block: u.block });

// Auto-assign: same block first, then the cleaner with the fewest open jobs
async function autoAssign(block) {
  const [r] = await db.query(`SELECT u.id,(u.block=?) m,(SELECT COUNT(*) FROM tickets t WHERE t.assigned_to=u.id AND t.status IN('Assigned','In Progress')) load_
    FROM users u WHERE u.role='maintenance' AND u.active=1 ORDER BY m DESC, load_ ASC, RAND() LIMIT 1`, [block]);
  return r[0]?.id ?? null;
}
async function assignPending() {
  const [rows] = await db.query("SELECT t.id,r.block FROM tickets t JOIN rooms r ON r.id=t.room_id WHERE t.status='Open'");
  for (const t of rows) { const to = await autoAssign(t.block);
    if (to) await db.query("UPDATE tickets SET assigned_to=?,status='Assigned',assigned_at=NOW() WHERE id=?", [to, t.id]); }
}
setInterval(() => assignPending().catch(() => {}), 60000);

// ---------- auth ----------
app.post('/api/auth/register', h(async (req, res) => {
  const { name, email, phone, role, pass } = req.body;
  if (!name || !email || !pass || pass.length < 6) return res.status(400).json({ error: 'Name, email and a 6+ character password are required' });
  try { await db.query('INSERT INTO users(name,email,pass,role,phone) VALUES(?,?,?,?,?)',
    [name.trim(), email.trim().toLowerCase(), await bcrypt.hash(pass, 10), role === 'staff' ? 'staff' : 'student', phone || null]);
    res.json({ ok: true }); } catch { res.status(409).json({ error: 'That email is already registered' }); }
}));
app.post('/api/auth/login', h(async (req, res) => {
  const [r] = await db.query('SELECT * FROM users WHERE email=? AND active=1', [(req.body.email || '').trim().toLowerCase()]);
  const u = r[0]; if (!u || !(await bcrypt.compare(req.body.pass || '', u.pass))) return res.status(401).json({ error: 'Wrong email or password' });
  res.json({ token: sign(u), user: publicUser(u) });
}));

// ---------- public ----------
app.get('/api/stats', h(async (req, res) => {
  const [[s]] = await db.query("SELECT COUNT(*) a, COALESCE(SUM(status='Resolved'),0) r, COALESCE(SUM(status<>'Resolved'),0) o FROM tickets");
  res.json({ total: +s.a, resolved: +s.r, open: +s.o });
}));
app.get('/api/rooms', h(async (req, res) => res.json((await db.query('SELECT * FROM rooms ORDER BY code'))[0])));
app.get('/api/rooms/:code', h(async (req, res) => {
  const [r] = await db.query('SELECT * FROM rooms WHERE code=?', [req.params.code]);
  r[0] ? res.json(r[0]) : res.status(404).json({ error: 'Room not found' });
}));

// ---------- tickets (students / staff) ----------
app.post('/api/tickets', auth('student', 'staff', 'admin'), upload.single('photo'), h(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Upload a JPG, PNG or WebP photo under 5 MB' });
  const [r] = await db.query('SELECT * FROM rooms WHERE code=?', [req.body.room_code]); const room = r[0];
  if (!room) return res.status(404).json({ error: 'Room not found' });
  const category = CATEGORIES.includes(req.body.category) ? req.body.category : 'Other';
  const priority = ['Low', 'Normal', 'Urgent'].includes(req.body.priority) ? req.body.priority : 'Normal';
  const to = await autoAssign(room.block), ref = newRef();
  await db.query('INSERT INTO tickets(ref,room_id,user_id,category,priority,description,photo,status,assigned_to,assigned_at) VALUES(?,?,?,?,?,?,?,?,?,?)',
    [ref, room.id, req.user.id, category, priority, (req.body.description || '').trim(), req.file.filename, to ? 'Assigned' : 'Open', to, to ? new Date() : null]);
  res.json({ ref, assigned: !!to });
}));
app.get('/api/tickets/mine', auth('student', 'staff', 'admin'), h(async (req, res) => {
  const [rows] = await db.query(`SELECT t.*,r.name rname,m.name mname,m.phone mphone FROM tickets t JOIN rooms r ON r.id=t.room_id
    LEFT JOIN users m ON m.id=t.assigned_to WHERE t.user_id=? ORDER BY t.id DESC`, [req.user.id]);
  res.json(rows);
}));

// ---------- maintenance ----------
const staff = express.Router(); staff.use(auth('maintenance'));
staff.get('/tickets', h(async (req, res) => {
  await assignPending();
  const [mine] = await db.query(`SELECT t.*,r.name rname FROM tickets t JOIN rooms r ON r.id=t.room_id WHERE t.assigned_to=? AND t.status<>'Resolved'
    ORDER BY t.priority='Urgent' DESC, t.created_at`, [req.user.id]);
  const [[d]] = await db.query("SELECT COUNT(*) n FROM tickets WHERE assigned_to=? AND status='Resolved' AND DATE(resolved_at)=CURDATE()", [req.user.id]);
  res.json({ tickets: mine, doneToday: +d.n });
}));
staff.post('/tickets/:id/start', h(async (req, res) => {
  await db.query("UPDATE tickets SET status='In Progress' WHERE id=? AND assigned_to=? AND status='Assigned'", [req.params.id, req.user.id]); res.json({ ok: true });
}));
staff.post('/tickets/:id/resolve', upload.single('after'), h(async (req, res) => {
  await db.query("UPDATE tickets SET status='Resolved',resolved_at=NOW(),after_photo=?,remark=? WHERE id=? AND assigned_to=?",
    [req.file?.filename || null, (req.body.remark || '').trim(), req.params.id, req.user.id]); res.json({ ok: true });
}));
staff.get('/rounds', h(async (req, res) => {
  const b = req.user.block || '';
  const [rows] = await db.query(`SELECT r.*,(SELECT MAX(checked_at) FROM room_checks c WHERE c.room_id=r.id) last_check FROM rooms r
    WHERE (?='' OR r.block=?) ORDER BY last_check IS NULL DESC, last_check`, [b, b]);
  res.json(rows);
}));
staff.post('/rounds', h(async (req, res) => {
  const result = req.body.result === 'Needs cleaning' ? 'Needs cleaning' : 'Clean', note = (req.body.note || '').trim();
  await db.query('INSERT INTO room_checks(room_id,staff_id,result,note) VALUES(?,?,?,?)', [req.body.room_id, req.user.id, result, note]);
  if (result === 'Needs cleaning')
    await db.query("INSERT INTO tickets(ref,room_id,user_id,category,priority,description,status,assigned_to,assigned_at) VALUES(?,?,?,?,?,?,'Assigned',?,NOW())",
      [newRef(), req.body.room_id, req.user.id, 'Room cleaning', 'Normal', 'Found during routine round: ' + note, req.user.id]);
  res.json({ ok: true });
}));
app.use('/api/staff', staff);

// ---------- admin ----------
const admin = express.Router(); admin.use(auth('admin'));
admin.get('/overview', h(async (req, res) => {
  await assignPending();
  const [[c]] = await db.query("SELECT COUNT(*) total,COALESCE(SUM(status='Open'),0) o,COALESCE(SUM(status='Assigned'),0) s,COALESCE(SUM(status='In Progress'),0) p,COALESCE(SUM(status='Resolved'),0) r FROM tickets");
  const [cats] = await db.query('SELECT category name,COUNT(*) n FROM tickets GROUP BY category ORDER BY n DESC');
  const [load] = await db.query("SELECT u.name,COUNT(t.id) n FROM users u LEFT JOIN tickets t ON t.assigned_to=u.id AND t.status IN('Assigned','In Progress') WHERE u.role='maintenance' GROUP BY u.id");
  res.json({ counts: { total: +c.total, open: +c.o, assigned: +c.s, progress: +c.p, resolved: +c.r }, cats, load });
}));
admin.get('/tickets', h(async (req, res) => res.json((await db.query(`SELECT t.*,r.name rname,u.name uname FROM tickets t JOIN rooms r ON r.id=t.room_id JOIN users u ON u.id=t.user_id ORDER BY t.id DESC`))[0])));
admin.patch('/tickets/:id', h(async (req, res) => {
  const { status, assigned_to } = req.body;
  if (assigned_to !== undefined) { const to = +assigned_to || null;
    await db.query("UPDATE tickets SET assigned_to=?,status=IF(?,'Assigned','Open'),assigned_at=NOW() WHERE id=? AND status<>'Resolved'", [to, to, req.params.id]); }
  if (STATUSES.includes(status)) await db.query("UPDATE tickets SET status=?,resolved_at=IF(?='Resolved',NOW(),NULL) WHERE id=?", [status, status, req.params.id]);
  res.json({ ok: true });
}));
admin.delete('/tickets/:id', h(async (req, res) => { await db.query('DELETE FROM tickets WHERE id=?', [req.params.id]); res.json({ ok: true }); }));
admin.post('/rooms', h(async (req, res) => {
  const { code, name, block, floor } = req.body; if (!code || !name || !block) return res.status(400).json({ error: 'Code, name and block are required' });
  try { await db.query('INSERT INTO rooms(code,name,block,floor) VALUES(?,?,?,?)', [code.trim().toUpperCase(), name.trim(), block.trim().toUpperCase(), floor || null]); res.json({ ok: true }); }
  catch { res.status(409).json({ error: 'Room code already exists' }); }
}));
admin.delete('/rooms/:id', h(async (req, res) => { await db.query('DELETE FROM rooms WHERE id=?', [req.params.id]); res.json({ ok: true }); }));
admin.get('/users', h(async (req, res) => res.json((await db.query('SELECT id,name,email,role,block,phone,active FROM users ORDER BY role,name'))[0])));
admin.post('/users', h(async (req, res) => {
  const { name, email, phone, block, role, pass } = req.body; if (!name || !email || !pass || pass.length < 6) return res.status(400).json({ error: 'Name, email and a 6+ character password are required' });
  try { await db.query('INSERT INTO users(name,email,pass,role,block,phone) VALUES(?,?,?,?,?,?)',
    [name.trim(), email.trim().toLowerCase(), await bcrypt.hash(pass, 10), ['maintenance', 'admin', 'staff', 'student'].includes(role) ? role : 'maintenance', (block || '').toUpperCase() || null, phone || null]); res.json({ ok: true }); }
  catch { res.status(409).json({ error: 'Email already exists' }); }
}));
admin.patch('/users/:id/toggle', h(async (req, res) => { if (+req.params.id !== req.user.id) await db.query('UPDATE users SET active=1-active WHERE id=?', [req.params.id]); res.json({ ok: true }); }));
admin.delete('/users/:id', h(async (req, res) => { if (+req.params.id !== req.user.id) await db.query('DELETE FROM users WHERE id=?', [req.params.id]); res.json({ ok: true }); }));
admin.get('/rounds', h(async (req, res) => res.json((await db.query('SELECT c.*,r.name rname,u.name uname FROM room_checks c JOIN rooms r ON r.id=c.room_id JOIN users u ON u.id=c.staff_id ORDER BY c.id DESC LIMIT 100'))[0])));
admin.get('/maintenance', h(async (req, res) => res.json((await db.query("SELECT id,name FROM users WHERE role='maintenance' AND active=1"))[0])));
app.use('/api/admin', admin);

// ---------- errors + optional production hosting of the React build ----------
const dist = path.join(__dirname, '../client/dist');
if (fs.existsSync(dist)) { app.use(express.static(dist)); app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html'))); }
app.use((err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Photo must be under 5 MB' });
  console.error(err); res.status(500).json({ error: 'Server error' });
});
app.listen(process.env.PORT || 5000, () => console.log('SmartFix API running on port ' + (process.env.PORT || 5000)));
