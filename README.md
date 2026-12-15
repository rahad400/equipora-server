# Equipora Server

Backend API for **Equipora**, an equipment rental platform where equipment
owners list equipment for rent, customers browse/book/pay online, and admins
approve listings and monitor the platform.

- **Live API:** https://equipora-server-inky.vercel.app
- **Health check:** `GET /` → `{ success: true, message: "Equipora server is running." }`

## Key features

- Public equipment listing with server-side search (name, location, category,
  brand, model), filters (category, availability, rental type, price range),
  sorting, and optional pagination
- Equipment approval flow: new owner listings start as `pending`; only
  `approved` equipment is public (legacy listings without a status stay visible)
- JWT authentication verified against the Better Auth JWKS, with role
  middlewares: `verifyToken`, `verifyRenter` (customer), `verifyOwner`,
  `verifyAdmin`
- Owner equipment CRUD scoped to the logged-in owner
- Booking with server-side price calculation and overlap/availability checks
  (paid bookings always hold inventory; unpaid bookings hold it for 30 minutes)
- Stripe Checkout payments: checkout session on booking, payment verification,
  optional webhook, and transaction records in the `payments` collection
- Customer favorites and rental history; owner rental list and analytics
- Admin user management (role changes), equipment approval/update/delete,
  rental monitoring, and platform analytics with monthly statistics

## Tech stack / npm packages

- `express` (v5) — HTTP API
- `mongodb` — native MongoDB driver (no ODM)
- `jose` — JWT verification against Better Auth JWKS
- `stripe` — Stripe Checkout payments
- `cors` — CORS allowlist for the frontend
- `dotenv` — environment variables

## Environment variables

Copy `.env.example` to `.env` and fill in your own values (never commit `.env`):

| Variable | Purpose |
| --- | --- |
| `PORT` | Local server port (default `8000`) |
| `MONGODB_URI` | Full MongoDB connection string (or use the three below) |
| `MONGODB_USR` / `MONGODB_PWD` / `MONGODB_HOST` | MongoDB credentials + host |
| `MONGODB_DB_NAME` | Database name (default `equipora`) |
| `BETTER_AUTH_URL` | Frontend/Better Auth URL for JWKS verification and CORS |
| `ALLOWED_ORIGINS` | Comma-separated extra CORS origins |
| `STRIPE_SECRET_KEY` | Stripe secret key (without it, checkout is disabled but bookings still save) |
| `STRIPE_WEBHOOK_SECRET` | Optional; enables `POST /payments/webhook` |
| `CLIENT_URL` | Frontend URL for Stripe success/cancel redirects (falls back to `BETTER_AUTH_URL`) |
| `STRIPE_CURRENCY` | Charge currency (default `usd`) |

## Run locally

```bash
npm install
cp .env.example .env   # then edit .env with real values
npm run dev            # node --watch index.js
# or
npm start
```

On Vercel the app is exported as a serverless handler (no `listen` call);
the database connects lazily on the first API request and is cached.

## API endpoints

All responses use `{ success, message, data }`. Protected routes need an
`Authorization: Bearer <JWT>` header; the role comes from the signed token.

### Public

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/` | Health check |
| GET | `/equipment` | Approved equipment. Query: `search`, `category`, `availability`, `rentalType`, `minPrice`, `maxPrice`, `sort` (`newest`/`oldest`/`price-asc`/`price-desc`/`name-asc`), `limit` (max 100) + `page`. Without `limit`, all matches are returned. Response also includes `total`, `page`, `limit`. |
| GET | `/equipment/:id` | Approved equipment details with owner name |

### Customer (renter)

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/bookings` | Create booking; returns booking + `checkoutUrl` + `stripeConfigured` |
| GET | `/bookings/my` | My rentals, newest first |
| POST | `/bookings/:id/checkout` | Start Stripe checkout again for an unpaid booking |
| POST | `/bookings/verify-payment` | Verify Stripe session (`{ sessionId }`), confirm booking, store payment |
| POST | `/favorites` | Add favorite (`{ equipmentId }`, idempotent) |
| GET | `/favorites` | My favorite equipment |
| DELETE | `/favorites/:equipmentId` | Remove favorite |

### Owner

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/owner/create/equipment` | Create equipment (status `pending`) |
| GET | `/owner/create/equipment/my-equipment` | My equipment (`search`, `category`, `availability`, `sort`) |
| GET | `/owner/create/equipment/my-equipment/:id` | My equipment details |
| PUT | `/owner/create/equipment/:id` | Update my equipment |
| DELETE | `/owner/create/equipment/:id` | Delete my equipment |
| GET | `/bookings/owner` | Rentals of my equipment |
| GET | `/owner/analytics` | Totals, earnings, monthly earnings (last 6 months) |

### Admin

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/admin/users` | All users (safe fields only) |
| PATCH | `/admin/users/:id/role` | Change role (`customer`/`owner`/`admin`; not your own) |
| GET | `/admin/equipment` | All equipment incl. pending/rejected |
| PATCH | `/admin/equipment/:id/status` | Approve/reject (`pending`/`approved`/`rejected`) |
| PUT | `/admin/equipment/:id` | Update equipment (same fields as owner + status) |
| DELETE | `/admin/equipment/:id` | Delete equipment |
| GET | `/admin/rentals` | All bookings, newest first |
| GET | `/admin/analytics` | Platform totals, revenue, monthly bookings (last 6 months) |

### Payments

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/payments/webhook` | Stripe webhook (raw body, signature verified when `STRIPE_WEBHOOK_SECRET` is set) |

## Notes

- Revenue/earnings count **paid** bookings only. A "completed rental" is a
  paid booking with status `confirmed` or `completed`.
- Role changes apply the next time the user logs in / refreshes their token,
  because the role is read from the JWT.
