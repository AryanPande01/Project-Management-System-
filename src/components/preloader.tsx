"use client";

import * as React from "react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

const GREETINGS = ["Hello", "नमस्ते", "Hola", "Bonjour", "こんにちは", "Ciao"];

/**
 * First-load greeting screen. Cycles a few languages, then fades out — and can
 * always be dismissed by clicking anywhere (or Enter / Esc), so it can never
 * block the app. Shows once per browser session; skipped for reduced motion.
 */
export function Preloader() {
  const [visible, setVisible] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);
  const [idx, setIdx] = React.useState(0);

  // Decide whether to show. (No timers here, so Strict-Mode double-invoke can't
  // leave the overlay stuck without a scheduled dismiss.)
  React.useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    if (sessionStorage.getItem("devhub-greeted")) return;
    sessionStorage.setItem("devhub-greeted", "1");
    setVisible(true);
  }, []);

  const dismiss = React.useCallback(() => {
    setLeaving(true);
    window.setTimeout(() => setVisible(false), 450);
  }, []);

  // While visible: keep cycling the greetings and WAIT for the user. There is no
  // auto-dismiss — the splash stays until the user clicks (or presses a key), so
  // it greets in each language on a loop until then. It can never get "stuck"
  // because the overlay is always click/keyboard dismissible.
  React.useEffect(() => {
    if (!visible) return;
    const rotate = window.setInterval(
      () => setIdx((i) => (i + 1) % GREETINGS.length),
      700,
    );
    return () => window.clearInterval(rotate);
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Continue to DevHub"
      onClick={dismiss}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " " || e.key === "Escape") dismiss();
      }}
      className={cn(
        "fixed inset-0 z-[100] flex cursor-pointer flex-col items-center justify-center bg-background transition-opacity duration-500",
        leaving ? "pointer-events-none opacity-0" : "opacity-100",
      )}
    >
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-3xl" />

      <div className="relative flex flex-col items-center gap-7">
        <Logo size={46} />
        <p key={idx} className="animate-fade-up font-mono text-4xl font-semibold tracking-tight sm:text-5xl">
          {GREETINGS[idx]}
          <span className="text-primary">.</span>
        </p>
      </div>

      <p className="absolute bottom-10 animate-pulse text-[11px] uppercase tracking-[0.25em] text-muted-foreground">
        Click anywhere to continue
      </p>
    </div>
  );
}
