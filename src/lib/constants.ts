/**
 * Shared UI/domain constants: human labels and semantic color tokens for every
 * enum. Centralizing these keeps badges, charts, and filters consistent.
 */

export const PROJECT_STATUS = {
  PLANNING: { label: "Planning", tone: "muted" },
  DEVELOPMENT: { label: "Development", tone: "info" },
  DEPLOYED: { label: "Deployed", tone: "success" },
  MAINTENANCE: { label: "Maintenance", tone: "warning" },
  ARCHIVED: { label: "Archived", tone: "muted" },
} as const;

export const FEATURE_STATUS = {
  PLANNED: { label: "Planned", tone: "muted", icon: "○" },
  IN_PROGRESS: { label: "In Progress", tone: "info", icon: "◐" },
  COMPLETED: { label: "Completed", tone: "success", icon: "✓" },
  CANCELLED: { label: "Cancelled", tone: "muted", icon: "✕" },
} as const;

export const PRIORITY = {
  LOW: { label: "Low", tone: "muted" },
  MEDIUM: { label: "Medium", tone: "info" },
  HIGH: { label: "High", tone: "warning" },
  CRITICAL: { label: "Critical", tone: "danger" },
} as const;

export const ISSUE_TYPE = {
  BUG: { label: "Bug", tone: "danger" },
  FEATURE: { label: "Feature", tone: "info" },
  IMPROVEMENT: { label: "Improvement", tone: "success" },
  TASK: { label: "Task", tone: "muted" },
  SECURITY: { label: "Security", tone: "warning" },
} as const;

export const ISSUE_STATUS = {
  OPEN: { label: "Open", tone: "info" },
  IN_PROGRESS: { label: "In Progress", tone: "warning" },
  BLOCKED: { label: "Blocked", tone: "danger" },
  RESOLVED: { label: "Resolved", tone: "success" },
  CLOSED: { label: "Closed", tone: "muted" },
} as const;

export const MILESTONE_STATUS = {
  UPCOMING: { label: "Upcoming", tone: "muted" },
  IN_PROGRESS: { label: "In Progress", tone: "info" },
  COMPLETED: { label: "Completed", tone: "success" },
} as const;

export const SERVICE_TYPE = {
  FRONTEND: { label: "Frontend", tone: "info" },
  BACKEND: { label: "Backend", tone: "info" },
  DATABASE: { label: "Database", tone: "muted" },
  WORKER: { label: "Worker", tone: "muted" },
  OTHER: { label: "Other", tone: "muted" },
} as const;

export const SERVICE_HEALTH = {
  HEALTHY: { label: "Healthy", tone: "success", dot: "#22c55e" },
  DEGRADED: { label: "Degraded", tone: "warning", dot: "#f59e0b" },
  DOWN: { label: "Down", tone: "danger", dot: "#ef4444" },
  UNKNOWN: { label: "Unknown", tone: "muted", dot: "#94a3b8" },
} as const;

export const INCIDENT_STATUS = {
  INVESTIGATING: { label: "Investigating", tone: "danger" },
  IDENTIFIED: { label: "Identified", tone: "warning" },
  MONITORING: { label: "Monitoring", tone: "info" },
  RESOLVED: { label: "Resolved", tone: "success" },
} as const;

export const INCIDENT_SEVERITY = {
  MINOR: { label: "Minor", tone: "info" },
  MAJOR: { label: "Major", tone: "warning" },
  CRITICAL: { label: "Critical", tone: "danger" },
} as const;

export const DEPLOYMENT_STATUS = {
  QUEUED: { label: "Queued", tone: "muted" },
  BUILDING: { label: "Building", tone: "info" },
  DEPLOYING: { label: "Deploying", tone: "info" },
  SUCCESSFUL: { label: "Successful", tone: "success" },
  FAILED: { label: "Failed", tone: "danger" },
  CANCELLED: { label: "Cancelled", tone: "muted" },
} as const;

export const NOTIFICATION_TYPE = {
  DEPLOYMENT: { label: "Deployment", icon: "🚀" },
  INCIDENT: { label: "Incident", icon: "🔴" },
  GITHUB: { label: "GitHub", icon: "🐙" },
  PROJECT: { label: "Project", icon: "📁" },
  AI: { label: "AI", icon: "✨" },
  SYSTEM: { label: "System", icon: "⚙️" },
} as const;

// Curated tech-stack suggestions for the project form autocomplete.
export const TECH_SUGGESTIONS = [
  "Next.js", "React", "TypeScript", "JavaScript", "Node.js", "Express",
  "FastAPI", "Python", "Django", "Flask", "PostgreSQL", "MySQL", "MongoDB",
  "Redis", "Prisma", "SQLAlchemy", "Tailwind CSS", "shadcn/ui", "GraphQL",
  "REST API", "Docker", "Kubernetes", "AWS", "Vercel", "Render", "Railway",
  "Supabase", "Firebase", "Go", "Rust", "Java", "Spring Boot", "Kotlin",
  "Swift", "Flutter", "React Native", "Vue", "Svelte", "TensorFlow", "PyTorch",
];

export type Tone =
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "muted";
