import { prisma } from "@/lib/prisma";
import type { NotificationType } from "@prisma/client";

/**
 * Notification service. Central place to create in-app notifications, so every
 * feature (monitoring, deployments, GitHub webhooks, AI) emits them uniformly.
 *
 * Respects the user's per-category notification preferences from UserSettings.
 */

interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  projectId?: string | null;
  link?: string | null;
}

const PREF_KEY: Record<NotificationType, keyof PrefFlags | null> = {
  INCIDENT: "notifyIncidents",
  DEPLOYMENT: "notifyDeployments",
  GITHUB: "notifyGithub",
  AI: "notifyAi",
  PROJECT: null, // always on
  SYSTEM: null, // always on
};

interface PrefFlags {
  notifyIncidents: boolean;
  notifyDeployments: boolean;
  notifyGithub: boolean;
  notifyAi: boolean;
}

export async function createNotification(input: CreateNotificationInput) {
  // Respect category preferences (default to enabled if settings missing).
  const prefKey = PREF_KEY[input.type];
  if (prefKey) {
    const settings = await prisma.userSettings.findUnique({
      where: { userId: input.userId },
      select: { [prefKey]: true } as Record<string, boolean>,
    });
    if (settings && (settings as Record<string, boolean>)[prefKey] === false) {
      return null; // user disabled this category
    }
  }

  return prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      projectId: input.projectId ?? null,
      link: input.link ?? null,
    },
  });
}

export async function markNotificationRead(userId: string, id: string) {
  await prisma.notification.updateMany({
    where: { id, userId },
    data: { read: true },
  });
}

export async function markAllNotificationsRead(userId: string) {
  await prisma.notification.updateMany({
    where: { userId, read: false },
    data: { read: true },
  });
}

export async function getUnreadCount(userId: string): Promise<number> {
  return prisma.notification.count({ where: { userId, read: false } });
}
