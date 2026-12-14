import { api } from "./api";

/** One group code, as GET /api/admin/events/{id}/group-codes returns it. */
export interface GroupCode {
  id: string;
  code: string;
  use_count: number;
  use_limit: number;
  author: string;
  created_at: string;
  expires_at: string;
  /** Not expired and not used up. */
  active: boolean;
}

/** Wrong-code lockout for an event: locked after 10 wrong codes within an hour. */
export interface GroupCodeLockout {
  failed_attempts: number;
  locked: boolean;
  locked_until: string | null;
}

export interface GroupCodePanel {
  codes: GroupCode[];
  lockout: GroupCodeLockout;
}

export const fetchGroupCodes = (eventId: string) =>
  api<GroupCodePanel>(`/api/admin/events/${encodeURIComponent(eventId)}/group-codes`);

/** `expiresAt` is an ISO timestamp. */
export const createGroupCode = (eventId: string, useLimit: number, expiresAt: string) =>
  api<GroupCode>(`/api/admin/events/${encodeURIComponent(eventId)}/group-codes`, {
    method: "POST",
    body: { use_limit: useLimit, expires_at: expiresAt },
  });

export const expireGroupCode = (codeId: string) =>
  api(`/api/admin/group-codes/${encodeURIComponent(codeId)}/expire`, { method: "POST" });

export const unlockGroupCodes = (eventId: string) =>
  api(`/api/admin/events/${encodeURIComponent(eventId)}/group-code-lockout`, { method: "DELETE" });
