"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Search, FolderKanban, GitCommit, Bug, GitPullRequest, AlertTriangle, ListChecks } from "lucide-react";
import { Input } from "@/components/ui/input";
import { apiGet } from "@/lib/api-client";
import { cn } from "@/lib/utils";

interface SearchResult {
  kind: string;
  label: string;
  sub: string;
  href: string;
  external?: boolean;
}

const ICONS: Record<string, typeof Search> = {
  project: FolderKanban,
  feature: ListChecks,
  issue: Bug,
  commit: GitCommit,
  pull: GitPullRequest,
  incident: AlertTriangle,
};

/** Global search with a debounced dropdown of typed results. */
export function GlobalSearch({
  onNavigate,
  autoFocus = false,
}: {
  onNavigate?: () => void;
  autoFocus?: boolean;
} = {}) {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [debounced, setDebounced] = React.useState("");
  const containerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 250);
    return () => clearTimeout(t);
  }, [q]);

  React.useEffect(() => {
    function onClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const { data, isFetching } = useQuery({
    queryKey: ["search", debounced],
    queryFn: () => apiGet<{ results: SearchResult[] }>(`/api/search?q=${encodeURIComponent(debounced)}`),
    enabled: debounced.length >= 2,
  });

  const results = data?.results ?? [];

  function go(r: SearchResult) {
    setOpen(false);
    setQ("");
    if (r.external) window.open(r.href, "_blank");
    else router.push(r.href);
    onNavigate?.();
  }

  return (
    <div ref={containerRef} className="relative w-full max-w-md">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search projects, issues, commits…"
          className="pl-9"
        />
      </div>
      {open && debounced.length >= 2 && (
        <div className="absolute z-50 mt-2 w-full overflow-hidden rounded-lg border bg-popover shadow-lg">
          {isFetching && results.length === 0 ? (
            <p className="px-3 py-4 text-sm text-muted-foreground">Searching…</p>
          ) : results.length === 0 ? (
            <p className="px-3 py-4 text-sm text-muted-foreground">No results for “{debounced}”.</p>
          ) : (
            <div className="max-h-96 overflow-y-auto py-1">
              {results.map((r, i) => {
                const Icon = ICONS[r.kind] ?? Search;
                return (
                  <button
                    key={i}
                    onClick={() => go(r)}
                    className={cn(
                      "flex w-full items-center gap-3 px-3 py-2 text-left text-sm hover:bg-accent",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{r.label}</span>
                      <span className="block truncate text-xs text-muted-foreground">{r.sub}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
