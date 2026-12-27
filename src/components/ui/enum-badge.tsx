import { StatusBadge } from "./badge";
import {
  PROJECT_STATUS,
  FEATURE_STATUS,
  PRIORITY,
  ISSUE_TYPE,
  ISSUE_STATUS,
  MILESTONE_STATUS,
  SERVICE_HEALTH,
  INCIDENT_STATUS,
  INCIDENT_SEVERITY,
  DEPLOYMENT_STATUS,
  SERVICE_TYPE,
  type Tone,
} from "@/lib/constants";

/**
 * A single badge component that renders any domain enum value with the correct
 * label + semantic tone. Keeps status rendering DRY across every page.
 */

const MAPS: Record<string, Record<string, { label: string; tone: string }>> = {
  project: PROJECT_STATUS,
  feature: FEATURE_STATUS,
  priority: PRIORITY,
  issueType: ISSUE_TYPE,
  issueStatus: ISSUE_STATUS,
  milestone: MILESTONE_STATUS,
  health: SERVICE_HEALTH,
  incident: INCIDENT_STATUS,
  severity: INCIDENT_SEVERITY,
  deployment: DEPLOYMENT_STATUS,
  serviceType: SERVICE_TYPE,
};

export function EnumBadge({
  kind,
  value,
  className,
}: {
  kind: keyof typeof MAPS | string;
  value: string;
  className?: string;
}) {
  const map = MAPS[kind];
  const entry = map?.[value];
  if (!entry) {
    return (
      <StatusBadge tone="muted" className={className}>
        {value}
      </StatusBadge>
    );
  }
  return (
    <StatusBadge tone={entry.tone as Tone} className={className}>
      {entry.label}
    </StatusBadge>
  );
}
