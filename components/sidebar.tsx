"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import type { MembershipRole } from "@prisma/client";

interface SidebarProps {
  team: {
    id: string;
    name: string;
    slug: string;
    projects: Array<{ id: string; name: string; slug?: string | null }>;
  };
  role: MembershipRole;
}

export function Sidebar({ team }: SidebarProps) {
  const pathname = usePathname();
  const base = `/team/${team.slug}`;

  const navItems = [
    { label: "Issues", href: `${base}/issues`, icon: "⊡" },
    { label: "Projects", href: `${base}/projects`, icon: "◫" },
    { label: "Cycles", href: `${base}/cycles`, icon: "↺" },
    { label: "Members", href: `${base}/members`, icon: "⊕" },
    { label: "Settings", href: `${base}/settings`, icon: "⚙" },
  ];

  return (
    <aside className="w-56 flex flex-col border-r border-neutral-800 bg-[#0f0f0f] h-full">
      {/* Team header */}
      <div className="px-3 py-3 border-b border-neutral-800">
        <button className="w-full flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-neutral-800 transition-colors text-left">
          <div className="w-6 h-6 rounded bg-indigo-500 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">
            {team.name[0].toUpperCase()}
          </div>
          <span className="text-sm font-medium text-white truncate">{team.name}</span>
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-2 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2.5 px-2 py-1.5 rounded-md text-sm transition-colors ${
                active
                  ? "bg-neutral-800 text-white"
                  : "text-neutral-400 hover:bg-neutral-800/60 hover:text-white"
              }`}
            >
              <span className="text-base leading-none">{item.icon}</span>
              {item.label}
            </Link>
          );
        })}

        {/* Projects */}
        {team.projects.length > 0 && (
          <div className="pt-3">
            <p className="px-2 pb-1 text-xs text-neutral-600 uppercase tracking-wider">
              Projects
            </p>
            {team.projects.map((project) => (
              <Link
                key={project.id}
                href={`${base}/projects/${project.id}`}
                className={`flex items-center gap-2.5 px-2 py-1.5 rounded-md text-sm transition-colors ${
                  pathname.includes(project.id)
                    ? "bg-neutral-800 text-white"
                    : "text-neutral-400 hover:bg-neutral-800/60 hover:text-white"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-indigo-400 flex-shrink-0" />
                <span className="truncate">{project.name}</span>
              </Link>
            ))}
          </div>
        )}
      </nav>

      {/* Sign out */}
      <div className="px-2 py-3 border-t border-neutral-800">
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-md text-sm text-neutral-500 hover:text-neutral-300 hover:bg-neutral-800/60 transition-colors"
        >
          <span>↩</span> Sign out
        </button>
      </div>
    </aside>
  );
}
