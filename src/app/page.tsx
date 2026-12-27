import Link from "next/link";
import { ArrowRight, ShieldCheck, Check } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <Hero />
      <LogosStrip />
      <FeatureBento />
      <ReliabilityBand />
      <CtaBand />
      <SiteFooter />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Header                                                                      */
/* -------------------------------------------------------------------------- */
function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
        <Logo />
        <nav className="hidden items-center gap-7 text-sm text-muted-foreground lg:flex">
          <a href="#features" className="transition-colors hover:text-foreground">Features</a>
          <a href="#reliability" className="transition-colors hover:text-foreground">Reliability</a>
          <a href="#ai" className="transition-colors hover:text-foreground">AI</a>
        </nav>
        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          <Button variant="ghost" asChild className="hidden sm:inline-flex">
            <Link href="/login">Sign in</Link>
          </Button>
          <Button asChild>
            <Link href="/register">
              Get started <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}

/* -------------------------------------------------------------------------- */
/* Hero — clear value prop + a live Projects board so it's obvious what this is */
/* -------------------------------------------------------------------------- */
function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_80%_60%_at_50%_0%,black,transparent)] opacity-[0.3]" />
      <div className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[48rem] -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />

      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-[1.02fr_1fr] lg:gap-12 lg:py-28">
        {/* Copy */}
        <div className="max-w-xl animate-fade-up">
          <span className="inline-flex items-center gap-2 rounded-full border border-border/70 bg-card/60 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-75" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-success" />
            </span>
            Developer project operations
          </span>

          <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-[3.5rem]">
            One dashboard for every project you{" "}
            <span className="text-primary">ship</span>.
          </h1>

          <p className="mt-5 text-pretty text-lg leading-relaxed text-muted-foreground">
            DevHub brings your repositories, deployments, uptime and incidents into
            a single view — so you always know what you&apos;re running and whether
            it&apos;s healthy. With an AI that can actually answer questions about your
            projects.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button size="lg" asChild>
              <Link href="/register">
                Start free <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/login">View live demo</Link>
            </Button>
          </div>

          <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {["GitHub sync", "Uptime monitoring", "Incident alerts", "AI insights"].map((f) => (
              <span key={f} className="inline-flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-primary" />
                {f}
              </span>
            ))}
          </div>
        </div>

        {/* Live projects board */}
        <div className="relative animate-fade-up [animation-delay:120ms]">
          <div className="pointer-events-none absolute -inset-4 rounded-[2rem] bg-primary/5 blur-2xl" />
          <ProjectsBoard />
        </div>
      </div>
    </section>
  );
}

type Status = "Healthy" | "Degraded" | "Down";

const STATUS_STYLE: Record<Status, { dot: string; badge: string }> = {
  Healthy: { dot: "bg-success", badge: "bg-success/15 text-success" },
  Degraded: { dot: "bg-warning", badge: "bg-warning/15 text-warning" },
  Down: { dot: "bg-destructive", badge: "bg-destructive/15 text-destructive" },
};

/** The product's core view, shown as a believable window so visitors instantly
 *  understand: DevHub tracks your projects and their health. */
function ProjectsBoard() {
  const projects: { name: string; stack: string; status: Status; uptime: string; deploy: string }[] = [
    { name: "Checkout Service", stack: "Go", status: "Healthy", uptime: "99.99%", deploy: "2h ago" },
    { name: "Recommender", stack: "Python", status: "Degraded", uptime: "99.3%", deploy: "6h ago" },
    { name: "Inventory API", stack: "TypeScript", status: "Healthy", uptime: "100%", deploy: "5h ago" },
    { name: "Email Worker", stack: "Rust", status: "Down", uptime: "97.4%", deploy: "1d ago" },
  ];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft-lg">
      {/* window chrome */}
      <div className="flex items-center gap-2 border-b border-border/70 bg-background/40 px-4 py-3">
        <span className="h-3 w-3 rounded-full bg-destructive/70" />
        <span className="h-3 w-3 rounded-full bg-warning/70" />
        <span className="h-3 w-3 rounded-full bg-success/70" />
        <span className="ml-2 font-mono text-[11px] text-muted-foreground">devhub.app/projects</span>
        <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-medium text-primary">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" /> Live
        </span>
      </div>

      <div className="p-4">
        <div className="mb-3 flex items-baseline justify-between px-1">
          <h3 className="text-sm font-semibold">Projects</h3>
          <span className="font-mono text-[11px] text-muted-foreground">4 tracked · 2 healthy</span>
        </div>

        <div className="space-y-2">
          {projects.map((p) => {
            const s = STATUS_STYLE[p.status];
            return (
              <div
                key={p.name}
                className="flex items-center justify-between rounded-xl border border-border/50 bg-background/40 px-3 py-2.5"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${s.dot}`} />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{p.name}</span>
                    <span className="block truncate font-mono text-[10px] text-muted-foreground">
                      {p.stack} · deploy {p.deploy}
                    </span>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">{p.uptime}</span>
                  <span className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${s.badge}`}>
                    {p.status}
                  </span>
                </span>
              </div>
            );
          })}
        </div>

        {/* mini commit-activity footer with a second (teal) accent */}
        <div className="mt-4 flex items-center justify-between rounded-xl border border-border/50 bg-background/40 px-3 py-2.5">
          <span className="text-xs text-muted-foreground">Commit activity · 7d</span>
          <AreaChart className="h-8 w-40" />
          <span className="font-mono text-[11px] text-primary">+42</span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Logos / credibility strip                                                   */
/* -------------------------------------------------------------------------- */
function LogosStrip() {
  const items = ["GitHub", "Vercel", "Render", "Railway", "Neon", "Gemini"];
  return (
    <section className="border-y border-border/60 bg-card/30">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-10 gap-y-3 px-5 py-6">
        <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
          Plugs into your stack
        </span>
        {items.map((i) => (
          <span key={i} className="text-sm font-medium text-muted-foreground/80">{i}</span>
        ))}
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Feature bento                                                               */
/* -------------------------------------------------------------------------- */
function FeatureBento() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-5 py-20 lg:py-28">
      <div className="max-w-2xl">
        <p className="font-mono text-xs uppercase tracking-wider text-primary">{"// everything in one place"}</p>
        <h2 className="mt-3 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          Built for how developers actually work
        </h2>
        <p className="mt-3 text-pretty text-muted-foreground">
          Stop juggling GitHub tabs, hosting dashboards, uptime tools and scattered notes.
          DevHub brings the signal together.
        </p>
      </div>

      <div className="mt-12 grid auto-rows-[1fr] gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <Tile className="lg:col-span-3" title="GitHub, synced" desc="Commits, branches, PRs and issues pulled in automatically over OAuth or a token.">
          <div className="mt-4 space-y-1.5 font-mono text-[11px]">
            {[
              ["a1b9f2", "fix: debounce project search"],
              ["7c4e0d", "feat: incident auto-resolve"],
              ["e2f8a1", "chore: bump prisma to 5.22"],
            ].map(([sha, msg]) => (
              <div key={sha} className="flex items-center gap-2 rounded-md border border-border/50 bg-background/40 px-2.5 py-1.5">
                <span className="rounded bg-primary/15 px-1.5 py-0.5 text-primary">{sha}</span>
                <span className="truncate text-muted-foreground">{msg}</span>
              </div>
            ))}
          </div>
        </Tile>

        <Tile className="lg:col-span-3" title="Uptime monitoring" desc="Server-side health checks measure response time and track 24h / 7d / 30d uptime.">
          <div className="mt-4 flex items-end justify-between gap-4">
            <div>
              <p className="text-3xl font-semibold text-primary">99.94%</p>
              <p className="text-[11px] text-muted-foreground">last 30 days</p>
            </div>
            <AreaChart className="h-14 w-40" />
          </div>
        </Tile>

        <Tile className="lg:col-span-4" title="An AI that knows your projects" desc="Grounded in your real data — it answers from tools, labels Known vs Inference vs Suggestion, and never invents project facts.">
          <div className="mt-4 space-y-2 text-xs">
            <div className="ml-auto w-fit max-w-[80%] rounded-xl rounded-br-sm bg-primary px-3 py-1.5 text-primary-foreground">
              What should I work on next?
            </div>
            <div className="w-fit max-w-[90%] rounded-xl rounded-bl-sm border border-border/60 bg-background/50 px-3 py-2 text-muted-foreground">
              <span className="font-semibold text-foreground">Suggestion —</span> resolve the duplicate-recommendation bug; it&apos;s your only open High-priority issue.
            </div>
          </div>
        </Tile>

        <Tile className="lg:col-span-2" title="Analytics" desc="Velocity, deploy success, reliability.">
          <div className="mt-4 flex h-16 items-end gap-1.5">
            {[40, 65, 52, 80, 48, 72, 95, 60, 85].map((h, i) => (
              <div
                key={i}
                className="flex-1 rounded-sm bg-primary/70"
                style={{ height: `${h}%`, opacity: 0.4 + (h / 100) * 0.6 }}
              />
            ))}
          </div>
        </Tile>

        <Tile className="lg:col-span-3" title="Incident detection" desc="Thresholds open incidents on failure and resolve them on recovery — full timeline kept.">
          <div className="mt-4 space-y-1.5 font-mono text-[11px]">
            {[
              ["14:32", "health check failed", "down"],
              ["14:34", "incident opened", "down"],
              ["14:41", "service recovered", "ok"],
            ].map(([t, label, tone]) => (
              <div key={t} className="flex items-center gap-2.5">
                <span className="w-9 text-muted-foreground">{t}</span>
                <span className={"h-1.5 w-1.5 rounded-full " + (tone === "ok" ? "bg-success" : "bg-destructive")} />
                <span className="text-muted-foreground">{label}</span>
              </div>
            ))}
          </div>
        </Tile>

        <Tile className="lg:col-span-3" title="One notification center" desc="Incidents, deployments, GitHub activity and AI insights — in a single, quiet feed.">
          <div className="mt-4 space-y-1.5 text-xs">
            {["Incident resolved · Email Worker", "Deploy succeeded · Checkout Service", "3 commits synced · Inventory API"].map((n) => (
              <div key={n} className="flex items-center gap-2 rounded-md border border-border/50 bg-background/40 px-2.5 py-1.5 text-muted-foreground">
                <span className="h-1.5 w-1.5 rounded-full bg-[hsl(var(--teal))]" />
                <span className="truncate">{n}</span>
              </div>
            ))}
          </div>
        </Tile>
      </div>
    </section>
  );
}

function Tile({
  className = "",
  title,
  desc,
  children,
}: {
  className?: string;
  title: string;
  desc: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={
        "group flex flex-col rounded-2xl border border-border/70 bg-card p-5 shadow-soft transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-soft-md motion-reduce:transition-none motion-reduce:hover:translate-y-0 " +
        className
      }
    >
      <h3 className="font-semibold tracking-tight">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{desc}</p>
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Reliability band                                                            */
/* -------------------------------------------------------------------------- */
function ReliabilityBand() {
  const points = [
    "Configurable check interval & failure thresholds",
    "Auto incident after N consecutive failures",
    "Automatic recovery detection & resolution",
    "Uptime %, response-time trends & downtime totals",
  ];
  return (
    <section id="reliability" className="border-y border-border/60 bg-card/30">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-2 lg:py-24">
        <div className="max-w-lg">
          <p className="font-mono text-xs uppercase tracking-wider text-primary">{"// reliability"}</p>
          <h2 className="mt-3 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
            Know the moment something breaks
          </h2>
          <p className="mt-3 text-pretty text-muted-foreground">
            DevHub watches services you&apos;ve already deployed anywhere — Vercel, Render,
            Railway. Checks run server-side on a schedule, never from the browser.
          </p>
          <ul className="mt-6 space-y-3">
            {points.map((p) => (
              <li key={p} className="flex items-start gap-3 text-sm">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary">
                  <Check className="h-3 w-3" />
                </span>
                <span className="text-muted-foreground">{p}</span>
              </li>
            ))}
          </ul>
        </div>

        <div id="ai" className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-medium">
              <ShieldCheck className="h-4 w-4 text-primary" /> Service health
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">last 90 days</span>
          </div>
          <div className="mt-4 flex h-10 items-stretch gap-[3px]">
            {Array.from({ length: 48 }).map((_, i) => {
              const down = i === 20 || i === 33;
              return (
                <div
                  key={i}
                  className={"flex-1 rounded-[2px] " + (down ? "bg-destructive/80" : "bg-success/70")}
                />
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
            <span>90 days ago</span>
            <span className="text-primary">99.94% uptime</span>
            <span>today</span>
          </div>
          <div className="mt-5 space-y-2 border-t border-border/60 pt-4 text-sm">
            {[
              ["14:32", "Health check failed", false],
              ["14:34", "Incident created", false],
              ["14:41", "Service recovered · resolved", true],
            ].map(([t, label, ok]) => (
              <div key={t as string} className="flex items-center gap-3">
                <span className="w-10 font-mono text-xs text-muted-foreground">{t}</span>
                <span className={"h-2 w-2 rounded-full " + (ok ? "bg-success" : "bg-destructive")} />
                <span className="text-muted-foreground">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* CTA                                                                         */
/* -------------------------------------------------------------------------- */
function CtaBand() {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-grid [mask-image:radial-gradient(ellipse_60%_80%_at_50%_50%,black,transparent)] opacity-30" />
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-[40rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative mx-auto max-w-3xl px-5 py-24 text-center">
        <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          Put your projects on autopilot
        </h2>
        <p className="mx-auto mt-3 max-w-md text-pretty text-muted-foreground">
          Create a free account and connect your first repository in minutes.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button size="lg" asChild>
            <Link href="/register">
              Create free account <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/login">Sign in</Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Footer                                                                      */
/* -------------------------------------------------------------------------- */
function SiteFooter() {
  return (
    <footer className="border-t border-border/60">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 text-sm text-muted-foreground sm:flex-row">
        <Logo size={20} />
        <p>Connect GitHub, monitor services, catch incidents — in one place.</p>
        <div className="flex gap-5">
          <Link href="/login" className="transition-colors hover:text-foreground">Sign in</Link>
          <Link href="/register" className="transition-colors hover:text-foreground">Get started</Link>
        </div>
      </div>
    </footer>
  );
}

/* -------------------------------------------------------------------------- */
/* Inline SVG area chart (lime → teal, no deps)                                */
/* -------------------------------------------------------------------------- */
function AreaChart({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 96" className={className} preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="areaFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.3" />
          <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="areaStroke" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="hsl(var(--teal))" />
          <stop offset="100%" stopColor="hsl(var(--primary))" />
        </linearGradient>
      </defs>
      <path
        d="M0,74 C34,66 52,42 84,48 C116,54 132,24 168,32 C204,40 226,16 262,26 C292,33 308,22 320,28 L320,96 L0,96 Z"
        fill="url(#areaFill)"
      />
      <path
        d="M0,74 C34,66 52,42 84,48 C116,54 132,24 168,32 C204,40 226,16 262,26 C292,33 308,22 320,28"
        fill="none"
        stroke="url(#areaStroke)"
        strokeWidth="2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
