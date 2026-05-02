# Deployment Guide

Step-by-step production deployment on Vercel + Neon + Pusher.

---

## 1. Prerequisites

You need accounts on the following services before starting:

| Service | Purpose | Free tier |
|---------|---------|-----------|
| [Vercel](https://vercel.com) | Hosting | Yes |
| [Neon](https://neon.tech) | Serverless PostgreSQL | Yes (0.5 GB) |
| [Pusher](https://pusher.com) | Realtime WebSockets | Yes (200k messages/day) |
| [GitHub](https://github.com/settings/developers) | OAuth provider | Yes |
| [GitLab](https://gitlab.com/-/user_settings/applications) | OAuth provider | Yes |

---

## 2. Environment Variables

All variables must be set in Vercel (or your `.env` for local development).

### Database

```
DATABASE_URL
```
The full Neon connection string including `?sslmode=require`. Used by Prisma at runtime for all queries. Get this from the Neon dashboard under **Connection Details → Pooled connection**.

```
DIRECT_URL
```
The direct (non-pooled) Neon connection string. Used by Prisma Migrate for schema migrations, which cannot run through the connection pooler. Get this from Neon under **Connection Details → Direct connection**.

> **Note:** With Prisma 7, the connection URL is configured in `prisma.config.ts` (not `schema.prisma`). The `DATABASE_URL` env var is loaded at CLI time via `dotenv/config` in `prisma.config.ts`.

### Auth.js

```
AUTH_SECRET
```
A random 32-byte base64 string used to sign and encrypt JWTs. Generate with:
```bash
openssl rand -base64 32
```
Keep this secret. Rotating it invalidates all existing sessions.

### GitHub OAuth

```
AUTH_GITHUB_ID
AUTH_GITHUB_SECRET
```
Client ID and secret from your GitHub OAuth App. See §4 for setup instructions.

### GitLab OAuth

```
AUTH_GITLAB_ID
AUTH_GITLAB_SECRET
```
Application ID and secret from your GitLab OAuth application. See §4 for setup instructions.

### Pusher

```
PUSHER_APP_ID      # Server-side only — the numeric app ID
PUSHER_KEY         # Server-side — the app key
PUSHER_SECRET      # Server-side — the app secret (never expose to browser)
PUSHER_CLUSTER     # e.g., "us2" or "eu"

NEXT_PUBLIC_PUSHER_KEY      # Exposed to browser — same as PUSHER_KEY
NEXT_PUBLIC_PUSHER_CLUSTER  # Exposed to browser — same as PUSHER_CLUSTER
```
All from your Pusher dashboard under **App Keys**.

### Application

```
NEXT_PUBLIC_APP_URL
```
The public URL of your deployment, e.g., `https://my-linear.vercel.app`. Used for OAuth callback URL construction and CORS. Do not include a trailing slash.

---

## 3. Database Setup

### Create a Neon Project

1. Log in to [neon.tech](https://neon.tech) and create a new project.
2. Select a region close to your Vercel deployment region (see §5).
3. Note both connection strings:
   - **Pooled** (Neon's PgBouncer endpoint) → `DATABASE_URL`
   - **Direct** (raw Postgres endpoint) → `DIRECT_URL`

Both strings look like:
```
postgresql://user:password@host/dbname?sslmode=require
```

### Run Migrations

With your local `.env` file populated:

```bash
# Push the schema to Neon (creates all tables)
./node_modules/.bin/prisma db push

# Or use migrations for version-controlled schema changes
./node_modules/.bin/prisma migrate deploy
```

`prisma db push` is appropriate for initial setup and development. Use `prisma migrate deploy` in CI/CD pipelines to apply pending migrations in order.

To generate a new migration after schema changes:
```bash
./node_modules/.bin/prisma migrate dev --name describe-your-change
```

### Verify Connection

```bash
./node_modules/.bin/prisma studio
```
Opens a web UI at `http://localhost:5555`. If it connects successfully, your database is configured correctly.

### Seed Data

There is no seed script at this time. The first user to log in creates their workspace via the onboarding flow at `/onboarding`.

---

## 4. OAuth App Setup

### GitHub

1. Go to **GitHub → Settings → Developer Settings → OAuth Apps → New OAuth App**.
2. Fill in:
   - **Application name**: Your app name
   - **Homepage URL**: `https://your-domain.vercel.app`
   - **Authorization callback URL**: `https://your-domain.vercel.app/api/auth/callback/github`
3. Click **Register application**.
4. Copy **Client ID** → `AUTH_GITHUB_ID`
5. Click **Generate a new client secret** → `AUTH_GITHUB_SECRET`

**Required scopes** (configured in `lib/auth.ts`):
- `read:user` — read user profile
- `user:email` — read email addresses (including private ones)

### GitLab

1. Go to **GitLab → User Settings → Applications**.
2. Fill in:
   - **Name**: Your app name
   - **Redirect URI**: `https://your-domain.vercel.app/api/auth/callback/gitlab`
   - **Scopes**: Check `read_user`
3. Click **Save application**.
4. Copy **Application ID** → `AUTH_GITLAB_ID`
5. Copy **Secret** → `AUTH_GITLAB_SECRET`

**Required scope**: `read_user` — read user profile and primary email.

> For local development, set callback URLs to `http://localhost:3000/api/auth/callback/github` and `http://localhost:3000/api/auth/callback/gitlab`. You can have separate OAuth apps for dev and prod, or use one app with both callback URLs (GitHub supports multiple).

---

## 5. Deploy to Vercel

### Import Repository

1. Push your code to a GitHub (or GitLab) repository.
2. Log in to [vercel.com](https://vercel.com) and click **Add New → Project**.
3. Import your repository.

### Build Settings

The `vercel.json` in the repo configures:
```json
{
  "buildCommand": "prisma generate && next build",
  "installCommand": "npm install"
}
```

Prisma must generate the client before the Next.js build. This is handled automatically by `vercel.json`.

If you override build settings in the Vercel UI, ensure the build command is:
```
prisma generate && next build
```

### Configure Environment Variables

In the Vercel project dashboard → **Settings → Environment Variables**, add all variables from §2. Set them for the **Production** environment (and optionally Preview/Development).

Vercel's **Secret** references (`@variable-name` in `vercel.json`) are optional — you can enter values directly in the dashboard instead.

### Region Selection

Choose a Vercel deployment region closest to your Neon database to minimize latency. The `vercel.json` specifies `iad1` (US East / Washington DC). Neon's free tier defaults to US East as well.

To change the region, update `vercel.json`:
```json
{
  "regions": ["fra1"]  // Europe (Frankfurt)
}
```

### Domain Setup

1. In **Vercel → Project → Settings → Domains**, add your custom domain.
2. Update `NEXT_PUBLIC_APP_URL` to match.
3. Update the OAuth callback URLs in GitHub and GitLab to use your custom domain.

---

## 6. Post-Deployment Checks

Run through this checklist after every production deployment:

- [ ] **Login works**: Navigate to `/login`, click "Continue with GitHub". Complete OAuth flow. You should land on `/onboarding` (new user) or `/team/{slug}/issues` (returning user).
- [ ] **Team creation works**: Complete onboarding, create a workspace. URL should change to `/team/{your-slug}/issues`.
- [ ] **Issue creation works**: Press `C`, enter a title, click Create. Issue appears in list.
- [ ] **Realtime works**: Open two browser windows as the same user. Create an issue in one window. Verify it appears in the other window without refreshing.
- [ ] **Command palette works**: Press `Cmd+K`, type a search term, verify results appear.
- [ ] **Database connected**: Check Vercel function logs (dashboard → Deployments → Functions) for any Prisma connection errors.
- [ ] **No console errors**: Open browser DevTools, reload the issues page, check for JavaScript errors.
- [ ] **Pusher connected**: In DevTools → Network, look for a WebSocket connection to `ws.pusherapp.com`. Status should be `101 Switching Protocols`.

---

## 7. Scaling Considerations

### Database Connection Pooling

Serverless functions create many short-lived database connections. Without pooling, Postgres hits its `max_connections` limit quickly under moderate traffic.

**Neon provides built-in connection pooling via PgBouncer.** The `DATABASE_URL` (pooled endpoint) routes through PgBouncer. This is already configured — the `@prisma/adapter-neon` uses the pooled URL by default.

If you move to a standard Postgres provider without built-in pooling, add [PgBouncer](https://www.pgbouncer.org/) or [Prisma Accelerate](https://www.prisma.io/data-platform/accelerate).

### Rate Limiting

The current in-memory rate limiter (`lib/rate-limit.ts`) does **not** work across multiple Vercel serverless function instances. Each cold-started instance has its own counter.

For production correctness, replace it with a distributed implementation:

```bash
npm install @upstash/ratelimit @upstash/redis
```

```typescript
// lib/rate-limit-redis.ts
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(60, "1 m"),
});
```

### Edge vs. Server Runtime

The proxy (`proxy.ts`) runs on the Edge runtime by default in Next.js 16. All API route handlers run on Node.js serverless functions (the default). Prisma requires Node.js — do not add `export const runtime = "edge"` to any file that imports from `@/lib/prisma`.

### Vercel Function Timeout

Vercel's free plan has a 10-second function timeout. All database queries in this app complete well within that limit. If you add long-running operations (e.g., bulk imports), use Vercel's background functions or a separate worker.

---

## 8. Troubleshooting

### OAuth: "Redirect URI mismatch"

The callback URL registered in GitHub/GitLab does not match the actual callback URL. Ensure:
- GitHub: `https://your-domain.vercel.app/api/auth/callback/github`
- GitLab: `https://your-domain.vercel.app/api/auth/callback/gitlab`

The domain must exactly match — no trailing slashes, no `www` prefix unless registered.

### OAuth: "AUTH_SECRET not set"

`AUTH_SECRET` is empty or missing. Generate it with `openssl rand -base64 32` and add it to Vercel environment variables. Redeploy after adding.

### Database: "Can't reach database server"

1. Check that `DATABASE_URL` is set in Vercel and points to the correct Neon project.
2. Verify the Neon project is not suspended (free tier projects suspend after inactivity).
3. Check that `?sslmode=require` is appended to the connection string.
4. In Neon dashboard, go to **Monitoring** to confirm the database is receiving connections.

### Database: "Migration not applied"

If you see Prisma errors like `column does not exist`, the schema has not been pushed to the database. Run:

```bash
DATABASE_URL="your-neon-url" ./node_modules/.bin/prisma db push
```

Or set up a `prisma migrate deploy` step in your CI pipeline.

### Build: "prisma generate failed"

If the build fails with a Prisma generation error, ensure `prisma generate` runs before `next build`. The `vercel.json` `buildCommand` handles this. If you override it in the Vercel UI, re-add the `prisma generate &&` prefix.

### Build: "Module not found: @prisma/client"

Prisma client is generated into `node_modules/.prisma/client` by `prisma generate`. If the build runs `next build` without `prisma generate` first, this directory is missing. Fix: restore the correct `buildCommand`.

### Pusher: WebSocket not connecting

1. Verify `NEXT_PUBLIC_PUSHER_KEY` and `NEXT_PUBLIC_PUSHER_CLUSTER` are set (they must be `NEXT_PUBLIC_` prefixed to be available in the browser).
2. Check `/api/pusher/auth` is responding — it should return `{ auth: "..." }` for valid requests.
3. In the Pusher dashboard → **Debug Console**, look for connection events and channel authorization requests.

### Issues not updating in realtime

1. Check that the Pusher connection is established (see above).
2. The updater and viewer must be in the same team — Pusher channels are `private-team-{teamId}`.
3. Check Vercel function logs for errors in `POST /api/issues` or `PATCH /api/issues/:id` where Pusher is triggered.
