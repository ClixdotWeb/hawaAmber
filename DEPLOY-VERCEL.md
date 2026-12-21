# Deploying HAWA AMBER on Vercel with the existing Coolify PostgreSQL

The store keeps using the **existing Coolify PostgreSQL database**. No data is moved or replaced.

## Why the build failed

Inside Coolify, the app and the database talk over a private Docker network. There the database is called
`usapvgvxrqozrs6p0lcaifzu:5432`, the container's service name. Vercel runs on the public internet and
can't see that private network, so the name doesn't resolve (`P1001` / `ENOTFOUND`).
The local `.env` holds that internal address, so **don't copy `DATABASE_URL` from `.env` into Vercel.**

`scripts/vercel-build.js` now checks the following before running migrations:

| Check | What happens if it fails |
|---|---|
| `DATABASE_URL` / `JWT_SECRET` present | build stops and names the missing variables |
| Host is not a private or Docker name (no dot, `10.x`, `172.16–31.x`, `192.168.x`, `*.internal` …) | build stops and explains the problem |
| Production URL has `sslmode=require` / `verify-ca` / `verify-full` | build stops: the password would otherwise travel unencrypted |
| TCP connection to host:port works | build stops and points to the firewall or public port |
| `prisma migrate deploy` succeeds | build stops; the previous deployment stays live (migrations are never skipped) |

Logs show only the host, port and TLS mode, never the password or the full connection string.

## Choose an architecture

Vercel's fixed outgoing IPs ("Static IPs") are only available on **Pro (about $100/month per project) or Enterprise**.
On Hobby, Vercel connects from changing AWS addresses, so **the database firewall can't be limited to Vercel**.

| Option | Database exposure | Cost | Recommendation |
|---|---|---|---|
| **A. Run the store on Coolify** (Dockerfile already in this repo) | none; the database stays private | free | **Most secure.** Vercel isn't needed. |
| **B. Vercel Pro + Static IPs** | public port, firewall allows only Vercel's static IPs, SSL | ~$100/mo + Pro | Secure, if you must use Vercel |
| **C. Vercel Hobby + public port with SSL** | public port open to the internet, SSL and a strong password | free | Works, but the port is reachable by anyone. Accept this risk knowingly. |

### Option A: deploy on Coolify (recommended)
1. Coolify → Project → **+ New → Application → GitHub** → `mmuhbina/hawaamber`, branch `main`, **Build Pack: Dockerfile**.
2. Environment variables: `DATABASE_URL` = the **internal** URL from the Coolify Postgres page (the current `.env` value is right here),
   `JWT_SECRET`, `NEXT_PUBLIC_SITE_URL`, `CLOUDINARY_*`, plus `RAZORPAY_*` / `SMTP_*` if used.
3. Ports exposed: `3000`. Add your domain. Deploy. `scripts/start-server.js` applies migrations on start.
4. "Make it publicly available" stays **off** for Postgres.

### Options B and C: keep Vercel
1. **Coolify → PostgreSQL → General**
   - **Enable SSL**. Coolify generates a certificate, and the database must be running to enable it.
   - **Make it publicly available** → on; **Public Port** e.g. `5433`. Save and restart.
   - Use a **long random password** (24+ characters). Ideally create a separate database user for the app that isn't the superuser.
2. **Server firewall** (VPS provider firewall and/or `ufw`):
   - Option B: allow TCP `5433` **only** from the Static IPs shown in Vercel → Settings → Connectivity.
   - Option C: allow TCP `5433`. Keep every other database port closed.
3. **Vercel → Settings → Environment Variables (Production)**: see the list below. Then **Deployments → ⋯ → Redeploy**.
4. The build log should show: `Database reachable at <host>:5433 (TLS: require)`.

## Vercel environment variables

| Name | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | **yes** | Public connection string: `postgresql://USER:PASSWORD@<public IP or domain>:<public port>/hawaamber_db?schema=public&sslmode=require&sslaccept=accept_invalid_certs`. Use `sslaccept=accept_invalid_certs` with Coolify's self-signed certificate: traffic is encrypted, but the certificate isn't verified. |
| `DIRECT_URL` | no | Only for a pooled `DATABASE_URL` (PgBouncer). Coolify Postgres isn't pooled, so **leave it unset**. |
| `JWT_SECRET` | **yes** | Signs login sessions, at least 32 random characters. Changing it signs everyone out. |
| `NEXT_PUBLIC_SITE_URL` | **yes** | Live URL without a trailing slash, used in e-mails, the sitemap and SEO. Not `localhost`. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER` | for image uploads | Admin image uploads. Without them, images are stored in the database. |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | for online payments | Without them, checkout offers Cash on Delivery only. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `ADMIN_NOTIFY_EMAIL` | for e-mail | Order confirmations, password reset and new-order alerts. |
| ~~`SHADOW_DATABASE_URL`~~ | **remove** | Not used by this project (only `prisma migrate dev` uses it locally). |

`ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` are only for `npm run admin:create`, run from your own machine. Vercel doesn't need them.
