"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

function slugify(str: string) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

export function OnboardingForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slug = slugify(name);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    setError(null);

    const res = await fetch("/api/teams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), slug }),
    });

    if (res.ok) {
      const data = await res.json();
      router.push(`/team/${data.slug}/issues`);
    } else {
      const data = await res.json();
      setError(data.error ?? "Something went wrong");
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <label className="block text-sm text-neutral-300" htmlFor="name">
          Workspace name
        </label>
        <input
          id="name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Acme Inc."
          required
          className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-lg text-white placeholder-neutral-500 focus:outline-none focus:border-neutral-500 text-sm"
        />
        {slug && (
          <p className="text-xs text-neutral-500">
            URL: <span className="text-neutral-400">linear-clone.app/team/{slug}</span>
          </p>
        )}
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <button
        type="submit"
        disabled={!name.trim() || loading}
        className="w-full px-4 py-2 bg-white text-black rounded-lg font-medium text-sm hover:bg-neutral-100 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {loading ? "Creating…" : "Create workspace"}
      </button>
    </form>
  );
}
