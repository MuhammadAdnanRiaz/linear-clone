import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pusherServer, teamChannel } from "@/lib/pusher-server";
import { NextResponse } from "next/server";
import { z } from "zod";

const CreateCommentSchema = z.object({
  body: z.string().min(1).max(10000),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(req: Request, { params }: RouteParams) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id: issueId } = await params;

  const issue = await prisma.issue.findFirst({
    where: { id: issueId, deletedAt: null },
  });
  if (!issue) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const membership = await prisma.membership.findUnique({
    where: { teamId_userId: { teamId: issue.teamId, userId: session.user.id } },
  });
  if (!membership) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const parsed = CreateCommentSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const comment = await prisma.comment.create({
    data: {
      issueId,
      userId: session.user.id,
      body: parsed.data.body,
    },
    include: {
      user: { select: { id: true, name: true, image: true } },
    },
  });

  await prisma.activity.create({
    data: { issueId, userId: session.user.id, type: "COMMENT_ADDED", toValue: comment.id },
  });

  pusherServer
    .trigger(teamChannel(issue.teamId), "comment:created", {
      issueId,
      comment,
      createdBy: session.user.id,
    })
    .catch(console.error);

  return NextResponse.json(comment, { status: 201 });
}
