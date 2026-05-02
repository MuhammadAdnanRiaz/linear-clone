# System Guide — Linear Clone

A deep technical reference for engineers working on this codebase.

---

## 1. Architecture Overview

### High-Level Design

```
Browser
  │
  ├── Next.js App Router (RSC + Client Components)
  │     ├── Server Components → fetch from Prisma directly (no API round-trip)
  │     └── Client Components → fetch via REST API routes
  │
  ├── REST API Routes (/app/api/**)
  │     ├── Auth: /api/auth/[...nextauth]  (Auth.js v5 handler)
  │     ├── Issues: /api/issues, /api/issues/[id]
  │     ├── Comments: /api/issues/[id]/comments
  │     ├── Teams: /api/teams
  │     ├── Projects: /api/projects
  │     ├── Cycles: /api/cycles
  │     ├── Labels: /api/labels
  │     ├── Search: /api/search
  │     └── Pusher Auth: /api/pusher/auth
  │
  ├── Pusher (realtime WebSockets)
  │     └── Private channels per team: private-team-{teamId}
  │
  └── PostgreSQL via Neon
        └── Prisma ORM (v7, Neon serverless adapter)
```

### Tech Stack

| Concern | Choice | Why |
|---------|--------|-----|
| Framework | Next.js 16, App Router | RSC for zero-JS server pages, file-based routing |
| Language | TypeScript | End-to-end type safety including Prisma models |
| Database | PostgreSQL (Neon) | Relational integrity; serverless-friendly via `@prisma/adapter-neon` |
| ORM | Prisma 7 | Type-safe queries, migration tooling |
| Auth | Auth.js v5 (next-auth beta) | OAuth-only; JWT sessions; Prisma adapter |
| Realtime | Pusher | Managed WebSockets; private channels enforce auth at subscription time |
| Client state | React Query (@tanstack/react-query) | Optimistic updates, cache management |
| Styling | Tailwind CSS v4 | Utility-first; no component library dependency |
| Validation | Zod | Runtime schema validation on all API inputs |

### Data Flow — Server-Rendered Page

```
URL request
  → proxy.ts (auth check)
  → RSC page (e.g., /team/[teamSlug]/issues/page.tsx)
      → auth() — decode JWT, get session
      → prisma.membership.findFirst() — verify tenant access
      → prisma.issue.findMany() — query scoped to teamId
  → HTML streamed to browser
  → IssueList (client component) hydrates with server data
  → useRealtimeIssues() subscribes to Pusher channel
```

### Data Flow — Client Mutation

```
User presses status button on IssueRow
  → updateIssueMutation.mutate({ id, status })
      → onMutate: setIssues(prev → optimistic update)  [instant]
      → mutationFn: PATCH /api/issues/{id}
          → auth(), getAuthorizedIssue() — server-side authz
          → version check (conflict detection)
          → prisma.issue.update()
          → prisma.activity.createMany()
          → pusherServer.trigger("issue:updated")  [fire-and-forget]
      → onError: qc.invalidateQueries()  [revert]
```

---

## 2. Project Structure

```
linear-clone/
├── app/                         # Next.js App Router
│   ├── api/                     # REST API route handlers
│   │   ├── auth/[...nextauth]/  # Auth.js catch-all handler
│   │   ├── cycles/              # GET, POST cycles
│   │   ├── issues/              # GET (paginated), POST
│   │   │   └── [id]/            # GET, PATCH, DELETE + comments
│   │   ├── labels/              # GET, POST labels
│   │   ├── projects/            # GET, POST projects
│   │   ├── pusher/auth/         # Pusher channel authorization
│   │   ├── search/              # Unified search with query parsing
│   │   └── teams/               # POST (create team)
│   ├── login/                   # Login page + client buttons
│   ├── onboarding/              # Team creation flow
│   ├── team/[teamSlug]/         # Authenticated team workspace
│   │   ├── layout.tsx           # Auth check + Sidebar + AppShell
│   │   ├── issues/              # Issues list page + loading skeleton
│   │   ├── projects/            # Projects list/board view
│   │   ├── cycles/              # Cycles list
│   │   ├── members/             # Team members
│   │   └── settings/            # Stub (future)
│   ├── layout.tsx               # Root layout — Providers wrapper
│   ├── page.tsx                 # Root redirect (→ team issues or onboarding)
│   ├── providers.tsx            # SessionProvider + QueryClientProvider
│   └── globals.css              # Tailwind + scrollbar + focus styles
│
├── components/                  # Shared UI components (all client-side)
│   ├── app-shell.tsx            # Cmd+K listener, command palette mount point
│   ├── command-palette.tsx      # Global search/action overlay
│   ├── create-issue-modal.tsx   # New issue modal (keyboard-triggered)
│   ├── issue-activity.tsx       # Comments + activity timeline
│   ├── issue-drawer.tsx         # Issue detail slide-over panel
│   ├── issue-icons.tsx          # StatusIcon, PriorityIcon (pure render)
│   ├── issue-list.tsx           # Core issues view — keyboard nav, filters, realtime
│   ├── issue-row.tsx            # Single issue row with inline controls
│   ├── sidebar.tsx              # Left nav — team header, links, sign out
│   └── skeletons.tsx            # Loading skeleton components
│
├── hooks/
│   └── use-realtime-issues.ts   # Pusher subscription hook
│
├── lib/
│   ├── api-error.ts             # Standardized error factory (code + message)
│   ├── auth.ts                  # Auth.js config — providers, JWT callbacks
│   ├── prisma.ts                # Prisma singleton with Neon adapter
│   ├── pusher-client.ts         # Client-side Pusher instance (singleton)
│   ├── pusher-server.ts         # Server-side Pusher + teamChannel() helper
│   └── rate-limit.ts            # In-memory sliding window rate limiter
│
├── types/
│   └── next-auth.d.ts           # Session type augmentation (userId, activeTeamId)
│
├── prisma/
│   └── schema.prisma            # Full data model
├── prisma.config.ts             # Prisma 7 config (connection URL, migrations path)
├── proxy.ts                     # Route protection middleware (Next.js 16)
└── vercel.json                  # Vercel deployment config
```

---

## 3. Authentication System

### OAuth Flow

1. User clicks "Continue with GitHub" or "Continue with GitLab" on `/login`.
2. `signIn(provider)` from `next-auth/react` redirects to the provider's OAuth page.
3. Provider redirects back to `/api/auth/callback/{provider}` with a `code`.
4. Auth.js exchanges the code for tokens, fetches the user profile.
5. The `signIn` callback runs before any database write:
   - If `user.email` is null (GitLab private accounts, GitHub private email), a deterministic fallback is assigned: `{provider}-{providerAccountId}@noreply.linear-clone.app`.
6. PrismaAdapter upserts the `User` and creates an `Account` record linking the OAuth identity to the user.
7. The `jwt` callback runs:
   - On first sign-in, `token.userId` is set from `user.id`.
   - `token.activeTeamId` is hydrated by querying the user's first `Membership`.
8. The `session` callback exposes `session.user.id` and `session.user.activeTeamId` to client code.

### Account Linking

Auth.js + PrismaAdapter handle multi-provider account linking automatically via the `Account` model. The uniqueness constraint `@@unique([provider, providerAccountId])` prevents duplicate OAuth accounts. Two different users who sign in with different providers and happen to share the same email are **merged** by Auth.js's built-in email-based lookup.

### Session Structure

JWT payload (decoded):
```typescript
{
  userId: string;         // User.id (cuid)
  activeTeamId: string | null;  // First team membership, or null
  // standard JWT fields: iat, exp, jti
}
```

Session object (accessible via `auth()` or `useSession()`):
```typescript
{
  user: {
    id: string;
    activeTeamId: string | null;
    name: string | null;
    email: string | null;
    image: string | null;
  }
  expires: string;
}
```

`activeTeamId` can be updated client-side by calling `update({ activeTeamId })` from `next-auth/react`, which triggers the `trigger === "update"` branch in the JWT callback.

### Edge Cases Handled

| Scenario | Handling |
|----------|----------|
| GitLab user with private email | Fallback email: `gitlab-{id}@noreply.linear-clone.app` |
| GitHub user with private email | Same fallback pattern using `providerAccountId` |
| Same user signing in with both GitHub and GitLab | PrismaAdapter merges by email if both accounts share a verified email |
| User with no team | Root page redirects to `/onboarding` |

---

## 4. Multi-Tenancy Model

### Enforcement Strategy

Every data entity carries a `teamId`. The server **never** trusts a `teamId` from the client request body for authorization — it always derives the correct team from the authenticated session.

**Pattern used in every API route:**

```typescript
// 1. Authenticate
const session = await auth();
if (!session) return Errors.unauthorized();

// 2. Extract teamId from body/params (not trusted yet)
const { teamId } = parsed.data;

// 3. Verify the user is a member of that team
const membership = await prisma.membership.findUnique({
  where: { teamId_userId: { teamId, userId: session.user.id } },
});
if (!membership) return Errors.forbidden();

// 4. Only now is teamId safe to use in queries
```

For resource-based routes (e.g., `GET /api/issues/:id`), authorization is done by looking up the issue's `teamId` and verifying membership:

```typescript
async function getAuthorizedIssue(issueId: string, userId: string) {
  const issue = await prisma.issue.findFirst({ where: { id: issueId, deletedAt: null } });
  if (!issue) return null;
  const membership = await prisma.membership.findUnique({
    where: { teamId_userId: { teamId: issue.teamId, userId } },
  });
  return membership ? issue : null;
}
```

### Data Isolation Guarantee

- All Prisma queries on tenant data include `teamId` in the `where` clause.
- `deletedAt: null` is always included to filter soft-deleted records.
- The `Membership` table is the single source of truth for access control.
- Pusher private channels (`private-team-{teamId}`) require the `/api/pusher/auth` endpoint to verify membership before authorizing the WebSocket subscription.

---

## 5. Database Design

### Entity Relationship Summary

```
User ─────── Account (OAuth links, many per user)
  │
  └──── Membership ────── Team
                            │
                   ┌────────┼────────┐
                Project   Issue    Cycle
                   │         │
                   └──┐   Comment
                      │   Activity
                   IssueLabel ── Label
```

### Model Reference

**User** — Application identity. `email` is unique when present. `deletedAt` for soft deletion.

**Account** — One row per OAuth connection (`provider` + `providerAccountId` unique pair). Stores OAuth tokens. Managed entirely by Auth.js.

**Team** — Top-level tenant boundary. `slug` is URL-safe and globally unique.

**Membership** — Join table between `User` and `Team`. Roles: `OWNER | ADMIN | MEMBER | VIEWER`. Composite unique constraint prevents duplicate memberships.

**Project** — Groups of issues within a team. `status` tracks project lifecycle. `deletedAt` for soft deletion.

**Issue** — Core entity. Key fields:
- `version: Int` — incremented on every `PATCH`. Used for optimistic concurrency.
- `sortOrder: Float` — enables drag-to-reorder without integer gaps.
- `completedAt` — set automatically when status changes to `DONE` or `CANCELLED`.
- `deletedAt` — soft delete; all queries filter `deletedAt: null`.

**Activity** — Append-only audit log per issue. Records `fromValue` / `toValue` for field changes.

**IssueLabel** — Many-to-many join between `Issue` and `Label`. Composite primary key `[issueId, labelId]`.

### Indexing Strategy

Issues carry the heaviest query load. Every common filter combination has a composite index:

```prisma
@@index([teamId, status])      // Status filter (most common)
@@index([teamId, assigneeId])  // "Assigned to me" filter
@@index([teamId, priority])    // Priority filter
@@index([teamId, projectId])   // Project filter
@@index([teamId, createdAt])   // Default sort
@@index([teamId, deletedAt])   // Soft-delete filter (sparse in practice)
```

All indexes are prefixed with `teamId` because all queries are scoped to a team.

### Soft Delete

Soft deletion is implemented via `deletedAt DateTime?`. All queries add `deletedAt: null` to the where clause. Hard deletion is never performed from the application layer — only cascade deletes from parent records (e.g., deleting a `Team` cascades to all its issues via `onDelete: Cascade`).

### Optimistic Concurrency

The `version` field on `Issue` is an integer that increments on every `PATCH`. When a client sends an update, it can include the `version` it last saw:

```typescript
// Server (PATCH /api/issues/:id)
if (version !== undefined && existing.version !== version) {
  return NextResponse.json({ error: "Conflict", code: "STALE_VERSION" }, { status: 409 });
}
// On success:
data: { ...updates, version: { increment: 1 } }
```

Clients that receive a 409 `STALE_VERSION` should re-fetch the current state before retrying.

---

## 6. Issue System Internals

### Create Flow

1. `CreateIssueModal` (`components/create-issue-modal.tsx`) collects title, status, priority, assignee.
2. `POST /api/issues` with `{ teamId, title, status, priority, assigneeId }`.
3. Server validates with Zod, checks rate limit (60/min per user), verifies membership.
4. `prisma.issue.create()` with `creatorId` from session.
5. `prisma.activity.create()` with type `ISSUE_CREATED`.
6. `pusherServer.trigger("issue:created")` — fire and forget.
7. Response `201` with full issue including `assignee` and `labels`.
8. Client: `onIssueCreated(issue)` prepends issue to list state. Modal closes.

### Update Flow (Optimistic)

```
User clicks status icon
  ↓
updateIssueMutation.mutate({ id, status })
  ↓
onMutate (synchronous):
  setIssues(prev => prev.map(i => i.id === id ? { ...i, status } : i))
  [UI updates immediately — zero perceived latency]
  ↓
mutationFn (async):
  PATCH /api/issues/{id}  { status }
  ↓
Server:
  auth() + getAuthorizedIssue()
  version check (if version provided)
  prisma.issue.update({ version: { increment: 1 } })
  activity record
  pusherServer.trigger("issue:updated")
  ↓
onError (if network/server failure):
  qc.invalidateQueries(["issues", teamId])
  [Reverts to server state]
```

### Read Flow

The issues page uses React Server Components for the initial load — no client-side fetch, no loading spinner for the first paint. `loading.tsx` provides a skeleton while the RSC renders. After hydration, the client subscribes to Pusher for live updates.

---

## 7. Realtime Architecture

### Channel Design

Pusher uses **private channels** — one per team: `private-team-{teamId}`. Private channels require server-side authorization before a client can subscribe.

### Authorization Flow

```
Client: pusherClient.subscribe("private-team-abc123")
  ↓
Pusher SDK: POST /api/pusher/auth  { socket_id, channel_name }
  ↓
Server:
  auth() — verify JWT
  Extract teamId from channel name ("private-team-{teamId}")
  prisma.membership.findUnique() — verify user is a member
  If authorized: pusherServer.authorizeChannel(socketId, channelName, { user_id })
  If not: 403
  ↓
Pusher: subscription granted / denied
```

### Events

| Event | Triggered by | Payload |
|-------|-------------|---------|
| `issue:created` | `POST /api/issues` | `{ issue, createdBy: userId }` |
| `issue:updated` | `PATCH /api/issues/:id` | `{ issue, updatedBy: userId }` |
| `comment:created` | `POST /api/issues/:id/comments` | `{ issueId, comment, createdBy: userId }` |

### Client-Side Hook

`useRealtimeIssues` (`hooks/use-realtime-issues.ts`) is called inside `IssueList`. It subscribes on mount and unsubscribes on unmount. Events from the **current user** are dropped — the optimistic update already handled them.

```typescript
channel.bind("issue:updated", (data) => {
  if (data.updatedBy === currentUserId) return; // skip own events
  onIssueUpdated(data.issue);
});
```

### Failure Handling

Pusher events are triggered with `.catch(console.error)` — a failed Pusher broadcast does **not** fail the HTTP response. The mutation is committed to the database regardless. Clients that miss an event will see stale state until they refresh or the next event arrives. A future improvement would be a periodic re-sync or connection-state listener that refetches on reconnect.

---

## 8. Command Palette System

### Keyboard Architecture

`AppShell` (`components/app-shell.tsx`) is a client component wrapping the entire team workspace. It registers a global `keydown` listener for `Cmd+K` / `Ctrl+K`:

```typescript
// app-shell.tsx
useEffect(() => {
  function onKeyDown(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key === "k") {
      e.preventDefault();
      setShowPalette((s) => !s);
    }
  }
  window.addEventListener("keydown", onKeyDown);
  return () => window.removeEventListener("keydown", onKeyDown);
}, []);
```

`IssueList` manages its own keyboard listeners independently, checking `e.target.tagName` to avoid intercepting input events.

### Command Palette Internals

`CommandPalette` (`components/command-palette.tsx`) renders a modal overlay with:

1. **Default actions** (no query): Create issue, Go to Issues, Go to Projects.
2. **Search results** (with query): Issues, projects, members from `/api/search`.

Search is debounced 200ms via `setTimeout` in a `useEffect`. Navigation within results uses `↑` / `↓` / `Enter`. The selected index resets to `0` on each new search.

### Search Query Parsing

`/api/search` parses structured tokens before the free-text query:

```
"auth bug status:in_progress assignee:me"
→ { freeText: "auth bug", status: "IN_PROGRESS", assigneeMe: true }

"priority:urgent"
→ { priority: "URGENT", freeText: "" }

"billing project:payments"
→ { freeText: "billing", project: "payments" }
```

Token parsing (`parseQuery`) splits on whitespace, identifies `key:value` tokens, and falls back remaining tokens to `freeText`. Invalid values (e.g., `status:banana`) are silently ignored.

---

## 9. State Management

### React Query

The app uses `@tanstack/react-query` for all client-side server state. The `QueryClient` is configured with:
- `staleTime: 60_000` — data is fresh for 1 minute before background refetch.
- `refetchOnWindowFocus: false` — no surprise refetches when tabbing back.

**Mutations** use `onMutate` for optimistic updates and `onError` for rollback via cache invalidation. The cache key for issues is `["issues", teamId]`.

Issue detail (fetched inside `IssueActivity`) uses `["issue", issueId]` and is invalidated after a comment is posted.

### Local Component State

`IssueList` keeps the issue array in local `useState` (not the React Query cache) because:
- The initial data comes from RSC props (no fetch needed).
- Realtime updates from Pusher need to patch this array without triggering a full refetch.
- Optimistic updates are applied immediately via `setIssues`.

---

## 10. Performance Optimizations

### Zero-JS Initial Render

All team pages use React Server Components for the initial render. No client-side fetch waterfall on load.

### Skeleton Loaders

`loading.tsx` files at the issues and projects route segments export skeleton components that Next.js streams immediately while the RSC resolves:

```
/team/[teamSlug]/issues/loading.tsx   → IssueListSkeleton
/team/[teamSlug]/projects/loading.tsx → ProjectCardSkeleton × 5
```

### Debouncing

Command palette search debounces 200ms. Filter changes are URL-driven (not debounced) because they trigger a navigation, which React handles with batching.

### Cursor-Based Pagination

`GET /api/issues` returns 50 issues per page with a `nextCursor` pointing to the last item's `id`. This avoids offset drift when new issues are created mid-pagination.

### View Transitions

`globals.css` includes `@view-transition { navigation: auto; }` which enables the browser's native view transition API for smooth page-to-page navigation in supporting browsers.

### Prisma Client Singleton

The Prisma client is created once and stored on `globalThis` in development to survive hot module replacement. In production, module-level singletons are sufficient.

---

## 11. Security Model

### Authentication vs Authorization

- **Authentication** (`proxy.ts`): Checks `req.auth` (JWT presence). Unauthenticated requests are redirected to `/login`. Runs at the edge before any route handler.
- **Authorization** (each API route): Verifies team membership before any data access. The server derives `teamId` from the database, never from the client.

### Proxy (Middleware)

`proxy.ts` uses Auth.js's `auth()` wrapper. Public paths (`/login`, `/api/auth`) are bypassed. All other paths require a valid JWT:

```typescript
export default auth((req) => {
  const isPublic = PUBLIC_PATHS.some((p) => req.nextUrl.pathname.startsWith(p));
  if (isPublic) return NextResponse.next();
  if (!req.auth) return NextResponse.redirect(new URL("/login", req.url));
  return NextResponse.next();
});
```

### Rate Limiting

`lib/rate-limit.ts` implements an in-memory sliding window counter. Currently applied to issue creation: 60 requests per minute per `userId`. The store is a `Map<string, { count, resetAt }>` with periodic cleanup at 10,000 entries.

**Important limitation**: This rate limiter is process-local. On multi-instance deployments (e.g., Vercel with multiple workers), each instance has its own counter. A Redis-backed limiter (e.g., `@upstash/ratelimit`) is needed for true cross-instance enforcement.

### Pusher Channel Authorization

Pusher private channels require clients to prove membership before subscribing. The `/api/pusher/auth` endpoint validates the JWT and checks `prisma.membership` before calling `pusherServer.authorizeChannel`. An unauthorized user cannot receive any events for a team they don't belong to.

### Input Validation

All API POST/PATCH handlers parse the request body through a Zod schema before touching the database. Invalid or extra fields are stripped. CUIDs are validated with `z.string().cuid()`.

---

## 12. Error Handling Strategy

### Server Error Format

All errors from API routes follow a consistent shape:

```json
{
  "error": {
    "code": "STALE_VERSION",
    "message": "Concurrent update detected, please retry"
  }
}
```

Error codes (`lib/api-error.ts`):

| Code | HTTP | Meaning |
|------|------|---------|
| `UNAUTHORIZED` | 401 | No valid session |
| `FORBIDDEN` | 403 | Valid session, no team access |
| `NOT_FOUND` | 404 | Resource does not exist or is soft-deleted |
| `INVALID_INPUT` | 400 | Zod validation failed |
| `CONFLICT` | 409 | General conflict (e.g., duplicate slug) |
| `STALE_VERSION` | 409 | Issue version mismatch |
| `RATE_LIMITED` | 429 | Exceeded rate limit |
| `SERVER_ERROR` | 500 | Unhandled exception |

Note: `app/api/issues/[id]/route.ts` uses the older `NextResponse.json({ error: "..." })` format for some responses (pre-refactor). The newer `Errors.*` helpers are used in `app/api/issues/route.ts`.

### Client Error Handling

- Mutations that fail call `qc.invalidateQueries()` to revert optimistic state.
- Forms display inline error messages from the API response body.
- The comment panel silently ignores errors from `IssueActivity` (no UI error state yet).

---

## 13. Testing Strategy

**There are currently no automated tests in this codebase.**

The recommended approach for future test coverage:

### Unit Tests (Vitest)
- `lib/rate-limit.ts` — window expiry, cleanup, concurrent key handling
- `app/api/search/route.ts` `parseQuery()` — token parsing edge cases
- `lib/api-error.ts` — correct HTTP status codes

### Integration Tests (Vitest + Prisma test DB)
- `POST /api/issues` — rate limit, tenant isolation, activity record
- `PATCH /api/issues/:id` — version conflict rejection
- `GET /api/search` — structured token combinations

### E2E Tests (Playwright)
- Full OAuth login flow (mock provider)
- Create issue → appears in list
- Multi-user realtime: user A updates, user B sees change
- Keyboard navigation: J/K/Enter/Escape

To run tests (once added):
```bash
npm run test          # unit + integration
npm run test:e2e      # Playwright
```

---

## 14. Known Limitations and Future Improvements

### Current Gaps

| Area | Limitation |
|------|-----------|
| Rate limiting | In-memory only — not shared across Vercel worker instances |
| Search | `LIKE`-based (case-insensitive `contains`) — no full-text ranking or relevance scoring. PostgreSQL `tsvector` would improve this |
| Realtime drift | No reconnect-triggered refetch — clients that lose connection may see stale state |
| Mentions | `@user` in comments is parsed but not yet linked to user records or notifications |
| Settings page | Stub only — no team rename, slug change, or member invitation |
| Notifications | No email or push notification system |
| File attachments | Not implemented |
| Rich text | Issue descriptions are plain text; no Markdown or WYSIWYG editor |
| Board view for issues | Only list view; no Kanban board |
| Drag-to-reorder | `sortOrder` field exists but no drag UI |
| Cycle auto-move | Schema supports it; no cron job to move incomplete issues |
| Tests | No test suite |
| Error recovery | No retry logic or toast notifications for failed mutations |
| `prisma.config.ts` vs schema | Prisma 7's new config file pattern means `DATABASE_URL` is in `prisma.config.ts`, not `schema.prisma`. Developers need `dotenv` installed |

### Immediate Next Steps

1. Add a Redis-backed rate limiter (`@upstash/ratelimit`) for production correctness.
2. Replace the comment area's plain `textarea` with a Markdown editor.
3. Add a Pusher `connection.bind("connected", refetch)` to recover from WebSocket drops.
4. Implement the `/team/[teamSlug]/settings` page (rename team, invite members).
5. Write integration tests for the API routes.
