# Lumen Photography Website

Full-stack booking website and client/admin portal for Lumen Photography.

## Features
- Public website with packages and booking form
- Client portal for booking status and gallery access
- Admin dashboard for approvals, invoices, and uploads
- Postgres-backed storage

## Tech Stack
- Node.js + Express
- PostgreSQL
- Vanilla HTML/CSS/JS (served from `public/`)

## Local Setup
1) Install dependencies
```
npm install
```

2) Create `.env` from the example and fill in values
```
copy .env.example .env
```

3) Initialize the database (creates tables)
```
npm run db:init
```

4) Start the server
```
npm start
```

App runs at `http://localhost:3000`.

## Environment Variables
See `.env.example` for the full list. Required minimum:
- `DATABASE_URL`
- `JWT_SECRET`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`

Optional but recommended:
- Email: `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`
- SMS/WhatsApp: `TWILIO_*`
- Payments: `PESAPAL_*`

## Admin Access
Open `http://localhost:3000/admin.html` (or `https://your-domain.com/admin.html`).

Admin login uses `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
The first run creates the admin user if it does not exist.

## Uploads
Uploads are stored under `uploads/` (not committed to git).
For hosting, you must use **persistent storage** or move uploads to object storage.

## Deploy Notes (Render)
- Use a **Web Service** (not a Static Site).
- Attach a **Persistent Disk** mounted at `uploads/`.
- Create **Postgres** and set `DATABASE_URL` in the service.

## Scripts
- `npm start` — start server
- `npm run dev` — start with nodemon
- `npm run db:init` — initialize database schema
