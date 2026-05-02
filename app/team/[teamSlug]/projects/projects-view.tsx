"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ProjectStatus } from "@prisma/client";

interface Project {
  id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  color: string | null;
  icon: string | null;
  targetDate: Date | null;
  _count: { issues: number };
}

interface ProjectsViewProps {
  projects: Project[];
  teamId: string;
  teamSlug: string;
}

const STATUS_COLOR: Record<ProjectStatus, string> = {
  PLANNED: "bg-neutral-500",
  IN_PROGRESS: "bg-amber-500",
  PAUSED: "bg-neutral-600",
  COMPLETED: "bg-emerald-500",
  CANCELLED: "bg-red-500",
};

export function ProjectsView({ projects: initialProjects, teamId, teamSlug }: ProjectsViewProps) {
  const [projects, setProjects] = useState(initialProjects);
  const [view, setView] = useState<"list" | "board">("list");
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const router = useRouter();

  async function createProject() {
    if (!newName.trim() || creating) return;
    setCreating(true);
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ teamId, name: newName.trim() }),
    });
    if (res.ok) {
      const project = await res.json();
      setProjects((prev) => [{ ...project, _count: { issues: 0 } }, ...prev]);
      setNewName("");
      setShowCreate(false);
    }
    setCreating(false);
  }

  const grouped = view === "board"
    ? (["PLANNED", "IN_PROGRESS", "COMPLETED"] as ProjectStatus[]).map((status) => ({
        status,
        items: projects.filter((p) => p.status === status),
      }))
    : null;

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-medium text-white">Projects</h1>
          <span className="text-xs text-neutral-500">{projects.length}</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-md border border-neutral-700 overflow-hidden">
            <button
              onClick={() => setView("list")}
              className={`px-2.5 py-1 text-xs transition-colors ${view === "list" ? "bg-neutral-700 text-white" : "text-neutral-500 hover:text-neutral-300"}`}
            >
              List
            </button>
            <button
              onClick={() => setView("board")}
              className={`px-2.5 py-1 text-xs transition-colors ${view === "board" ? "bg-neutral-700 text-white" : "text-neutral-500 hover:text-neutral-300"}`}
            >
              Board
            </button>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 rounded-md text-xs text-neutral-300 transition-colors"
          >
            + New project
          </button>
        </div>
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="mb-4 flex items-center gap-2">
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") createProject();
              if (e.key === "Escape") setShowCreate(false);
            }}
            placeholder="Project name"
            className="flex-1 px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-sm text-white outline-none focus:border-neutral-500"
          />
          <button
            onClick={createProject}
            disabled={!newName.trim() || creating}
            className="px-3 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs rounded-md disabled:opacity-50"
          >
            Create
          </button>
          <button
            onClick={() => setShowCreate(false)}
            className="px-3 py-2 text-neutral-500 hover:text-neutral-300 text-xs"
          >
            Cancel
          </button>
        </div>
      )}

      {/* List view */}
      {view === "list" && (
        <div className="space-y-2">
          {projects.length === 0 && (
            <div className="flex items-center justify-center h-40 text-neutral-600 text-sm">
              No projects yet
            </div>
          )}
          {projects.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-3 px-4 py-3 bg-neutral-800/40 hover:bg-neutral-800/70 rounded-lg cursor-pointer transition-colors"
              onClick={() => router.push(`/team/${teamSlug}/projects/${p.id}`)}
            >
              <div
                className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${STATUS_COLOR[p.status]}`}
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white font-medium truncate">{p.name}</p>
                {p.description && (
                  <p className="text-xs text-neutral-500 truncate">{p.description}</p>
                )}
              </div>
              <span className="text-xs text-neutral-500">{p._count.issues} issues</span>
              <span className="text-xs text-neutral-600 capitalize">{p.status.replace("_", " ").toLowerCase()}</span>
            </div>
          ))}
        </div>
      )}

      {/* Board view */}
      {view === "board" && grouped && (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {grouped.map(({ status, items }) => (
            <div key={status} className="flex-shrink-0 w-72">
              <div className="flex items-center gap-2 mb-3">
                <div className={`w-2 h-2 rounded-full ${STATUS_COLOR[status as ProjectStatus]}`} />
                <span className="text-xs font-medium text-neutral-400 uppercase tracking-wider">
                  {status.replace("_", " ")}
                </span>
                <span className="text-xs text-neutral-600">{items.length}</span>
              </div>
              <div className="space-y-2">
                {items.map((p) => (
                  <div
                    key={p.id}
                    className="px-4 py-3 bg-neutral-800/60 hover:bg-neutral-800 rounded-lg cursor-pointer transition-colors"
                    onClick={() => router.push(`/team/${teamSlug}/projects/${p.id}`)}
                  >
                    <p className="text-sm text-white font-medium">{p.name}</p>
                    <p className="text-xs text-neutral-500 mt-1">{p._count.issues} issues</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
