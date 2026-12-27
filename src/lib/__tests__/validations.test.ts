import { describe, it, expect } from "vitest";
import {
  registerSchema,
  createProjectSchema,
  createServiceSchema,
  createIssueSchema,
} from "@/lib/validations";

describe("registerSchema", () => {
  it("accepts valid input", () => {
    const r = registerSchema.safeParse({ name: "Ada", email: "a@b.com", password: "password123" });
    expect(r.success).toBe(true);
  });
  it("rejects short passwords", () => {
    const r = registerSchema.safeParse({ name: "Ada", email: "a@b.com", password: "short" });
    expect(r.success).toBe(false);
  });
  it("rejects bad emails", () => {
    const r = registerSchema.safeParse({ name: "Ada", email: "nope", password: "password123" });
    expect(r.success).toBe(false);
  });
});

describe("createProjectSchema", () => {
  it("defaults status and techStack", () => {
    const r = createProjectSchema.parse({ name: "MovieVerse" });
    expect(r.status).toBe("PLANNING");
    expect(r.techStack).toEqual([]);
  });
  it("rejects invalid color", () => {
    const r = createProjectSchema.safeParse({ name: "X", color: "red" });
    expect(r.success).toBe(false);
  });
});

describe("createServiceSchema", () => {
  it("requires a valid URL", () => {
    const bad = createServiceSchema.safeParse({ projectId: "p1", name: "API", url: "not-a-url" });
    expect(bad.success).toBe(false);
    const ok = createServiceSchema.safeParse({ projectId: "p1", name: "API", url: "https://api.example.com" });
    expect(ok.success).toBe(true);
  });
});

describe("createIssueSchema", () => {
  it("defaults type/priority/status", () => {
    const r = createIssueSchema.parse({ title: "Fix bug" });
    expect(r.type).toBe("TASK");
    expect(r.priority).toBe("MEDIUM");
    expect(r.status).toBe("OPEN");
  });
});
