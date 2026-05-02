"use client";

import { useState } from "react";

interface Cycle {
  id: string;
  name: string;
  startDate: Date;
  endDate: Date;
  computedStatus: "UPCOMING" | "ACTIVE" | "COMPLETED";
  _count: { issues: number };
}

interface CyclesViewProps {
  cycles: Cycle[];
  teamId: string;
  teamSlug: string;
}

const STATUS_BADGE: Record<string, string> = {
  UPCOMING: "bg-neutral-700 text-neutral-300",
  ACTIVE:   "bg-emerald-900/60 text-emerald-400",
  COMPLETED: "bg-neutral-800 text-neutral-500",
};

export function CyclesView({ cycles: initialCycles, teamId }: CyclesViewProps) {
  const [cycles, setCycles] = useState(initialCycles);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ name: "", startDate: "", endDate: "" });
  const [creating, setCreating] = useState(false);

  async function createCycle() {
    if (!form.name.trim() || !form.startDate || !form.endDate || creating) return;
    setCreating(true);
    const res = await fetch("/api/cycles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        teamId,
        name: form.name.trim(),
        startDate: new Date(form.startDate).toISOString(),
        endDate: new Date(form.endDate).toISOString(),
      }),
    });
    if (res.ok) {
      const cycle = await res.json();
      const now = new Date();
      const start = new Date(cycle.startDate);
      const end = new Date(cycle.endDate);
      setCycles((prev) => [{
        ...cycle,
        computedStatus: now < start ? "UPCOMING" : now > end ? "COMPLETED" : "ACTIVE",
        _count: { issues: 0 },
      }, ...prev]);
      setForm({ name: "", startDate: "", endDate: "" });
      setShowCreate(false);
    }
    setCreating(false);
  }

  return (
    <>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-medium text-white">Cycles</h1>
          <span className="text-xs text-neutral-500">{cycles.length}</span>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 rounded-md text-xs text-neutral-300 transition-colors"
        >
          + New cycle
        </button>
      </div>

      {/* Create form */}
      {showCreate && (
        <div className="mb-6 p-4 bg-neutral-800/60 rounded-lg space-y-3">
          <input
            autoFocus
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Cycle name"
            className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded text-sm text-white outline-none"
          />
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-xs text-neutral-500 mb-1">Start date</label>
              <input
                type="date"
                value={form.startDate}
                onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded text-sm text-white outline-none"
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs text-neutral-500 mb-1">End date</label>
              <input
                type="date"
                value={form.endDate}
                onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
                className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded text-sm text-white outline-none"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={createCycle}
              disabled={creating}
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs rounded-md disabled:opacity-50"
            >
              Create
            </button>
            <button
              onClick={() => setShowCreate(false)}
              className="px-4 py-1.5 text-neutral-500 hover:text-neutral-300 text-xs"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {cycles.length === 0 && (
          <div className="flex items-center justify-center h-40 text-neutral-600 text-sm">
            No cycles yet
          </div>
        )}
        {cycles.map((c) => (
          <div key={c.id} className="flex items-center gap-4 px-4 py-3 bg-neutral-800/40 hover:bg-neutral-800/60 rounded-lg transition-colors">
            <div className="flex-1 min-w-0">
              <p className="text-sm text-white font-medium">{c.name}</p>
              <p className="text-xs text-neutral-500 mt-0.5">
                {new Date(c.startDate).toLocaleDateString()} – {new Date(c.endDate).toLocaleDateString()}
              </p>
            </div>
            <span className="text-xs text-neutral-500">{c._count.issues} issues</span>
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_BADGE[c.computedStatus]}`}>
              {c.computedStatus.toLowerCase()}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
