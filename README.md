# Linear Clone

A production-grade, keyboard-first issue tracker modelled after Linear. Built for engineering teams that want instant UI, realtime collaboration, and strict multi-tenant data isolation.

---

## Features

- **Issue tracking** — create, update, filter, and search issues with status, priority, assignee, and labels
- **Keyboard-first UX** — `J/K` to navigate, `C` to create, `Enter` to open, `Escape` to close, `Cmd+K` for everything else
- **Command palette** — search issues, projects, and members; navigate anywhere; supports structured queries (`status:in_progress assignee:me`)
- **Realtime collaboration** — changes from other users appear instantly via Pusher WebSockets, without refreshing
- **Optimistic updates** — every mutation reflects in the UI before the server responds; reverts cleanly on failure
- **Multi-team workspaces** — create and switch between teams; strict tenant isolation enforced server-side
- **Projects** — group issues by project; list and board views
- **Cycles** — time-boxed sprints with automatic status (upcoming / active / completed) derived from dates
- **Activity timeline** — full audit log of status changes, assignments, priority changes, and comments per issue
- **OAuth only** — sign in with GitHub or GitLab; no passwords

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript |
| Database | PostgreSQL via [Neon](https://neon.tech) |
| ORM | Prisma 7 |
| Auth | Auth.js v5 (next-auth) |
| Realtime | Pusher (private channels) |
| Client state | TanStack React Query |
| Styling | Tailwind CSS v4 |
| Validation | Zod |
| Deployment | Vercel |

---

## Getting Started

### 1. Clone and install

```bash
git clone <your-repo-url>
cd linear-clone
npm install
```

### 2. Configure environment

Copy the example and fill in your credentials:

```bash
cp .env.example .env
```

Minimum required for local development:

```env
DATABASE_URL="postgresql://..."
DIRECT_URL="postgresql://..."
AUTH_SECRET="..."           # openssl rand -base64 32
AUTH_GITHUB_ID="..."
AUTH_GITHUB_SECRET="..."
PUSHER_APP_ID="..."
PUSHER_KEY="..."
PUSHER_SECRET="..."
PUSHER_CLUSTER="us2"
NEXT_PUBLIC_PUSHER_KEY="..."
NEXT_PUBLIC_PUSHER_CLUSTER="us2"
```

See [HOW_TO_DEPLOY.md](./HOW_TO_DEPLOY.md) for detailed setup instructions for each service.

### 3. Push database schema

```bash
./node_modules/.bin/prisma db push
```

### 4. Start the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | Neon pooled connection string |
| `DIRECT_URL` | Yes | Neon direct connection string (for migrations) |
| `AUTH_SECRET` | Yes | 32-byte base64 secret for JWT signing |
| `AUTH_GITHUB_ID` | Yes | GitHub OAuth App client ID |
| `AUTH_GITHUB_SECRET` | Yes | GitHub OAuth App client secret |
| `AUTH_GITLAB_ID` | No | GitLab OAuth Application ID |
| `AUTH_GITLAB_SECRET` | No | GitLab OAuth Application secret |
| `PUSHER_APP_ID` | Yes | Pusher app ID (server-side) |
| `PUSHER_KEY` | Yes | Pusher app key (server-side) |
| `PUSHER_SECRET` | Yes | Pusher app secret (server-side, never expose) |
| `PUSHER_CLUSTER` | Yes | Pusher cluster, e.g., `us2` |
| `NEXT_PUBLIC_PUSHER_KEY` | Yes | Pusher app key (browser) |
| `NEXT_PUBLIC_PUSHER_CLUSTER` | Yes | Pusher cluster (browser) |
| `NEXT_PUBLIC_APP_URL` | No | Public URL, e.g., `https://yourapp.vercel.app` |

Full deployment instructions: [HOW_TO_DEPLOY.md](./HOW_TO_DEPLOY.md)

---

## Scripts

```bash
npm run dev        # Start Next.js development server (http://localhost:3000)
npm run build      # Production build (runs tsc + next build)
npm run start      # Start production server (after build)
npm run lint       # ESLint

# Prisma
./node_modules/.bin/prisma db push          # Push schema to database (dev)
./node_modules/.bin/prisma migrate dev      # Create and apply a migration
./node_modules/.bin/prisma migrate deploy   # Apply pending migrations (CI/CD)
./node_modules/.bin/prisma studio           # Open Prisma Studio at localhost:5555
./node_modules/.bin/prisma generate         # Regenerate Prisma client after schema change
```

---

## Folder Structure

```
linear-clone/
├── app/                    # Next.js App Router pages and API routes
│   ├── api/                # REST endpoints (issues, teams, search, auth, pusher)
│   ├── login/              # Login page (GitHub + GitLab buttons)
│   ├── onboarding/         # Workspace creation flow
│   └── team/[teamSlug]/    # Authenticated workspace (issues, projects, cycles, members)
│
├── components/             # Client-side React components
│   ├── issue-list.tsx      # Core issues view with keyboard nav and realtime
│   ├── issue-drawer.tsx    # Issue detail slide-over
│   ├── command-palette.tsx # Cmd+K overlay
│   └── sidebar.tsx         # Left navigation
│
├── hooks/
│   └── use-realtime-issues.ts  # Pusher subscription for live updates
│
├── lib/
│   ├── auth.ts             # Auth.js config (providers, JWT callbacks)
│   ├── prisma.ts           # Prisma singleton with Neon adapter
│   ├── pusher-server.ts    # Server-side Pusher client
│   ├── pusher-client.ts    # Browser-side Pusher client
│   ├── rate-limit.ts       # In-memory sliding window rate limiter
│   └── api-error.ts        # Standardized error factory
│
├── prisma/
│   └── schema.prisma       # Full data model (12 models, 6 enums)
│
├── proxy.ts                # Route protection middleware (Next.js 16)
├── vercel.json             # Vercel build config
├── GUIDE.md                # Deep system and developer guide
└── HOW_TO_DEPLOY.md        # Step-by-step deployment guide
```

---

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `C` | Create new issue |
| `J` / `↓` | Move selection down |
| `K` / `↑` | Move selection up |
| `Enter` | Open selected issue |
| `Escape` | Close drawer / deselect |
| `Cmd+K` / `Ctrl+K` | Open command palette |

---

## Architecture Notes

- All data is strictly tenant-scoped — the server always verifies team membership before any database operation. The client-provided `teamId` is never trusted without a membership check.
- Issue updates are optimistic: the UI reflects changes before the server responds. A version field (`version: Int`) on every issue enables conflict detection when two users update the same issue simultaneously.
- Realtime uses Pusher private channels (`private-team-{teamId}`). The `/api/pusher/auth` endpoint verifies membership before authorizing any channel subscription.
- The rate limiter is in-memory and per-process — suitable for development and single-instance deployments. Replace with a Redis-backed implementation (e.g., `@upstash/ratelimit`) for multi-instance production.

For a full architectural deep-dive, see [GUIDE.md](./GUIDE.md).

---

## Contributing

1. Fork the repository and create a feature branch.
2. Run `npm run build` before opening a PR — it must pass TypeScript and the Next.js build.
3. Keep PRs focused: one feature or fix per PR.
4. API routes must: authenticate with `auth()`, validate input with Zod, verify membership before any DB write, and return errors in `{ error: { code, message } }` format.
5. Client mutations must use optimistic updates and handle errors by invalidating the relevant React Query cache key.

---

## License

MIT
