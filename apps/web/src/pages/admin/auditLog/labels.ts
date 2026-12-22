import { AuditSource } from "../../../lib/auditLogController";

export const ACTION_COLOURS: Record<string, string> = {
  INSERT: "#22c55e",
  CREATE: "#22c55e",
  UPDATE: "#6366f1",
  DELETE: "#ef4444",
  INVOKE: "#f59e0b",
  LOGIN: "#06b6d4",
  LOGOUT: "#f97316",
};

export const SOURCE_LABELS: Record<AuditSource, { label: string; colour: string }> = {
  dashboard: { label: "Dashboard", colour: "#6366f1" },
  edge_function: { label: "Edge Function", colour: "#f59e0b" },
  public: { label: "Public", colour: "#06b6d4" },
  system: { label: "System", colour: "#64748b" },
};

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const secs = Math.floor(diff / 1000);
  if (secs < 60) return `${secs}s ago`;
  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function avatarInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}
