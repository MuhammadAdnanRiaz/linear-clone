import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pusherServer, teamChannel } from "@/lib/pusher-server";
import { NextResponse } from "next/server";
import { z } from "zod";

const UpdateIssueSchema = z.object({
  title: z.string().min(1).max(500).optional(),
  description: z.string().optional(),
  status: z.enum(["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CANCELLED"]).optional(),
  priority: z.enum(["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"]).optional(),
  assigneeId: z.string().cuid().nullable().optional(),
  projectId: z.string().cuid().nullable().optional(),
  cycleId: z.string().cuid().nullable().optional(),
  version: z.number().int().optional(),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

async function getAuthorizedIssue(issueId: string, userId: string) {
  const issue = await prisma.issue.findFirst({
    where: { id: issueId, deletedAt: null },
  });
  if (!issue) return null;

  const membership = await prisma.membership.findUnique({
    where: { teamId_userId: { teamId: issue.teamId, userId } },
  });
  if (!membership) return null;

  return issue;
}

export async function GET(_req: Request, { params }: RouteParams) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const issue = await getAuthorizedIssue(id, session.user.id);
  if (!issue) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const full = await prisma.issue.findUnique({
    where: { id },
    include: {
      assignee: { select: { id: true, name: true, image: true } },
      creator: { select: { id: true, name: true, image: true } },
      labels: { include: { label: true } },
      comments: {
        where: { deletedAt: null },
        include: { user: { select: { id: true, name: true, image: true } } },
        orderBy: { createdAt: "asc" },
      },
      activities: {
        include: { user: { select: { id: true, name: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  return NextResponse.json(full);
}

export async function PATCH(req: Request, { params }: RouteParams) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await getAuthorizedIssue(id, session.user.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = UpdateIssueSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const { version, ...updates } = parsed.data;

  // Concurrency check — reject stale updates
  if (version !== undefined && existing.version !== version) {
    return NextResponse.json(
      { error: "Conflict", code: "STALE_VERSION" },
      { status: 409 }
    );
  }

  // Record activities for significant field changes
  const activityRecords: Array<{ type: string; fromValue?: string; toValue?: string }> = [];
  if (updates.status && updates.status !== existing.status) {
    activityRecords.push({ type: "STATUS_CHANGED", fromValue: existing.status, toValue: updates.status });
  }
  if ("assigneeId" in updates && updates.assigneeId !== existing.assigneeId) {
    activityRecords.push({ type: "ASSIGNEE_CHANGED", fromValue: existing.assigneeId ?? undefined, toValue: updates.assigneeId ?? undefined });
  }
  if (updates.priority && updates.priority !== existing.priority) {
    activityRecords.push({ type: "PRIORITY_CHANGED", fromValue: existing.priority, toValue: updates.priority });
  }

  const updated = await prisma.issue.update({
    where: { id },
    data: {
      ...updates,
      completedAt: updates.status === "DONE" ? new Date() : updates.status === "CANCELLED" ? new Date() : existing.completedAt,
      version: { increment: 1 },
    },
    include: {
      assignee: { select: { id: true, name: true, image: true } },
      labels: { include: { label: true } },
    },
  });

  if (activityRecords.length > 0) {
    await prisma.activity.createMany({
      data: activityRecords.map((a) => ({
        issueId: id,
        userId: session.user.id,
        type: a.type as Parameters<typeof prisma.activity.create>[0]["data"]["type"],
        fromValue: a.fromValue,
        toValue: a.toValue,
      })),
    });
  }

  // Broadcast to team channel (fire and forget)
  pusherServer
    .trigger(teamChannel(existing.teamId), "issue:updated", {
      issue: updated,
      updatedBy: session.user.id,
    })
    .catch(console.error);

  return NextResponse.json(updated);
}

export async function DELETE(_req: Request, { params }: RouteParams) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const existing = await getAuthorizedIssue(id, session.user.id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.issue.update({
    where: { id },
    data: { deletedAt: new Date() },
  });

  return NextResponse.json({ ok: true });
}
