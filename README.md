# Pizza Palace: Full-Stack Pizza Ordering & Inventory Platform

React (Vite) + Node/Express + MongoDB + Razorpay (test mode).

## Quick start

Prerequisites: Node 18+, MongoDB running locally (or an Atlas URI), a Razorpay account in **Test Mode**.

```bash
# 1. API
cd server
cp .env.example .env      # then fill in the values (see below)
npm install
npm run dev               # http://localhost:5000

# 2. Client (new terminal)
cd client
npm install
npm run dev               # http://localhost:5173 (proxies /api to :5000)
```

On first boot the server creates the admin account (from `ADMIN_EMAIL` / `ADMIN_PASSWORD`) and seeds
5 bases, 5 sauces, 4 cheeses, 8 vegetables and 4 ready-made pizzas.

### Environment (`server/.env`)

| Variable | Purpose |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Long random string for signing tokens |
| `CLIENT_URL` | Frontend origin (used in email links and CORS) |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Admin account created on boot; also the address that receives low-stock alerts |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Test-mode keys from Razorpay Dashboard > Settings > API Keys |
| `SMTP_*`, `MAIL_FROM` | Email delivery. Leave `SMTP_HOST` empty to print emails to the server console |
| `STOCK_CHECK_CRON` | node-cron schedule for the stock check (default every 5 min) |

SMTP tip: for Gmail use `smtp.gmail.com`, port 587 and an App Password.

## Try it end to end

1. Open `http://localhost:5173/register`, sign up. With no SMTP configured, copy the verification link from the server console.
2. Log in, order a pizza or use **Build your own** (base > sauce > cheese > veggies), review the summary, click **Pay**.
3. In the Razorpay test popup pick any method and click **Success**. The order appears on the dashboard as *Order Received*.
4. In another browser, open `http://localhost:5173/admin/login` and sign in with the admin credentials.
   - **Orders**: set *In Kitchen* / *Sent to Delivery*. The user's dashboard updates within 5 seconds (polling).
   - **Inventory**: stock dropped automatically; use +/-10 or type an exact value, and change each item's alert threshold.
5. Set a base's threshold above its stock (e.g. 200) and click **Run low-stock check now** (or wait for the cron). An email arrives at `ADMIN_EMAIL`.

## How the requirements are met

| Requirement | Implementation |
|---|---|
| Registration + email verification | `POST /api/auth/register` emails a single-use, 24h link; login is blocked until verified. Only the SHA-256 hash of the token is stored |
| JWT login | 7-day JWT; `auth` middleware loads the user and `requireRole` guards routes |
| Forgot password | `POST /api/auth/forgot-password` emails a 1h reset link; identical response whether or not the email exists |
| Separate admin login | Admins can't be created via registration (role is forced to `user`). Admin signs in at `/admin/login` -> `POST /api/auth/admin/login`, which only matches `role: admin`; the user login endpoint only matches `role: user` |
| Pizza varieties dashboard | `GET /api/menu` (with in-stock flags) |
| Custom builder | 4-step flow; options come from inventory; veggies are multi-select; out-of-stock options are disabled |
| Order summary | Cart page with quantities and total before payment |
| Razorpay | Server creates the order (prices computed server-side from the DB, never trusted from the client), checkout popup in the browser, then the HMAC signature is verified on the server before the order is confirmed |
| Live order status | Dashboard polls `/api/orders/mine` every 5s; admin panel polls `/api/admin/orders` |
| Auto stock decrement | After verified payment, each ingredient is decremented with an atomic `quantity >= needed` guard; if anything runs out mid-flight, earlier decrements are rolled back and the order is cancelled |
| Manual stock update | `PATCH /api/admin/inventory/:id` (`quantity`, `delta`, `threshold`, `price`) |
| Low-stock email | `node-cron` job (`server/src/jobs/stockAlert.js`). One email per low-stock episode (the `alerted` flag resets when restocked), per-item configurable threshold |

## API overview

```
POST /api/auth/register | verify-email | resend-verification | login | admin/login | forgot-password | reset-password
GET  /api/auth/me
GET  /api/menu                                  (user)
POST /api/payments/create-order | verify        (user)
GET  /api/orders/mine                           (user)
GET/POST /api/admin/inventory                   (admin)
PATCH /api/admin/inventory/:id                  (admin)
POST /api/admin/inventory/check-now             (admin)
GET  /api/admin/orders                          (admin)
PATCH /api/admin/orders/:id/status              (admin)
```

## Production notes

- Set a strong `JWT_SECRET`, change the admin password, use HTTPS, and restrict `CLIENT_URL`.
- `npm run build` in `client/` produces static files; serve them from any static host and route `/api` to the server.
- Orders that are cancelled because stock ran out after payment are flagged with a note so they can be refunded from the Razorpay dashboard (an automatic refund call is a good next step).
- For instant status updates instead of 5s polling, swap the polling hooks for Socket.IO.
