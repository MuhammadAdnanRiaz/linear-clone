import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { AppShell } from "@/components/app-shell";

interface TeamLayoutProps {
  children: React.ReactNode;
  params: Promise<{ teamSlug: string }>;
}

export default async function TeamLayout({ children, params }: TeamLayoutProps) {
  const [session, { teamSlug }] = await Promise.all([auth(), params]);
  if (!session) redirect("/login");

  const membership = await prisma.membership.findFirst({
    where: {
      userId: session.user.id,
      team: { slug: teamSlug, deletedAt: null },
    },
    include: {
      team: {
        include: {
          projects: { where: { deletedAt: null }, orderBy: { name: "asc" } },
        },
      },
    },
  });

  if (!membership) redirect("/");

  return (
    <AppShell teamSlug={teamSlug} teamId={membership.team.id}>
      <div className="flex h-screen overflow-hidden bg-[#0f0f0f]">
        <Sidebar team={membership.team} role={membership.role} />
        <main className="flex-1 overflow-y-auto flex flex-col">{children}</main>
      </div>
    </AppShell>
  );
}
