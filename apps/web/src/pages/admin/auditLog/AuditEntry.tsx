import React, { useMemo, useState } from "react";
import {
  AuditLogRow,
  actionLabel,
  describeLine,
  diffFields,
  getRestoreAction,
  getRestoreDescription,
  restoreAuditEntry,
} from "../../../lib/auditLogController";
import { ACTION_COLOURS, SOURCE_LABELS, avatarInitials, timeAgo } from "./labels";

interface AuditEntryProps {
  log: AuditLogRow;
  expanded: boolean;
  onToggle: () => void;
  onRestoreComplete: () => void;
}

export const AuditEntry: React.FC<AuditEntryProps> = ({
  log,
  expanded,
  onToggle,
  onRestoreComplete,
}) => {
  const changes = useMemo(() => diffFields(log.target_old, log.target_new), [log]);
  const sourceInfo = SOURCE_LABELS[log.source] ?? SOURCE_LABELS.dashboard;

  const restoreAction = getRestoreAction(log);
  const restoreInfo = restoreAction ? getRestoreDescription(restoreAction) : null;
  const [showConfirm, setShowConfirm] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoreSuccess, setRestoreSuccess] = useState(false);

  const handleRestore = async () => {
    setRestoring(true);
    setRestoreError(null);
    try {
      await restoreAuditEntry(log);
      setRestoreSuccess(true);
      setShowConfirm(false);
      setTimeout(() => {
        setRestoreSuccess(false);
        onRestoreComplete();
      }, 1500);
    } catch (e: unknown) {
      setRestoreError(e instanceof Error ? e.message : "Restore failed");
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div
      className={`rounded-lg border transition-colors ${
        expanded
          ? "border-indigo-500/60 bg-gray-800"
          : "border-gray-700 bg-gray-800/60 hover:border-gray-500"
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left"
      >
        <div
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
          style={{
            backgroundColor:
              log.source === "edge_function"
                ? "#f59e0b"
                : log.source === "system"
                  ? "#64748b"
                  : log.source === "public"
                    ? "#06b6d4"
                    : "#6366f1",
          }}
          title={log.actor}
        >
          {log.source === "edge_function"
            ? "EF"
            : log.source === "public"
              ? "PU"
              : avatarInitials(log.actor)}
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-sm leading-snug">
            <span className="font-semibold text-white">{log.actor}</span>{" "}
            <span
              className="inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold text-white"
              style={{ backgroundColor: ACTION_COLOURS[log.action] ?? "#555" }}
            >
              {actionLabel(log.action)}
            </span>{" "}
            {log.source === "edge_function" && log.function_name ? (
              <span className="text-amber-300 font-mono text-xs">{log.function_name}</span>
            ) : log.target_table ? (
              <>
                <span className="text-gray-300">{log.target_id ? `row ${log.target_id}` : ""}</span>{" "}
                <span className="text-gray-400">in</span>{" "}
                <span className="font-mono text-indigo-300 text-xs">{log.target_table}</span>
              </>
            ) : null}
          </p>

          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-gray-400">
            <span title={new Date(log.created_at).toLocaleString()}>{timeAgo(log.created_at)}</span>
            <span className="text-gray-600">&middot;</span>
            <span
              className="rounded-full border px-1.5 py-0.5 text-[10px] font-medium"
              style={{
                borderColor: sourceInfo.colour,
                color: sourceInfo.colour,
              }}
            >
              {sourceInfo.label}
            </span>
            {log.actor_team && (
              <>
                <span className="text-gray-600">&middot;</span>
                <span>{log.actor_team}</span>
              </>
            )}
            {log.ip_address && (
              <>
                <span className="text-gray-600">&middot;</span>
                <span className="font-mono">{log.ip_address}</span>
              </>
            )}
          </div>
        </div>

        <span className="mt-1 shrink-0 text-gray-500 text-xs select-none">
          {expanded ? "▲" : "▼"}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-gray-700 px-4 py-4 space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <MetaField label="Timestamp" value={new Date(log.created_at).toLocaleString()} />
            <MetaField label="Auth ID" value={log.auth_id ?? "N/A"} mono />
            <MetaField
              label="Source"
              value={`${sourceInfo.label}${log.function_name ? ` — ${log.function_name}` : ""}`}
            />
            <MetaField label="Action" value={`${log.action} (${actionLabel(log.action)})`} />
            <MetaField label="IP Address" value={log.ip_address || "N/A"} mono />
            <MetaField label="User Agent" value={log.user_agent || "N/A"} />
          </div>

          {changes.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
                What Changed
              </h4>
              <div className="overflow-x-auto rounded-lg border border-gray-700">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-gray-700/60 text-gray-300">
                      <th className="px-3 py-2 text-left font-semibold">Field</th>
                      <th className="px-3 py-2 text-left font-semibold">Before</th>
                      <th className="px-3 py-2 text-left font-semibold">After</th>
                    </tr>
                  </thead>
                  <tbody>
                    {changes.map((c) => (
                      <tr key={c.key} className="border-t border-gray-700/50">
                        <td className="px-3 py-1.5 font-mono text-indigo-300">{c.key}</td>
                        <td className="px-3 py-1.5">
                          <span className="rounded bg-red-900/50 px-1.5 py-0.5 text-red-300 break-all">
                            {c.before === null ? (
                              <em className="text-gray-500">null</em>
                            ) : (
                              String(c.before)
                            )}
                          </span>
                        </td>
                        <td className="px-3 py-1.5">
                          <span className="rounded bg-green-900/50 px-1.5 py-0.5 text-green-300 break-all">
                            {c.after === null ? (
                              <em className="text-gray-500">null</em>
                            ) : (
                              String(c.after)
                            )}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {changes.length === 0 && (log.target_old || log.target_new) && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {log.target_old && (
                <div>
                  <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-red-400">
                    Previous Snapshot
                  </h4>
                  <pre className="max-h-52 overflow-auto rounded-lg bg-red-900/30 p-3 text-xs text-red-200">
                    {JSON.stringify(log.target_old, null, 2)}
                  </pre>
                </div>
              )}
              {log.target_new && (
                <div>
                  <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-green-400">
                    New Snapshot
                  </h4>
                  <pre className="max-h-52 overflow-auto rounded-lg bg-green-900/30 p-3 text-xs text-green-200">
                    {JSON.stringify(log.target_new, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          )}

          <p className="rounded-lg bg-gray-700/40 px-3 py-2 text-xs text-gray-300 italic">
            {describeLine(log)}
          </p>

          {restoreAction && restoreInfo && (
            <div className="rounded-lg border border-gray-600 bg-gray-900/60 p-3">
              {restoreSuccess ? (
                <p className="text-sm font-medium text-green-400">
                  ✓ Restored successfully — a new audit entry has been created.
                </p>
              ) : !showConfirm ? (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-gray-300">Restore</p>
                    <p className="text-[11px] text-gray-500">
                      Roll back this change: {restoreInfo.verb.toLowerCase()}
                    </p>
                  </div>
                  <button
                    onClick={() => setShowConfirm(true)}
                    className="rounded-lg border border-amber-600 bg-amber-600/10 px-4 py-1.5 text-sm font-medium text-amber-400 hover:bg-amber-600/20 transition-colors cursor-pointer"
                  >
                    ↩ {restoreInfo.label}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-start gap-2">
                    <span className="text-amber-400 text-base leading-none mt-0.5">⚠</span>
                    <div>
                      <p className="text-xs font-semibold text-amber-300">
                        Confirm: {restoreInfo.verb}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5">{restoreInfo.warning}</p>
                    </div>
                  </div>
                  {restoreError && (
                    <p className="text-xs text-red-400 rounded bg-red-900/30 px-2 py-1 break-all">
                      {restoreError}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <button
                      onClick={handleRestore}
                      disabled={restoring}
                      className="rounded-lg bg-amber-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-amber-500 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {restoring ? "Restoring…" : "Confirm Restore"}
                    </button>
                    <button
                      onClick={() => {
                        setShowConfirm(false);
                        setRestoreError(null);
                      }}
                      disabled={restoring}
                      className="rounded-lg border border-gray-600 px-4 py-1.5 text-sm text-gray-400 hover:text-white transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const MetaField: React.FC<{ label: string; value: string; mono?: boolean }> = ({
  label,
  value,
  mono,
}) => (
  <div>
    <span className="block text-[10px] font-semibold uppercase tracking-wider text-gray-500">
      {label}
    </span>
    <span className={`block truncate text-gray-200 ${mono ? "font-mono" : ""}`} title={value}>
      {value}
    </span>
  </div>
);
