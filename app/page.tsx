import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

export default async function Home() {
  const session = await auth();
  if (!session) redirect("/login");

  // Redirect to the user's active team or team setup
  const membership = await prisma.membership.findFirst({
    where: { userId: session.user.id, team: { deletedAt: null } },
    include: { team: true },
    orderBy: { createdAt: "asc" },
  });

  if (!membership) {
    redirect("/onboarding");
  }

  redirect(`/team/${membership.team.slug}/issues`);
}
