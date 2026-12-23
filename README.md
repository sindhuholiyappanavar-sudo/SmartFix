# SmartFix (React + Node.js + MySQL)

QR-based cleaning tickets: students and staff scan a room QR, upload a photo, the ticket is auto-assigned to
maintenance staff, who do regular room rounds. The admin manages everything.

## Stack
- Frontend: React 18, React Router, Vite, html5-qrcode (scanner), qrcode.react (QR generator)
- Backend: Node.js, Express, mysql2, JWT, bcryptjs, multer (photo upload)
- Database: MySQL (`database.sql`)

## Setup
1. Import the database: `mysql -u root -p < database.sql` (or phpMyAdmin > Import)
2. Backend:
   ```
   cd server
   cp .env.example .env      # set DB_PASS and JWT_SECRET
   npm install
   npm start                 # http://localhost:5000
   ```
3. Frontend (second terminal):
   ```
   cd client
   npm install
   npm run dev               # http://localhost:5173
   ```
4. Production: `cd client && npm run build`, then `npm start` in `server` also serves the built app.

## Demo logins (password for all: `password`, change before real use)
- Admin: admin@smartfix.test
- Maintenance: ravi@smartfix.test (Block A), meena@smartfix.test (Block B)
- Student: student@smartfix.test

## Flow
1. Admin > Rooms and QR: add rooms and print each QR (it links to `/raise/<room code>`).
2. Student/Staff scans the QR, logs in, adds a photo and details, and submits.
3. Auto-assign picks a maintenance person in the same block first, then the one with the fewest open jobs.
   Unassigned tickets are retried every 60 seconds.
4. Maintenance: Start cleaning, then Mark resolved with an after-photo. The dashboard refreshes every 30 seconds.
   "Regular rounds" logs room checks and creates a ticket if a room needs cleaning.
5. Admin: stats, reassign, change status, rooms, users, rounds log.

## API summary
| Area | Endpoints |
|---|---|
| Auth | POST /api/auth/register, POST /api/auth/login |
| Public | GET /api/stats, GET /api/rooms, GET /api/rooms/:code |
| Tickets | POST /api/tickets (multipart), GET /api/tickets/mine |
| Maintenance | GET /api/staff/tickets, POST /api/staff/tickets/:id/start, POST /api/staff/tickets/:id/resolve, GET/POST /api/staff/rounds |
| Admin | /api/admin/overview, /tickets, /rooms, /users, /rounds, /maintenance |

Note: the camera scanner needs HTTPS or localhost. On a phone, scan with the normal camera app, which opens the QR link.
