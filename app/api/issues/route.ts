import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pusherServer, teamChannel } from "@/lib/pusher-server";
import { rateLimit } from "@/lib/rate-limit";
import { Errors } from "@/lib/api-error";
import { z } from "zod";
import type { IssueStatus, IssuePriority } from "@prisma/client";

const PAGE_SIZE = 50;

const CreateIssueSchema = z.object({
  teamId: z.string().cuid(),
  title: z.string().min(1).max(500),
  description: z.string().optional(),
  status: z.enum(["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CANCELLED"]).default("BACKLOG"),
  priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"]).default("NONE"),
  assigneeId: z.string().cuid().nullish(),
  projectId: z.string().cuid().nullish(),
  cycleId: z.string().cuid().nullish(),
});

export async function GET(req: Request) {
  const session = await auth();
  if (!session) return Errors.unauthorized();

  const { searchParams } = new URL(req.url);
  const teamId = searchParams.get("teamId");
  if (!teamId) return Errors.invalidInput("teamId required");

  const membership = await prisma.membership.findUnique({
    where: { teamId_userId: { teamId, userId: session.user.id } },
  });
  if (!membership) return Errors.forbidden();

  const cursor = searchParams.get("cursor");
  const status = searchParams.get("status") as IssueStatus | null;
  const priority = searchParams.get("priority") as IssuePriority | null;
  const assigneeId = searchParams.get("assigneeId");

  const issues = await prisma.issue.findMany({
    where: {
      teamId,
      deletedAt: null,
      ...(status && { status }),
      ...(priority && { priority }),
      ...(assigneeId && { assigneeId }),
    },
    include: {
      assignee: { select: { id: true, name: true, image: true } },
      labels: { include: { label: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    take: PAGE_SIZE + 1,
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
  });

  const hasMore = issues.length > PAGE_SIZE;
  const items = hasMore ? issues.slice(0, PAGE_SIZE) : issues;
  const nextCursor = hasMore ? items[items.length - 1].id : null;

  return Response.json({ issues: items, nextCursor, hasMore });
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return Errors.unauthorized();

  // Rate limit: 60 issues per minute per user
  const rl = rateLimit(`issue:create:${session.user.id}`, 60, 60_000);
  if (!rl.ok) return Errors.rateLimited();

  const body = await req.json();
  const parsed = CreateIssueSchema.safeParse(body);
  if (!parsed.success) return Errors.invalidInput();

  const { teamId, assigneeId, projectId, cycleId, ...rest } = parsed.data;

  // Verify membership — never trust client teamId
  const membership = await prisma.membership.findUnique({
    where: { teamId_userId: { teamId, userId: session.user.id } },
  });
  if (!membership) return Errors.forbidden();

  const issue = await prisma.issue.create({
    data: {
      ...rest,
      teamId,
      creatorId: session.user.id,
      assigneeId: assigneeId ?? null,
      projectId: projectId ?? null,
      cycleId: cycleId ?? null,
    },
    include: {
      assignee: { select: { id: true, name: true, image: true } },
      labels: { include: { label: true } },
    },
  });

  await prisma.activity.create({
    data: { issueId: issue.id, userId: session.user.id, type: "ISSUE_CREATED" },
  });

  pusherServer
    .trigger(teamChannel(teamId), "issue:created", { issue, createdBy: session.user.id })
    .catch(console.error);

  return Response.json(issue, { status: 201 });
}
