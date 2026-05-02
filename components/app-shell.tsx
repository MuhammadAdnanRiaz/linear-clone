"use client";

import { useEffect, useState } from "react";
import { CommandPalette } from "./command-palette";

interface AppShellProps {
  children: React.ReactNode;
  teamSlug: string;
  teamId: string;
}

export function AppShell({ children, teamSlug, teamId }: AppShellProps) {
  const [showPalette, setShowPalette] = useState(false);
  const [showCreateIssue, setShowCreateIssue] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setShowPalette((s) => !s);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <>
      {children}
      {showPalette && (
        <CommandPalette
          teamSlug={teamSlug}
          teamId={teamId}
          onClose={() => setShowPalette(false)}
          onCreateIssue={() => setShowCreateIssue(true)}
        />
      )}
      {showCreateIssue && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center"
          onClick={() => setShowCreateIssue(false)}
        >
          <div className="bg-neutral-900 p-4 rounded-xl text-neutral-400 text-sm">
            Navigate to Issues page and press <kbd className="bg-neutral-800 px-1 rounded">C</kbd>
          </div>
        </div>
      )}
    </>
  );
}
