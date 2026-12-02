# Roomora

**Shared living, without the money awkwardness.**

A lightweight shared-expense app for flatmates, roommates and hostel students. Create a group, invite people with a code, add shared expenses, see who owes whom, and settle up.

- **Frontend:** React + Vite, JavaScript, Tailwind CSS v4, React Router, Lucide icons
- **Backend:** Node.js + Express (REST API), Zod validation, JWT in an httpOnly cookie, bcrypt
- **Database:** PostgreSQL via Prisma

## Features

| Area | What works |
|---|---|
| Auth | Sign up, log in, log out, profile (name, UPI ID). Passwords hashed with bcrypt. |
| Groups | Create flat / hostel / PG / roommates groups, join by invite code, regenerate code (owner), leave group, owner can remove members. Multiple groups per user. |
| Expenses | Add, edit, delete. Title, amount, category, date, payer, participants, equal split with live preview. Filter by category and date. |
| Balances | Per-member balance, "You owe / You are owed / You are settled up", and the minimum set of payments that settles the group. |
| Settlements | Record full or partial payments (UPI, cash, bank, other). The receiver confirms or rejects. Only confirmed payments change balances. History with statuses. |
| UPI | Save your UPI ID, copy a flatmate's UPI ID and the amount, optional "Open UPI app" link. Nothing is ever marked paid automatically. |
| Dashboard | Group total, my contribution, amount I owe, amount owed to me, recent expenses and settlements, 6-month chart. |
| Recurring bills | Rent, electricity, Internet, water, maintenance. Weekly / monthly / quarterly / yearly. Press "Add to expenses" to create the next expense (duplicate-safe). |

## Run it locally

**Prerequisites:** Node.js 20+ and PostgreSQL 14+ (or Docker).

```bash
# 1. Install everything
npm install              # root helper (concurrently)
npm run setup            # installs server + client dependencies

# 2. Database (pick one)
docker compose up -d     # starts PostgreSQL 16 with the credentials in .env.example
#   ...or create a database/user yourself and edit DATABASE_URL

# 3. Configure the server
cp server/.env.example server/.env
#   edit server/.env: set JWT_SECRET to a long random string

# 4. Create the tables
npm run db:push          # prisma db push

# 5. Start API (http://localhost:4000) and web app (http://localhost:5173)
npm run dev
```

Open http://localhost:5173, sign up, create a group, then sign up a second user in another browser or private window and join with the invite code.

Run the two apps separately if you prefer: `npm --prefix server run dev` and `npm --prefix client run dev`.

### Environment variables (`server/.env`)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Signs login cookies. Required, at least 24 characters. Never commit it. |
| `PORT` | API port (default 4000) |
| `CLIENT_ORIGIN` | Web app origin allowed by CORS (default http://localhost:5173) |

The Vite dev server proxies `/api` to `localhost:4000`, so the client needs no env file.

## Tests

```bash
npm test                              # money engine unit tests (no database needed)
npm --prefix server run dev           # in one terminal, then:
npm --prefix server run test:flow     # end-to-end API test against your database
npm --prefix client run test:smoke    # renders every page against the running API
```

The flow test walks the full journey: register, create group, join, add an expense, check balances, record a settlement, confirm it, verify the balance changed, plus permission checks and duplicate-bill protection. It creates its own throwaway users and a group.

## How the money works

- All amounts are **integer paise**. There is no floating-point arithmetic on money.
- Equal splits use largest-remainder allocation, so shares always add up exactly to the expense (₹100 among 3 = 33.34 + 33.33 + 33.33).
- Balances are **computed from expenses and confirmed settlements on every read**, never stored, so edits and deletes can't leave stale totals.
- `net = paid − your share + confirmed payments you sent − confirmed payments you received`. Net balances across a group always sum to zero.
- "Who pays whom" matches the biggest debtor with the biggest creditor until everyone is settled, which minimises the number of payments.
- A payment becomes **Reported** when the payer records it and only counts once the receiver clicks **Confirm**.

The logic lives in `server/src/lib/money.js` and is covered by `server/tests/money.test.js`.

## Project layout

```
server/  prisma/schema.prisma   data model
         src/lib/money.js       split + balance + settlement engine
         src/routes/            auth, groups, expenses, settlements, bills, summary
         tests/                 unit tests + end-to-end flow
client/  src/pages/             one file per screen
         src/components/        UI kit, layouts, expense form
```

## Security notes

- Every group endpoint checks active membership. Non-members get a 404, so group IDs can't be probed.
- Only the person who added an expense (or the group owner) can edit or delete it.
- Only the receiver can confirm or reject a payment, and only the payer can cancel one. State changes are guarded so double-clicks can't apply twice.
- Inputs are validated with Zod on the server. Passwords are bcrypt-hashed. Cookies are httpOnly and `secure` in production.
- Login and signup are rate limited per IP (in memory).
- No UPI PINs or bank credentials are collected or stored.

## Deploying

Serve the API anywhere Node runs (Render, Railway, Fly.io, a VPS) with `NODE_ENV=production`, a managed PostgreSQL `DATABASE_URL`, a strong `JWT_SECRET` and `CLIENT_ORIGIN` set to your site. Build the client with `npm --prefix client run build` and host `client/dist` behind the same domain as the API (or add a reverse proxy for `/api`) so the login cookie stays first-party. Run `npx prisma db push` (or adopt `prisma migrate`) against the production database.

## Known limitations

- Expenses are split **equally** in the UI. The API also supports exact amounts, percentages and shares (`splitType`), but there is no screen for them yet.
- No password reset, email verification, Google login, receipts, notifications or activity history.
- Recurring bills are added manually with a button; nothing runs on a schedule.
- Members are never hard-deleted. Leaving or removal requires a zero balance.
- The login rate limiter is per-process memory; use a shared store if you run several API instances.
- Tested with automated API and render tests. It has **not** been checked by hand in a real browser or on a physical phone, so expect a few visual rough edges.


## Maintenance fixes (December 2026)

- Fixed the expense split Paid/Pending action to call the API client correctly, use the current group ID, refresh the expense list, prevent duplicate in-flight updates, and show success/error feedback.
- Updated the UI smoke test to return a failing exit code when a route assertion or console error fails (previously it always exited successfully).
- Added root convenience scripts: `npm run build`, `npm run test:ui`, and `npm run test:flow`.

Verification note: backend unit tests pass (8/8). Full frontend build and database-backed end-to-end tests still require installing dependencies and configuring/running PostgreSQL; they have not been represented as passed.
