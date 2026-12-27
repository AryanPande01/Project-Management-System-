-- Add live deployment status tracking to projects.
-- These columns hold the denormalized result of probing a project's public URL
-- (frontendUrl, falling back to backendUrl). They are refreshed by the
-- monitoring cron and the on-demand "Check live" endpoint. The column type
-- reuses the existing "ServiceHealth" enum so the UI can render it directly.
ALTER TABLE "projects" ADD COLUMN "liveStatus" "ServiceHealth" NOT NULL DEFAULT 'UNKNOWN';
ALTER TABLE "projects" ADD COLUMN "liveCheckedAt" TIMESTAMP(3);
ALTER TABLE "projects" ADD COLUMN "liveResponseTimeMs" INTEGER;
