import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const q = searchParams.get("q")?.trim() ?? "";
  const teamId = searchParams.get("teamId") ?? "";

  if (!q || !teamId) return NextResponse.json({ results: [] });

  // Verify membership
  const membership = await prisma.membership.findUnique({
    where: { teamId_userId: { teamId, userId: session.user.id } },
    include: { team: true },
  });
  if (!membership) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const teamSlug = membership.team.slug;
  const term = q.toLowerCase();

  const [issues, projects, members] = await Promise.all([
    prisma.issue.findMany({
      where: {
        teamId,
        deletedAt: null,
        title: { contains: term, mode: "insensitive" },
      },
      select: { id: true, title: true, status: true },
      take: 5,
    }),
    prisma.project.findMany({
      where: {
        teamId,
        deletedAt: null,
        name: { contains: term, mode: "insensitive" },
      },
      select: { id: true, name: true },
      take: 3,
    }),
    prisma.membership.findMany({
      where: {
        teamId,
        user: { name: { contains: term, mode: "insensitive" } },
      },
      include: { user: { select: { id: true, name: true } } },
      take: 3,
    }),
  ]);

  const results = [
    ...issues.map((i) => ({
      type: "issue",
      id: i.id,
      title: i.title,
      subtitle: i.status.replace("_", " "),
      href: `/team/${teamSlug}/issues?open=${i.id}`,
    })),
    ...projects.map((p) => ({
      type: "project",
      id: p.id,
      title: p.name,
      href: `/team/${teamSlug}/projects/${p.id}`,
    })),
    ...members.map((m) => ({
      type: "member",
      id: m.user.id,
      title: m.user.name ?? m.user.id,
      href: `/team/${teamSlug}/members`,
    })),
  ];

  return NextResponse.json({ results });
}
