# Omni Admin

Operator admin panel for our products:

| Product | Status | Backend it talks to |
|---|---|---|
| **Hisabix** (voice billing app, `../bolo_bill`) | ✅ Live | Hisabix Supabase → edge function `admin` |
| **ERP-Ecom** (`../erp-ecom`) | ⏳ Placeholder | ERP API operator endpoints (not built yet) |

This repo is **only the panel** (browser app). It holds no secrets and no
service keys: every action is checked on the server.

## Run

```bash
cp .env.example .env.local   # fill in the Hisabix Supabase URL + anon key
npm install
npm run dev                  # http://localhost:5174
npm run build                # static files in dist/ (host on Vercel/Netlify/Render static)
```

Operator logins are not shop logins. The first owner login is in
`~/BoloBill-keys/admin-panel-login.txt` (on the developer machine only).

## What it can do (Hisabix)

- Overview: shop count, expiring/expired, blocked, voice usage today / 30 days
- Shops list: search, filter, licence state, devices used / allowed, last seen, voice usage
- New shop: shop + owner login + licence in one step (password generated and shown once)
- Shop page: extend licence (+1/3/6/12 months) or set a date and device limit; block / unblock with a
  reason shown in the app; edit details; reset an owner/salesman password; disable a user;
  remove a device to free its slot; voice usage chart; history
- Audit log: every change, who did it and when

### Roles (table `operators` in the Hisabix database)

| role | can |
|---|---|
| `owner` | everything |
| `support` | view everything, remove / restore devices |

Add an operator: create a user in Supabase Auth, then
`insert into operators (user_id, full_name, role) values ('<user id>', 'Name', 'support');`

## How it works

```
Omni Admin (this repo, browser)
   │  sign in with Supabase Auth (operator account)
   ▼
bolo_bill/supabase/functions/admin   ← checks the caller is an active operator,
   │                                    runs the action, writes admin_audit
   ▼
Hisabix Postgres: shops (licence_expires_at, max_devices, status), profiles, licence_devices,
                  operators, admin_audit, usage_events
   ▲
Hisabix app → `licence` function on start / when online: blocked or expired shops stop new bills
```

The server side lives in the `bolo_bill` repo:
`supabase/migrations/20261215000000_admin_panel.sql` and `supabase/functions/admin/`.

## Code layout

```
src/
  auth/             login + operator session
  components/       Layout (sidebar), ui (Button, Card, Badge, Modal…)
  pages/            Overview, Audit log
  products/
    hisabix/        api.ts (calls the `admin` function) + Shops, Shop detail, New shop
    erp/            placeholder until the ERP operator API exists
```

Each product has its own folder and its own `api.ts`, so adding ERP does not touch Hisabix.

## Roadmap

1. **Now:** Hisabix fully managed from here.
2. **ERP backend:** add an operator module to `erp-ecom/apps/api` (operator accounts separate from
   workspace users, list workspaces, change plan, suspend, audit) and a `hisabix` feature key in the plans.
3. **Connect:** `products/erp/api.ts` + pages; ERP subscriptions that include Hisabix push the licence
   to the Hisabix `admin` function, so one subscription controls both. Operator login moves to the ERP API.
