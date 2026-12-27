/**
 * ============================================================================
 * DevHub — Database Seed (Demo Mode data)
 * ----------------------------------------------------------------------------
 * Creates a realistic, self-contained demo workspace so a recruiter can click
 * "Explore Demo" and immediately see a fully-populated product — WITHOUT any
 * GitHub connection or AI key. All GitHub-style data (repos, commits, PRs) is
 * synthesized locally so the demo works offline.
 *
 * Idempotent: it deletes and recreates the demo user each run.
 *
 * Run with:  npm run db:seed
 * ============================================================================
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_EMAIL = process.env.DEMO_EMAIL || "demo@devhub.dev";
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || "demodemo";

const now = Date.now();
const HOUR = 3600 * 1000;
const DAY = 24 * HOUR;
const ago = (ms: number) => new Date(now - ms);
const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const sha = () => Math.random().toString(16).slice(2, 42).padEnd(40, "0");

async function main() {
  console.log("🌱 Seeding demo data…");

  // Reset demo user (cascades to all owned data).
  await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });

  const user = await prisma.user.create({
    data: {
      email: DEMO_EMAIL,
      name: "Aryan Sharma",
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 10),
      isDemo: true,
      settings: { create: { failureThreshold: 3, recoveryThreshold: 2, healthCheckIntervalSec: 300 } },
    },
  });
  console.log(`   Demo user: ${user.email} / ${DEMO_PASSWORD}`);

  // ---------------------------------------------------------------------------
  // Project definitions
  // ---------------------------------------------------------------------------
  const projects = [
    {
      name: "MovieVerse", color: "#ec4899", status: "DEPLOYED",
      description: "A movie recommendation platform with personalized rankings and watchlists.",
      techStack: ["Next.js", "TypeScript", "PostgreSQL", "Prisma", "Tailwind CSS"],
      repo: "aryan/movieverse", language: "TypeScript", stars: 128, forks: 22,
      frontendUrl: "https://movieverse.vercel.app", backendUrl: "https://movieverse-api.onrender.com",
      health: "HEALTHY",
    },
    {
      name: "GitHub Analyzer", color: "#6366f1", status: "DEVELOPMENT",
      description: "Analyze GitHub repositories for contribution patterns and code health.",
      techStack: ["FastAPI", "Python", "PostgreSQL", "React"],
      repo: "aryan/github-analyzer", language: "Python", stars: 96, forks: 14,
      frontendUrl: "https://gh-analyzer.vercel.app", backendUrl: "https://gh-analyzer-api.onrender.com",
      health: "DEGRADED",
    },
    {
      name: "Seat Allocation System", color: "#10b981", status: "DEPLOYED",
      description: "Exam seat allocation engine with conflict-free scheduling.",
      techStack: ["Node.js", "Express", "PostgreSQL", "React"],
      repo: "aryan/seat-allocation", language: "JavaScript", stars: 54, forks: 9,
      frontendUrl: "https://seatalloc.vercel.app", backendUrl: "https://seatalloc-api.onrender.com",
      health: "HEALTHY",
    },
    {
      name: "AI Mentor", color: "#f59e0b", status: "MAINTENANCE",
      description: "An AI-powered study mentor that plans and tracks learning goals.",
      techStack: ["Next.js", "TypeScript", "Gemini", "PostgreSQL"],
      repo: "aryan/ai-mentor", language: "TypeScript", stars: 210, forks: 40,
      frontendUrl: "https://ai-mentor.vercel.app", backendUrl: "https://ai-mentor-api.onrender.com",
      health: "DOWN", // active incident
    },
    {
      name: "Banking System", color: "#3b82f6", status: "DEPLOYED",
      description: "A secure banking backend with accounts, transfers, and audit logs.",
      techStack: ["Spring Boot", "Java", "PostgreSQL"],
      repo: "aryan/banking-system", language: "Java", stars: 71, forks: 12,
      frontendUrl: "https://bank-demo.vercel.app", backendUrl: "https://bank-api.onrender.com",
      health: "HEALTHY",
    },
    {
      name: "DevHub", color: "#8b5cf6", status: "DEVELOPMENT",
      description: "This very platform — a developer project operations dashboard.",
      techStack: ["Next.js", "TypeScript", "Prisma", "PostgreSQL", "Tailwind CSS"],
      repo: "aryan/devhub", language: "TypeScript", stars: 342, forks: 58,
      frontendUrl: "https://devhub.vercel.app", backendUrl: "https://devhub.vercel.app/api/health",
      health: "HEALTHY",
    },
  ] as const;

  const commitMessages = [
    "Improve recommendation filtering", "Fix authentication issue", "Add response caching",
    "Refactor service layer", "Update dependencies", "Fix pagination bug",
    "Add rate limiting middleware", "Improve error handling", "Optimize DB queries",
    "Add unit tests for auth", "Fix CORS configuration", "Add health check endpoint",
    "Improve loading states", "Fix dark mode contrast", "Add webhook signature verification",
  ];

  let slugCounter: Record<string, number> = {};
  function slugify(name: string) {
    const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    slugCounter[base] = (slugCounter[base] ?? 0) + 1;
    return slugCounter[base] > 1 ? `${base}-${slugCounter[base]}` : base;
  }

  for (const p of projects) {
    const project = await prisma.project.create({
      data: {
        userId: user.id, name: p.name, slug: slugify(p.name), description: p.description,
        status: p.status as any, techStack: [...p.techStack], color: p.color, isDemo: true,
        githubRepoUrl: `https://github.com/${p.repo}`,
        frontendUrl: p.frontendUrl, backendUrl: p.backendUrl,
        documentationUrl: `https://github.com/${p.repo}#readme`,
        createdAt: ago(rand(60, 200) * DAY),
      },
    });

    // Repository + commits + PRs (synthetic, offline-friendly)
    const repository = await prisma.repository.create({
      data: {
        projectId: project.id, fullName: p.repo, name: p.repo.split("/")[1], owner: p.repo.split("/")[0],
        description: p.description, defaultBranch: "main", htmlUrl: `https://github.com/${p.repo}`,
        language: p.language, stars: p.stars, forks: p.forks, openIssues: rand(3, 12),
        watchers: rand(10, 60), lastSyncedAt: ago(2 * HOUR),
        githubCreatedAt: ago(rand(200, 400) * DAY), githubUpdatedAt: ago(rand(1, 5) * HOUR),
      },
    });

    const commitCount = rand(8, 16);
    for (let i = 0; i < commitCount; i++) {
      const s = sha();
      await prisma.commit.create({
        data: {
          repositoryId: repository.id, sha: s, shortSha: s.slice(0, 7),
          message: commitMessages[rand(0, commitMessages.length - 1)],
          authorName: "Aryan", authorDate: ago(rand(1, 14) * DAY + rand(0, 23) * HOUR),
          htmlUrl: `https://github.com/${p.repo}/commit/${s}`, branch: "main",
        },
      });
    }

    for (let i = 0; i < rand(2, 5); i++) {
      const merged = Math.random() > 0.4;
      const number = i + 1;
      const created = ago(rand(2, 20) * DAY);
      await prisma.pullRequest.create({
        data: {
          repositoryId: repository.id, number,
          title: ["Add watchlist feature", "Refactor auth middleware", "Improve caching", "Fix flaky tests", "Add analytics dashboard"][i % 5],
          state: merged ? "closed" : "open", merged, author: "Aryan",
          htmlUrl: `https://github.com/${p.repo}/pull/${number}`, headRef: `feature/pr-${number}`, baseRef: "main",
          createdAt: created, updatedAt: ago(rand(1, 3) * DAY),
          mergedAt: merged ? ago(rand(1, 5) * DAY) : null, closedAt: merged ? ago(rand(1, 5) * DAY) : null,
        },
      });
    }

    // Features (completed / in progress / planned)
    const featureSets: Record<string, { title: string; status: string; priority: string }[]> = {
      MovieVerse: [
        { title: "Authentication", status: "COMPLETED", priority: "HIGH" },
        { title: "Recommendation filtering", status: "COMPLETED", priority: "HIGH" },
        { title: "Recommendation history", status: "COMPLETED", priority: "MEDIUM" },
        { title: "Watchlist", status: "IN_PROGRESS", priority: "HIGH" },
        { title: "AI recommendation ranking", status: "PLANNED", priority: "MEDIUM" },
        { title: "Collaborative filtering", status: "PLANNED", priority: "LOW" },
      ],
      "AI Mentor": [
        { title: "Goal planning", status: "COMPLETED", priority: "HIGH" },
        { title: "Progress tracking", status: "COMPLETED", priority: "MEDIUM" },
        { title: "AI chat tutor", status: "IN_PROGRESS", priority: "CRITICAL" },
        { title: "Spaced repetition", status: "PLANNED", priority: "MEDIUM" },
      ],
    };
    const defaultFeatures = [
      { title: "Core API", status: "COMPLETED", priority: "HIGH" },
      { title: "Dashboard UI", status: "COMPLETED", priority: "MEDIUM" },
      { title: "Export reports", status: "IN_PROGRESS", priority: "MEDIUM" },
      { title: "Public API", status: "PLANNED", priority: "LOW" },
    ];
    const features = featureSets[p.name] ?? defaultFeatures;
    for (const [idx, f] of features.entries()) {
      await prisma.feature.create({
        data: {
          projectId: project.id, title: f.title, status: f.status as any, priority: f.priority as any,
          order: idx, completedAt: f.status === "COMPLETED" ? ago(rand(1, 30) * DAY) : null,
          description: "",
        },
      });
    }

    // Issues (mix of statuses to total ~23 open across all projects)
    const issueTitles = [
      { t: "Duplicate recommendations appear", type: "BUG", pr: "HIGH" },
      { t: "Slow response on large datasets", type: "IMPROVEMENT", pr: "MEDIUM" },
      { t: "Add password reset flow", type: "FEATURE", pr: "MEDIUM" },
      { t: "Sanitize webhook payloads", type: "SECURITY", pr: "CRITICAL" },
      { t: "Refactor pagination helper", type: "TASK", pr: "LOW" },
      { t: "Mobile layout overflow", type: "BUG", pr: "MEDIUM" },
    ];
    const openCount = rand(3, 5);
    for (let i = 0; i < issueTitles.length; i++) {
      const it = issueTitles[i];
      const isOpen = i < openCount;
      await prisma.issue.create({
        data: {
          projectId: project.id, title: it.t, type: it.type as any, priority: it.pr as any,
          status: isOpen ? (["OPEN", "IN_PROGRESS", "BLOCKED"][rand(0, 2)] as any) : (["RESOLVED", "CLOSED"][rand(0, 1)] as any),
          assignee: Math.random() > 0.5 ? "aryan" : null,
          labels: it.type === "BUG" ? ["bug"] : it.type === "SECURITY" ? ["security"] : [],
          createdAt: ago(rand(1, 40) * DAY),
        },
      });
    }

    // Milestones (roadmap)
    const phases = [
      { title: "Phase 1 — Foundation", status: "COMPLETED" },
      { title: "Phase 2 — Core Features", status: "COMPLETED" },
      { title: "Phase 3 — Enhancements", status: "IN_PROGRESS" },
      { title: "Phase 4 — Scale & Polish", status: "UPCOMING" },
    ];
    for (const [idx, ph] of phases.entries()) {
      await prisma.milestone.create({
        data: { projectId: project.id, title: ph.title, status: ph.status as any, order: idx },
      });
    }

    // Services + health checks
    await createServicesAndHealth(user.id, project.id, p);

    // Deployments
    const deployCount = rand(2, 5);
    for (let i = 0; i < deployCount; i++) {
      const status = i === 0 && p.health === "DOWN" ? "SUCCESSFUL" : (["SUCCESSFUL", "SUCCESSFUL", "SUCCESSFUL", "FAILED"][rand(0, 3)] as any);
      const startedAt = ago(rand(1, 20) * DAY);
      const duration = rand(45, 240);
      await prisma.deployment.create({
        data: {
          userId: user.id, projectId: project.id, serviceName: i % 2 === 0 ? "Frontend" : "Backend",
          environment: "production", status, commitSha: sha().slice(0, 40),
          commitMessage: commitMessages[rand(0, commitMessages.length - 1)], branch: "main",
          provider: "Vercel", startedAt, completedAt: new Date(startedAt.getTime() + duration * 1000), durationSec: duration,
        },
      });
    }

    // Activity feed
    await seedActivity(user.id, project.id, p.name);
  }

  // Notifications
  await seedNotifications(user.id);

  console.log("✅ Seed complete.");
}

async function createServicesAndHealth(userId: string, projectId: string, p: any) {
  const services = [
    { name: "Frontend", type: "FRONTEND", url: p.frontendUrl, provider: "Vercel", health: p.health === "DOWN" ? "HEALTHY" : p.health },
    { name: "Backend API", type: "BACKEND", url: p.backendUrl, provider: "Render", health: p.health },
  ];

  for (const svc of services) {
    const service = await prisma.service.create({
      data: {
        userId, projectId, name: svc.name, type: svc.type as any, url: svc.url,
        healthCheckUrl: svc.url, environment: "production", provider: svc.provider,
        currentHealth: svc.health as any, lastCheckedAt: ago(3 * 60 * 1000),
        lastResponseTimeMs: svc.health === "DOWN" ? null : rand(80, svc.health === "DEGRADED" ? 2200 : 600),
        consecutiveFailures: svc.health === "DOWN" ? 5 : 0,
        consecutiveSuccesses: svc.health === "DOWN" ? 0 : rand(10, 50),
      },
    });

    // Generate 24h of health checks at 15-min intervals (~96 points).
    const points = 96;
    const isDown = svc.health === "DOWN";
    const isDegraded = svc.health === "DEGRADED";
    const checks: any[] = [];
    for (let i = points; i >= 0; i--) {
      const checkedAt = ago(i * 15 * 60 * 1000);
      // For the down service, the last ~5 checks fail.
      const failing = isDown && i <= 5;
      const success = failing ? false : Math.random() > (isDegraded ? 0.02 : 0.01);
      const base = isDegraded ? 1600 : 220;
      checks.push({
        serviceId: service.id, success,
        statusCode: success ? 200 : failing ? 502 : 500,
        responseTimeMs: success ? base + rand(-80, isDegraded ? 700 : 180) : rand(50, 200),
        error: success ? null : failing ? "HTTP 502" : "Timeout after 10000ms",
        checkedAt,
      });
    }
    await prisma.healthCheck.createMany({ data: checks });

    // Active incident for the DOWN backend.
    if (isDown && svc.type === "BACKEND") {
      const startedAt = ago(75 * 60 * 1000); // 75 min ago
      const incident = await prisma.incident.create({
        data: {
          userId, serviceId: service.id, projectId, title: `${svc.name} is down`,
          status: "INVESTIGATING", severity: "CRITICAL", startedAt,
          lastSuccessfulCheckAt: ago(90 * 60 * 1000),
          events: {
            create: [
              { status: "INVESTIGATING", message: "Incident opened after 3 consecutive failed checks (HTTP 502).", createdAt: startedAt },
              { message: "Health check failed (HTTP 502).", createdAt: new Date(startedAt.getTime() + 5 * 60 * 1000) },
              { status: "IDENTIFIED", message: "Backend returns 502 — likely an application crash after the latest deploy.", createdAt: new Date(startedAt.getTime() + 15 * 60 * 1000) },
            ],
          },
        },
      });
      // A historical resolved incident too.
      const hStart = ago(6 * DAY);
      await prisma.incident.create({
        data: {
          userId, serviceId: service.id, projectId, title: `${svc.name} outage`,
          status: "RESOLVED", severity: "MAJOR", startedAt: hStart,
          resolvedAt: new Date(hStart.getTime() + 12 * 60 * 1000), durationSec: 12 * 60,
          lastSuccessfulCheckAt: new Date(hStart.getTime() - 60 * 1000),
          events: {
            create: [
              { status: "INVESTIGATING", message: "Incident opened after 3 consecutive failed checks.", createdAt: hStart },
              { status: "RESOLVED", message: "Service recovered after 2 successful checks. Incident resolved (duration 12m).", createdAt: new Date(hStart.getTime() + 12 * 60 * 1000) },
            ],
          },
        },
      });
    }
  }
}

async function seedActivity(userId: string, projectId: string, name: string) {
  const events = [
    { type: "COMMIT", title: `Pushed commits to ${name}`, ago: 2 * HOUR },
    { type: "DEPLOYMENT", title: "Deployment completed", ago: 5 * HOUR },
    { type: "FEATURE", title: "Feature completed: Advanced filtering", ago: 1 * DAY },
    { type: "ISSUE", title: "Issue opened: Fix recommendation API", ago: 2 * DAY },
    { type: "PULL_REQUEST", title: "PR #2 merged", ago: 3 * DAY },
  ];
  for (const e of events) {
    await prisma.activityEvent.create({
      data: { userId, projectId, type: e.type as any, title: e.title, createdAt: ago(e.ago) },
    });
  }
}

async function seedNotifications(userId: string) {
  const notes = [
    { type: "INCIDENT", title: "AI Mentor Backend API is down", message: "Backend failed health checks and an incident was opened.", read: false, ago: 70 * 60 * 1000, link: "/dashboard/incidents" },
    { type: "DEPLOYMENT", title: "Deployment successful", message: "MovieVerse Frontend (production)", read: false, ago: 5 * HOUR, link: "/dashboard/deployments" },
    { type: "GITHUB", title: "New push to GitHub Analyzer", message: "3 commits on main: Optimize DB queries", read: true, ago: 8 * HOUR },
    { type: "INCIDENT", title: "MovieVerse Backend recovered", message: "Service is healthy again. Incident resolved.", read: true, ago: 6 * DAY, link: "/dashboard/incidents" },
    { type: "PROJECT", title: "Milestone completed", message: "GitHub Analyzer — Phase 2 Core Features", read: true, ago: 3 * DAY },
  ];
  for (const n of notes) {
    await prisma.notification.create({
      data: { userId, type: n.type as any, title: n.title, message: n.message, read: n.read, link: (n as any).link ?? null, createdAt: ago(n.ago) },
    });
  }
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
