"use client";

import * as React from "react";
import { Search } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { GlobalSearch } from "./global-search";

/**
 * Compact search trigger that opens a centered command palette (⌘K / Ctrl-K).
 * Replaces the cramped inline search input in the top bar.
 */
export function SearchCommand() {
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Search"
        className="group inline-flex h-9 items-center gap-2 rounded-lg border border-border/70 bg-card/40 px-2.5 text-sm text-muted-foreground shadow-soft transition-colors hover:border-ring/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Search className="h-4 w-4" />
        <span className="hidden lg:inline">Search…</span>
        <kbd className="ml-4 hidden items-center rounded border border-border/70 bg-background px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground lg:inline-flex">
          ⌘K
        </kbd>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-[18%] translate-y-0 gap-0 p-3 sm:max-w-xl">
          <DialogTitle className="sr-only">Search</DialogTitle>
          <GlobalSearch autoFocus onNavigate={() => setOpen(false)} />
          <p className="mt-2 px-1 text-xs text-muted-foreground">
            Search projects, issues, commits and more.
          </p>
        </DialogContent>
      </Dialog>
    </>
  );
}
