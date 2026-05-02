import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import type { IssueStatus, IssuePriority } from "@prisma/client";

const VALID_STATUSES = new Set(["BACKLOG", "TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "CANCELLED"]);
const VALID_PRIORITIES = new Set(["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"]);

function parseQuery(q: string) {
  const filters: {
    status?: IssueStatus;
    priority?: IssuePriority;
    assigneeMe?: boolean;
    project?: string;
    freeText: string;
  } = { freeText: "" };

  const parts = q.split(/\s+/);
  const freeTextParts: string[] = [];

  for (const part of parts) {
    if (part.startsWith("status:")) {
      const val = part.slice(7).toUpperCase().replace("-", "_");
      if (VALID_STATUSES.has(val)) filters.status = val as IssueStatus;
    } else if (part.startsWith("priority:")) {
      const val = part.slice(9).toUpperCase();
      if (VALID_PRIORITIES.has(val)) filters.priority = val as IssuePriority;
    } else if (part === "assignee:me") {
      filters.assigneeMe = true;
    } else if (part.startsWith("project:")) {
      filters.project = part.slice(8);
    } else if (part.trim()) {
      freeTextParts.push(part);
    }
  }

  filters.freeText = freeTextParts.join(" ");
  return filters;
}

export async function GET(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() ?? "";
  const teamId = searchParams.get("teamId") ?? "";

  if (!teamId) return NextResponse.json({ results: [] });

  const membership = await prisma.membership.findUnique({
    where: { teamId_userId: { teamId, userId: session.user.id } },
    include: { team: true },
  });
  if (!membership) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const teamSlug = membership.team.slug;

  if (!q) return NextResponse.json({ results: [] });

  const parsed = parseQuery(q);
  const term = parsed.freeText.trim();

  // Build issue filter
  const issueWhere = {
    teamId,
    deletedAt: null as null,
    ...(parsed.status && { status: parsed.status }),
    ...(parsed.priority && { priority: parsed.priority }),
    ...(parsed.assigneeMe && { assigneeId: session.user.id }),
    ...(parsed.project && {
      project: { name: { contains: parsed.project, mode: "insensitive" as const } },
    }),
    ...(term && { title: { contains: term, mode: "insensitive" as const } }),
  };

  const [issues, projects, members] = await Promise.all([
    prisma.issue.findMany({
      where: issueWhere,
      select: { id: true, title: true, status: true, priority: true },
      orderBy: { updatedAt: "desc" },
      take: 8,
    }),
    term
      ? prisma.project.findMany({
          where: {
            teamId,
            deletedAt: null,
            name: { contains: term, mode: "insensitive" },
          },
          select: { id: true, name: true, status: true },
          take: 3,
        })
      : Promise.resolve([]),
    term
      ? prisma.membership.findMany({
          where: {
            teamId,
            user: { name: { contains: term, mode: "insensitive" } },
          },
          include: { user: { select: { id: true, name: true } } },
          take: 3,
        })
      : Promise.resolve([]),
  ]);

  const results = [
    ...issues.map((i) => ({
      type: "issue",
      id: i.id,
      title: i.title,
      subtitle: i.status.replace(/_/g, " "),
      href: `/team/${teamSlug}/issues?open=${i.id}`,
    })),
    ...projects.map((p) => ({
      type: "project",
      id: p.id,
      title: p.name,
      subtitle: p.status.replace(/_/g, " "),
      href: `/team/${teamSlug}/projects/${p.id}`,
    })),
    ...members.map((m) => ({
      type: "member",
      id: m.user.id,
      title: m.user.name ?? m.user.id,
      subtitle: "member",
      href: `/team/${teamSlug}/members`,
    })),
  ];

  return NextResponse.json({ results });
}
