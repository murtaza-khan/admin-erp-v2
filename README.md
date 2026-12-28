# Omni Admin

Operator admin panel for our products:

| Product | Status | Backend it talks to |
|---|---|---|
| **Hisabix** (voice billing app, `../bolo_bill`) | ✅ Live | Hisabix Supabase → edge function `admin` |
| **ERP-Ecom** (`../erp-ecom`) | ✅ Built | ERP API → `/api/operator/*` (module `operator`) |

This repo is **only the panel** (browser app). It holds no secrets and no
service keys: every action is checked on the server.

## Run

```bash
cp .env.example .env.local   # Hisabix Supabase URL + anon key, and VITE_ERP_API_URL
npm install
npm run dev                  # http://localhost:5174
npm run build                # static files in dist/ (host on Vercel/Netlify/Render static)
```

Operator logins are not shop or workspace logins. The first Hisabix owner login is in
`~/BoloBill-keys/admin-panel-login.txt` (on the developer machine only).

**One form, two products.** The login form signs in to Hisabix (Supabase) and to the ERP API
with the same email and password, in parallel. You get whichever succeeds; the sidebar shows
`Hisabix · owner` / `ERP · off` etc. A product you are not signed in to shows a "Connect" form on its
pages, so the two accounts may have different passwords. Sign out ends both.

**ERP needs CORS:** add the panel's origin (`http://localhost:5174`, and the hosted URL later) to
`CORS_ORIGINS` in `erp-ecom/apps/api/.env`, or the browser blocks every ERP call.

## Hosting (Vercel)

Vercel project from this repo, production branch `develop`, framework Vite (build `npm run build`,
output `dist`). `vercel.json` sends every route to `index.html` so page reloads work.
Environment variables: `VITE_HISABIX_SUPABASE_URL`, `VITE_HISABIX_SUPABASE_ANON_KEY` (public anon key,
never the service_role key) and `VITE_ERP_API_URL`. After the first deploy, add the panel's URL to the
ERP API's `CORS_ORIGINS`.

## What it can do (Hisabix)

- Overview: shop count, expiring/expired, blocked, voice usage today / 30 days
- Shops list: search, filter, licence state, devices used / allowed, last seen, voice usage
- New shop: shop + owner login + licence in one step (password generated and shown once)
- Shop page: extend licence (+1/3/6/12 months) or set a date and device limit; block / unblock with a
  reason shown in the app; edit details; reset an owner/salesman password; disable a user;
  remove a device to free its slot; voice usage chart; history
- Audit log: every change, who did it and when

## What it can do (ERP-Ecom)

- ERP overview: workspaces (active / suspended / new in 30 days), count per plan, licences expiring /
  in grace / expired, pending upgrade requests, workspaces whose plan includes Hisabix
- Workspaces: search, filter by status and plan, licence badge, owner, members
- New workspace (owner): workspace + owner login + plan + licence date; reuses an existing ERP account
  for the owner if the email already has one; generated password shown once
- Workspace page: extend licence (+1/3/6/12 months); edit plan, billing interval, subscription status,
  licence date (or no expiry); suspend with a reason / unsuspend; usage against plan limits; members with
  reset password (owner and support) and disable / enable account (owner); recent workspace activity;
  pending upgrade request approve / reject; "Create Hisabix shop" when the plan includes Hisabix
- **Hisabix follows the ERP.** A Hisabix shop linked to a workspace is blocked when the workspace is
  suspended, its subscription is inactive, or its plan has no Hisabix; otherwise it bills until the ERP
  licence date (no date = no expiry). The ERP API pushes this to Hisabix on every plan, licence or status
  change. The workspace page's Hisabix card shows what the ERP says, whether the last push worked, and a
  **Sync now** button (used once after linking a shop, and after a failed push). A shop created from a
  workspace is synced straight away. The Hisabix shop page says when its licence is decided by the ERP.
  Needs `HISABIX_SYNC_URL` and `HISABIX_SYNC_SECRET` on the ERP API (see its `.env.example`).
- Upgrade requests: workspaces ask for a plan from the ERP app; approve (optionally set the licence
  date) or reject with a note
- ERP audit log: every operator change, filterable per workspace
- Operators (owner): ERP operator accounts — create (password shown once), change role, disable,
  and **Reset two-step** for an operator who lost their phone
- **Security**: each operator turns on **two-step login** for themselves — scan the QR code with Google
  or Microsoft Authenticator, enter a code. Signing in then asks for the 6-digit code after the password
  (only for ERP; "Skip ERP" continues with Hisabix alone).
- **Billing**: invoices to workspaces and the payments you record against them (bank transfer, JazzCash,
  Easypaisa, cash, cheque…). An invoice defaults to the plan's list price, or custom lines with
  discounts; it is mailed to the owner with your payment instructions (`BILLING_PAYMENT_INSTRUCTIONS` on
  the ERP API). Recording a payment can also extend the licence, and mails a receipt. Outstanding and
  overdue totals on the Billing page; each workspace page lists its invoices.
- **Automatic emails** (from the ERP API, every minute): operators hear about each new upgrade request
  and each licence that runs out; the owner hears about the decision, gets licence warnings 7 days and
  1 day before expiry and on expiry, and one reminder per overdue invoice. A failed Hisabix push is
  retried automatically (1, 2, 4 … minutes, at most hourly) — the card shows when.

ERP operator roles: `owner` = everything; `support` = view everything and reset member passwords.
ERP operators live in the ERP database (not in Hisabix). Create the first one with the ERP API's
operator bootstrap command (see `erp-ecom/apps/api`), then add others from the Operators page.

### Hisabix roles (table `operators` in the Hisabix database)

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
    erp/            api.ts (ERP operator API + session in localStorage `omni-admin-erp`), types.ts
                    (copied from erp-ecom contracts), Overview, Workspaces, Workspace detail,
                    New workspace, Upgrade requests, Audit, Operators
```

Each product has its own folder and its own `api.ts`, so adding ERP does not touch Hisabix.

## Roadmap

1. **Done:** Hisabix fully managed from here.
2. **Done:** ERP operator API (`erp-ecom/apps/api`, module `operator`) and the ERP pages here.
3. **Done:** a Hisabix shop linked to a workspace follows the ERP plan and licence.
4. **Done:** automatic emails, Hisabix retries, two-step login, billing.
5. **Next:** customers see their invoices in the ERP web app; a payment gateway if one is wanted;
   move operator login to the ERP API only.
