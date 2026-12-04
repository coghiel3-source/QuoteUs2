---
name: Self-hosting off Replit (Hostinger / WHC etc.)
description: What works vs breaks when QuoteUs runs on third-party hosting without Replit, and the env/config needed.
---

# Self-hosting QuoteUs off Replit

No Replit subscription is needed to run the app on a third-party server. The core
(site, quote forms, CRM, email/SMTP configured from DB, email + Google auth,
Postgres via DATABASE_URL) runs anywhere. The app does NOT crash without Replit
services — failures are isolated to specific request handlers.

## Runs anywhere
- File uploads use multer disk storage under client/public/uploads, served by
  express.static("/uploads"). Binders, hero images, rep/broker docs, ad images all
  work on any host.
- Auth (email + Google OAuth) works; Google callback URL is derived from APP_BASE_URL.

## Needs own credentials set on the host
- Stripe: the Replit Connector path (sidecar token via REPLIT_CONNECTORS_HOSTNAME)
  only works while running on Replit. Off-Replit set STRIPE_SECRET_KEY +
  STRIPE_PUBLISHABLE_KEY env vars, OR save keys in DB via Admin -> Settings ->
  Connections. Credential priority: env vars > DB system_settings > Replit connector.
- Set APP_BASE_URL=https://yourdomain so Stripe webhook, Google callback, and
  checkout redirect URLs use the correct host.
- DB schema must be migrated when pulling updates (npm run db:push, or the
  specific ALTER). July 2026 additions:
  `ALTER TABLE rg_payments ADD COLUMN IF NOT EXISTS stripe_invoice_id varchar;`
  `ALTER TABLE customer_payments ADD COLUMN IF NOT EXISTS policy_number text;`
  Without stripe_invoice_id, Stripe reconciliation inserts throw and sync
  silently reports 0 (errors caught per-location). Without policy_number,
  POST /api/customer/payment throws — customer portal payments break outright.
  The Billing Central payment-allocation feature needs a new table (drizzle
  `db:push` is blocked in this repl by an unrelated interactive prompt, so create
  it directly): `CREATE TABLE IF NOT EXISTS payment_allocations (id varchar
  PRIMARY KEY DEFAULT gen_random_uuid(), payment_id varchar NOT NULL,
  payment_source varchar(20) NOT NULL DEFAULT 'customer', target_type varchar(20)
  NOT NULL, target_id varchar NOT NULL, target_label text NOT NULL, amount
  numeric(10,2) NOT NULL, note text, created_by varchar, created_at timestamp
  DEFAULT now() NOT NULL);` — match the exact columns to shared/schema.ts
  `paymentAllocations` if it drifts.
  Allocations are now source-polymorphic: `payment_id` points to either
  `customer_payments` OR `rg_payments`, disambiguated by `payment_source`
  ('customer'|'rg'). There is deliberately NO FK on `payment_id` (a customer-only
  FK can't cover both sources). If an older DB still has the FK, drop it:
  `ALTER TABLE payment_allocations DROP CONSTRAINT IF EXISTS
  payment_allocations_payment_id_fkey;` and add the column if missing:
  `ALTER TABLE payment_allocations ADD COLUMN IF NOT EXISTS payment_source
  varchar(20) NOT NULL DEFAULT 'customer';`
  **Why no FK is safe:** no payment-delete methods exist in storage, so the old
  ON DELETE CASCADE never fired anyway; integrity is enforced in
  createPaymentAllocation (row-locks the source payment, validates against its
  amount).

## Hosting decision and storage boundary
Keep quoteus.ca on the third-party hosting company; do not switch its DNS back
to Replit as a document-access fix.

**Why:** The user explicitly selected third-party hosting on 2026-09-24.
Replit cloud-backed document links were readable through the Replit deployment
but failed through the custom domain. Replit deployment metadata listing the
custom domain alone did not prove it was serving that deployment.

**How to apply:** Compare actual responses from both hosts when diagnosing
production issues. Deliver reviewed repair packages for the hosting administrator;
never imply workspace edits have changed the third-party live server. Keep
existing host data and uploads, and never restore the old export database over
the live database. Third-party document storage must use host-owned persistent
storage rather than assuming the Replit storage sidecar is available.

Production advertisement uploads must not silently fall back to release-local
storage when a durable ad folder has not been configured.

**Why:** The live advertising records survived while their uploaded artwork
disappeared. Re-uploading into another disposable container only repeats the
failure. A named folder or environment variable alone does not prove persistence.

**How to apply:** Require explicit production ad-storage configuration, explain
the missing setup to the administrator, and verify a host-owned volume survives
redeployment. Restore missing artwork only from the corresponding supplied
original or backup; keep existing destinations, targeting and schedules.

## Data location gotchas (learned July 2026)
The user confirmed on 2026-10-14 that quoteus.ca is hosted on Hostinger.
The user's Hostinger screenshot confirmed VPS hosting with Dokploy on Ubuntu
24.04 on 2026-10-18. Use the VPS overview's Manage panel button to reach Dokploy;
managed Hostinger Node.js deployment menus do not apply to this installation.

**Why:** Republishing the Replit deployment did not update the code served by
the custom domain.

**How to apply:** Use Hostinger-specific deployment guidance; do not assume
Replit publishing changes quoteus.ca or propose moving its DNS.

- The REAL leads/settings live in the production DB, not dev — always export from
  prod (executeSql environment:"production", read-only) when building a backup.
  Prod system_settings carries smtp_settings + stripe keys, so those genuinely
  migrate with a prod DB dump.
- Autoscale deployment disk is ephemeral: legacy /uploads/* files uploaded through
  the live site are WIPED by each republish and unrecoverable (they 404 on the live
  site too). Files written via persistBufferToStorage survive in the bucket under
  .private/uploads/ and can be recovered from dev (same bucket shared dev/prod).
- Hand-built SQL backups: pg_dump section dumps set search_path to '' — any
  appended INSERTs need `SET search_path TO public;` first, and sequence-reset DO
  blocks must schema-qualify table names.

**Why:** the user repeatedly self-hosts this app on their own server (Hostinger /
Web Hosting Canada). Knowing the exact Replit-only seams avoids re-investigating
each time and prevents promising "fully works off Replit" without the object-storage caveat.
