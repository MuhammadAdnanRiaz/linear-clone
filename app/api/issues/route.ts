import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pusherServer, teamChannel } from "@/lib/pusher-server";
import { NextResponse } from "next/server";
import { z } from "zod";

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

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = CreateIssueSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const { teamId, assigneeId, projectId, cycleId, ...rest } = parsed.data;

  // Verify membership — never trust client teamId
  const membership = await prisma.membership.findUnique({
    where: { teamId_userId: { teamId, userId: session.user.id } },
  });
  if (!membership) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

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

  // Record activity + broadcast
  await prisma.activity.create({
    data: {
      issueId: issue.id,
      userId: session.user.id,
      type: "ISSUE_CREATED",
    },
  });

  pusherServer
    .trigger(teamChannel(teamId), "issue:created", {
      issue,
      createdBy: session.user.id,
    })
    .catch(console.error);

  return NextResponse.json(issue, { status: 201 });
}
