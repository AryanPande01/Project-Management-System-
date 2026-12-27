import { describe, it, expect } from "vitest";
import { answerFromRules, answerCrossProject, type ProjectContext } from "@/lib/ai/rule-based";

const ctx: ProjectContext = {
  project: { name: "MovieVerse", status: "DEPLOYED", description: "Movies." },
  commits: [
    { shortSha: "abc1234", message: "Improve filtering", author: "Aryan", date: new Date().toISOString() },
  ],
  issues: [
    { title: "Duplicate recs", type: "BUG", priority: "HIGH", status: "OPEN" },
    { title: "Closed one", type: "TASK", priority: "LOW", status: "CLOSED" },
  ],
  features: [
    { title: "Auth", status: "COMPLETED", priority: "HIGH" },
    { title: "Watchlist", status: "IN_PROGRESS", priority: "HIGH" },
    { title: "Ranking", status: "PLANNED", priority: "MEDIUM" },
  ],
  deployments: [],
  services: [{ name: "API", type: "BACKEND", health: "DOWN", lastResponseMs: null, uptime24h: 95 }],
  incidents: [
    { title: "API is down", service: "API", status: "INVESTIGATING", severity: "CRITICAL", startedAt: new Date().toISOString() },
  ],
  roadmap: [],
};

describe("answerFromRules — intent routing", () => {
  it("summarizes commits", () => {
    const a = answerFromRules("Summarize the latest commits", ctx);
    expect(a).toContain("abc1234");
    expect(a).toContain("Recent commits");
  });

  it("lists highest-priority open issues", () => {
    const a = answerFromRules("What are the highest-priority unresolved issues?", ctx);
    expect(a).toContain("Duplicate recs");
    expect(a).not.toContain("Closed one");
  });

  it("recommends next work, prioritizing the active incident", () => {
    const a = answerFromRules("What should I work on next?", ctx);
    expect(a.toLowerCase()).toContain("incident");
  });

  it("reports pending features", () => {
    const a = answerFromRules("What features are still pending?", ctx);
    expect(a).toContain("Watchlist");
    expect(a).toContain("Ranking");
    expect(a).not.toContain("Auth"); // completed, not pending
  });

  it("explains health / why unhealthy", () => {
    const a = answerFromRules("Why is this project unhealthy?", ctx);
    expect(a).toContain("API");
    expect(a).toContain("down");
  });

  it("produces a weekly report", () => {
    const a = answerFromRules("Give me a weekly progress report", ctx);
    expect(a).toContain("Weekly Progress");
  });
});

describe("answerCrossProject", () => {
  it("summarizes multiple projects", () => {
    const a = answerCrossProject([
      { name: "A", commitsThisWeek: 10, openIssues: 3, activeIncidents: 0, servicesDown: 0, totalServices: 2 },
      { name: "B", commitsThisWeek: 2, openIssues: 1, activeIncidents: 1, servicesDown: 1, totalServices: 1 },
    ]);
    expect(a).toContain("Most active: **A**");
    expect(a).toContain("Needs attention: **B**");
  });

  it("handles no projects", () => {
    expect(answerCrossProject([])).toContain("don't have any projects");
  });
});
