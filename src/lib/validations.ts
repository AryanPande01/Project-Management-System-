import { z } from "zod";

/**
 * Zod validation schemas for every write endpoint. Route handlers call
 * `schema.parse(body)`; failures are converted to structured 422 responses by
 * the `handle()` wrapper in api-response.ts.
 */

// ---- Auth ----------------------------------------------------------------
export const registerSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
});

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

// ---- Projects ------------------------------------------------------------
export const projectStatusEnum = z.enum([
  "PLANNING",
  "DEVELOPMENT",
  "DEPLOYED",
  "MAINTENANCE",
  "ARCHIVED",
]);

export const createProjectSchema = z.object({
  name: z.string().min(2, "Name is required").max(80),
  description: z.string().max(2000).optional().default(""),
  status: projectStatusEnum.optional().default("PLANNING"),
  techStack: z.array(z.string().max(40)).max(30).optional().default([]),
  color: z.string().regex(/^#([0-9a-fA-F]{6})$/, "Invalid color").optional(),
  githubRepoUrl: z.string().url().or(z.literal("")).optional(),
  frontendUrl: z.string().url().or(z.literal("")).optional(),
  backendUrl: z.string().url().or(z.literal("")).optional(),
  documentationUrl: z.string().url().or(z.literal("")).optional(),
});

export const updateProjectSchema = createProjectSchema.partial();

// ---- Features ------------------------------------------------------------
export const featureStatusEnum = z.enum([
  "PLANNED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
]);
export const priorityEnum = z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]);

export const createFeatureSchema = z.object({
  title: z.string().min(2, "Title is required").max(120),
  description: z.string().max(2000).optional().default(""),
  priority: priorityEnum.optional().default("MEDIUM"),
  status: featureStatusEnum.optional().default("PLANNED"),
  milestoneId: z.string().nullable().optional(),
});
export const updateFeatureSchema = createFeatureSchema.partial();

// ---- Issues --------------------------------------------------------------
export const issueTypeEnum = z.enum([
  "BUG",
  "FEATURE",
  "IMPROVEMENT",
  "TASK",
  "SECURITY",
]);
export const issueStatusEnum = z.enum([
  "OPEN",
  "IN_PROGRESS",
  "BLOCKED",
  "RESOLVED",
  "CLOSED",
]);

export const createIssueSchema = z.object({
  title: z.string().min(2, "Title is required").max(160),
  description: z.string().max(5000).optional().default(""),
  type: issueTypeEnum.optional().default("TASK"),
  priority: priorityEnum.optional().default("MEDIUM"),
  status: issueStatusEnum.optional().default("OPEN"),
  assignee: z.string().max(80).nullable().optional(),
  labels: z.array(z.string().max(40)).max(20).optional().default([]),
  dueDate: z.string().datetime().nullable().optional(),
  milestoneId: z.string().nullable().optional(),
  syncToGithub: z.boolean().optional().default(false),
});
export const updateIssueSchema = createIssueSchema.partial();

// ---- Milestones ----------------------------------------------------------
export const milestoneStatusEnum = z.enum([
  "UPCOMING",
  "IN_PROGRESS",
  "COMPLETED",
]);
export const createMilestoneSchema = z.object({
  title: z.string().min(2).max(120),
  description: z.string().max(2000).optional().default(""),
  status: milestoneStatusEnum.optional().default("UPCOMING"),
  dueDate: z.string().datetime().nullable().optional(),
});
export const updateMilestoneSchema = createMilestoneSchema.partial();

// ---- Services ------------------------------------------------------------
export const serviceTypeEnum = z.enum([
  "FRONTEND",
  "BACKEND",
  "DATABASE",
  "WORKER",
  "OTHER",
]);
export const createServiceSchema = z.object({
  projectId: z.string().min(1),
  name: z.string().min(2, "Name is required").max(80),
  type: serviceTypeEnum.optional().default("BACKEND"),
  url: z.string().url("Enter a valid URL"),
  healthCheckUrl: z.string().url().or(z.literal("")).optional(),
  environment: z.string().max(40).optional().default("production"),
  provider: z.string().max(40).optional(),
  enabled: z.boolean().optional().default(true),
});
export const updateServiceSchema = createServiceSchema
  .omit({ projectId: true })
  .partial();

// ---- Deployments ---------------------------------------------------------
export const deploymentStatusEnum = z.enum([
  "QUEUED",
  "BUILDING",
  "DEPLOYING",
  "SUCCESSFUL",
  "FAILED",
  "CANCELLED",
]);
export const createDeploymentSchema = z.object({
  projectId: z.string().min(1),
  serviceName: z.string().min(1).max(80),
  environment: z.string().max(40).optional().default("production"),
  status: deploymentStatusEnum.optional().default("QUEUED"),
  commitSha: z.string().max(80).nullable().optional(),
  commitMessage: z.string().max(500).nullable().optional(),
  branch: z.string().max(120).nullable().optional(),
  provider: z.string().max(40).nullable().optional(),
});

// ---- Incidents -----------------------------------------------------------
export const incidentStatusEnum = z.enum([
  "INVESTIGATING",
  "IDENTIFIED",
  "MONITORING",
  "RESOLVED",
]);
export const updateIncidentSchema = z.object({
  status: incidentStatusEnum,
  message: z.string().max(500).optional(),
});

// ---- GitHub --------------------------------------------------------------
export const githubPatSchema = z.object({
  token: z.string().min(20, "That doesn't look like a valid token"),
});
export const connectRepoSchema = z.object({
  projectId: z.string().min(1),
  fullName: z.string().min(3), // owner/repo
});
export const importReposSchema = z.object({
  // List of "owner/repo" full names selected in the import dialog.
  repos: z.array(z.string().min(3)).min(1, "Select at least one repository").max(50),
});

// ---- Settings ------------------------------------------------------------
export const updateSettingsSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  healthCheckIntervalSec: z.number().int().min(60).max(3600).optional(),
  failureThreshold: z.number().int().min(1).max(10).optional(),
  recoveryThreshold: z.number().int().min(1).max(10).optional(),
  degradedLatencyMs: z.number().int().min(200).max(10000).optional(),
  notifyIncidents: z.boolean().optional(),
  notifyDeployments: z.boolean().optional(),
  notifyGithub: z.boolean().optional(),
  notifyAi: z.boolean().optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
  aiProvider: z.string().max(20).optional(),
});

// ---- AI ------------------------------------------------------------------
export const aiChatSchema = z.object({
  message: z.string().min(1, "Message is required").max(2000),
  projectId: z.string().nullable().optional(),
  conversationId: z.string().nullable().optional(),
});
