import { prisma } from "@/lib/prisma";
import type { ActivityType, Prisma } from "@prisma/client";

/**
 * Activity feed service. Every meaningful domain event (commit, deployment,
 * incident, feature completion, milestone) is recorded here so the project and
 * global activity timelines can be assembled from a single source of truth.
 */

interface LogActivityInput {
  userId: string;
  projectId?: string | null;
  type: ActivityType;
  title: string;
  detail?: string | null;
  meta?: Prisma.InputJsonValue;
}

export async function logActivity(input: LogActivityInput) {
  return prisma.activityEvent.create({
    data: {
      userId: input.userId,
      projectId: input.projectId ?? null,
      type: input.type,
      title: input.title,
      detail: input.detail ?? null,
      meta: input.meta ?? undefined,
    },
  });
}
