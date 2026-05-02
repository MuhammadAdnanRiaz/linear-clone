import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";

const CreateCycleSchema = z.object({
  teamId: z.string().cuid(),
  name: z.string().min(1).max(200),
  description: z.string().optional(),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
});

export async function GET(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const teamId = searchParams.get("teamId");
  if (!teamId) return NextResponse.json({ error: "teamId required" }, { status: 400 });

  const membership = await prisma.membership.findUnique({
    where: { teamId_userId: { teamId, userId: session.user.id } },
  });
  if (!membership) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const now = new Date();
  const cycles = await prisma.cycle.findMany({
    where: { teamId, deletedAt: null },
    include: {
      _count: { select: { issues: { where: { deletedAt: null } } } },
    },
    orderBy: { startDate: "desc" },
  });

  // Compute status dynamically (override stored status)
  const cyclesWithStatus = cycles.map((c) => ({
    ...c,
    computedStatus:
      now < new Date(c.startDate)
        ? "UPCOMING"
        : now > new Date(c.endDate)
        ? "COMPLETED"
        : "ACTIVE",
  }));

  return NextResponse.json(cyclesWithStatus);
}

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = CreateCycleSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const { teamId, startDate, endDate, ...rest } = parsed.data;

  const membership = await prisma.membership.findUnique({
    where: { teamId_userId: { teamId, userId: session.user.id } },
  });
  if (!membership) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const cycle = await prisma.cycle.create({
    data: {
      teamId,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      ...rest,
    },
  });

  return NextResponse.json(cycle, { status: 201 });
}
