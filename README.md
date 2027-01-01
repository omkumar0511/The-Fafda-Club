# The Fafda Club

A full-stack web app for a Gujarati farsan counter serving the complete fafda plate: hand-stretched besan fafda, warm jalebi, kadhi chutney, papaya sambharo, and fried marcha. Visitors explore the interactive platter, check the shop rate board, build a plate, and pre-order for morning pickup (cash or UPI at the counter). The owner manages orders, kitchen prep totals per slot, dish prices/availability, pickup slot capacities, and customer messages from `/admin`.

## Stack

- **Frontend (`/client`):** React, Vite, React Router, JavaScript (no TypeScript), CSS custom properties
- **Backend (`/server`):** Node.js (ES modules), Express, MongoDB + Mongoose, `helmet`, `cors`, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `express-rate-limit`
- **Reference landing section (`/reference`):** Original animated SVG platter preserved and reused in `/client/src`

## Project Structure

```text
/client     React + Vite app (public pages, cart, pickup checkout, /admin dashboard)
/server     Express + Mongoose API, seed script, admin creation script
/reference  Original reference landing component (kept unchanged)
PROJECT.md  Project brief, dish facts, design direction, and rules
.env.example Environment variable template
```

## Local Setup

### Prerequisites
- Node.js 18+ (tested with Node 24)
- MongoDB running locally (default `mongodb://127.0.0.1:27017/the-fafda-club`) or a MongoDB Atlas connection string

### 1. Install dependencies
```powershell
npm run install:all
```

### 2. Configure environment
Copy [.env.example](.env.example) to `.env` in the repository root and fill in values:
```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/the-fafda-club
NODE_ENV=development
JWT_SECRET=replace-with-a-long-random-secret
ADMIN_COOKIE_NAME=fc_admin_token
CSRF_COOKIE_NAME=fc_csrf
```

### 3. Seed dishes and default slot capacity
```powershell
npm --prefix server run seed
```
This idempotently loads the five dishes from `client/src/fafdaData.js` (leaving `pricePaise: null` and `unit: ""` so no prices are invented) and creates a configurable `default` pickup slot template (`Asia/Kolkata`). Re-running it creates no duplicates and will not overwrite owner-edited prices or slot capacities.

### 4. Create the first admin account
There is no public sign-up route. Create an admin from the server script:
```powershell
npm --prefix server run create-admin -- --email "owner@example.com" --password "your-strong-password" --name "Owner"
```
(You can also pass `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `ADMIN_NAME` via `.env`.)

### 5. Run client and server together
```powershell
npm run dev
```
- Client: `http://localhost:5173` (proxies `/api` to port `5000`)
- API: `http://localhost:5000` (`/api/health`)
- Owner dashboard: `http://localhost:5173/admin`

### Other useful scripts
- `npm run dev:client` — run only the Vite dev server (useful to verify offline fallback on `/` and `/menu`)
- `npm run dev:server` — run only the Express API (`node --watch src/index.js`)
- `npm run build` — build the production React bundle into `client/dist`

## API Overview

| Method | Endpoint | Auth | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server & DB health check |
| `GET` | `/api/dishes` | Public | List seeded dishes sorted by `order` |
| `GET` | `/api/dishes/:slug` | Public | Fetch single dish by slug |
| `POST` | `/api/messages` | Public | Contact form submission (validated, rate-limited: 5 / 15 min) |
| `GET` | `/api/slots?date=YYYY-MM-DD` | Public | Pickup slot availability in `Asia/Kolkata` |
| `POST` | `/api/orders` | Public | Create pickup order; server prices from DB & atomically reserves slot |
| `GET` | `/api/orders/:orderNumber` | Public | Retrieve confirmation slip by random order number |
| `POST` | `/api/admin/auth/login` | Public | Rate-limited (10 / 15 min); sets `httpOnly` JWT cookie + CSRF cookie |
| `POST` | `/api/admin/auth/logout` | Admin + CSRF | Clears auth and CSRF cookies |
| `GET` | `/api/admin/auth/me` | Admin | Current signed-in admin & CSRF token |
| `GET` | `/api/admin/auth/csrf` | Admin | Retrieve/issue CSRF token |
| `GET` | `/api/admin/orders` | Admin | Filter orders by IST date, slot, status + kitchen prep totals per slot |
| `PATCH` | `/api/admin/orders/:orderNumber/status` | Admin + CSRF | Update status (`new`, `preparing`, `ready`, `collected`, `cancelled`); releases/re-reserves slot on cancel/reopen |
| `GET` | `/api/admin/dishes` | Admin | List dishes for editing |
| `PATCH` | `/api/admin/dishes/:slug` | Admin + CSRF | Update `unit`, `pricePaise`, and `available` |
| `GET` | `/api/admin/slots` | Admin | View default or date-specific slot capacity & booked counts |
| `PUT` | `/api/admin/slots/:dateKey` | Admin + CSRF | Save `default` or `YYYY-MM-DD` override (e.g. Dussehra morning) |
| `DELETE` | `/api/admin/slots/:dateKey` | Admin + CSRF | Remove a date override |
| `GET` | `/api/admin/messages` | Admin | List customer messages |
| `DELETE` | `/api/admin/messages/:id` | Admin + CSRF | Delete a message |

## Security Notes

- `helmet()` sets secure HTTP response headers and disables `x-powered-by`.
- CORS only echoes origins listed in `CLIENT_ORIGIN` (supports a comma-separated allowlist).
- Admin auth uses `bcryptjs` password hashes and JWTs stored in `httpOnly`, `SameSite=Lax` (`Secure` in production) cookies.
- All state-changing `/api/admin/*` requests enforce Origin/Referer verification plus a double-submit CSRF token (`X-CSRF-Token` matched against `fc_csrf` using `crypto.timingSafeEqual`).
- Checkout recalculates every total strictly from MongoDB `Dish.pricePaise`, rejects unavailable or unpriced items, and reserves slots with a single-document atomic conditional `findOneAndUpdate` to prevent double-booking on concurrent orders.
- Rate limits apply to `POST /api/messages`, `POST /api/orders`, and `POST /api/admin/auth/login`.

## Deployment (MongoDB Atlas + Node Host)

### 1. Database — MongoDB Atlas
1. Create a free/paid cluster on MongoDB Atlas.
2. Create a database user with a strong password (read/write access to the app database).
3. Under **Network Access**, allow your Node host's outbound IP (or configure VPC peering / allowlist per your host's docs).
4. Copy the connection string (`mongodb+srv://...`) and include the database name (e.g. `/the-fafda-club`).

### 2. Backend — Node Host (Render, Railway, Fly.io, etc.)
1. Point the service to the repo with root/working directory `server` (or run `npm --prefix server start` from root).
2. Install command: `npm --prefix server install` (or `npm install` inside `/server`).
3. Start command: `npm start` (inside `/server`).
4. Set environment variables on the host:
   - `NODE_ENV=production`
   - `PORT` (usually provided automatically by the host)
   - `MONGODB_URI=<your Atlas SRV connection string>`
   - `CLIENT_ORIGIN=https://<your-frontend-domain>` (no trailing slash)
   - `JWT_SECRET=<at least 32 random characters>`
   - `ADMIN_COOKIE_NAME=fc_admin_token`
   - `CSRF_COOKIE_NAME=fc_csrf`
5. Once deployed, run these **one-time commands** against your Atlas URI (from your host shell or locally with `MONGODB_URI` pointing at Atlas):
   ```bash
   npm --prefix server run seed
   npm --prefix server run create-admin -- --email "owner@yourdomain.com" --password "strong-unique-password" --name "Owner"
   ```
   *(Important: if you host the frontend and backend on **different domains**, note that `httpOnly` `SameSite=Lax` cookies require same-site HTTPS deployment—either put `/api` behind a reverse proxy on the same domain as the frontend, e.g. `yourdomain.com` + `yourdomain.com/api`, or update cookie `sameSite` to `"none"` with HTTPS.)*

### 3. Frontend — Static Host (Cloudflare Pages, Netlify, Vercel, or Nginx)
1. Build command: `npm --prefix client run build`
2. Publish directory: `client/dist`
3. Configure SPA fallback so unknown routes serve `index.html` (preserving React Router routes including `/menu`, `/admin`, and the in-app 404 page).
4. Proxy `/api/*` requests to your Node backend URL on the same origin (recommended so auth/CSRF cookies work seamlessly under `SameSite=Lax`).
5. Update `og:image` in `client/index.html` to an absolute `https://yourdomain.com/og-preview.png` URL and add `og:url` / `<link rel="canonical">`.

## Pre-Launch Placeholder Checklist

Replace every placeholder below before going live:
- Dish prices & units/portions (via `/admin` → **Menu & Prices**, currently `pricePaise: null` / `[Price TBD]`)
- `Masala Chai` (if sold online for pickup, add it to the MongoDB `Dish` collection; currently shown on `/menu` from static `siteData.js` as `[Price TBD]`)
- Sample counter details in `client/src/siteInfo.js` (address, opening hours, phone, email placeholder, and map label) and replace the dashed map placeholder in `client/src/pages/VisitPage.jsx`
- Pickup slot times & capacities (via `/admin` → **Slot Capacity**, including any Dussehra morning override)
- Production `.env` secrets (`JWT_SECRET`, `MONGODB_URI`, `CLIENT_ORIGIN`) and real owner admin account
- Absolute domain URLs for `og:image` / `og:url` / `twitter:image` in `client/index.html`
- Review the minor wording difference in the untouched reference `client/src/fafdaData.js` (`kadhi` colour `#d9b310`, `sambharo` mentioning `"curry leaves, turmeric"`) if you want it strictly aligned with `PROJECT.md`
- Decide whether to remove the old untracked root `index.html` Bootstrap prototype and legacy `README.m` file
