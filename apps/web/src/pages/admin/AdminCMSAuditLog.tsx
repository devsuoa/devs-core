import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import { useAdminDashboard } from "../../lib/adminDashboardController";
import {
  fetchAuditLogs,
  AuditLogRow,
  AuditSource,
  isAllowedAccess,
  actionLabel,
} from "../../lib/auditLogController";
import { SOURCE_LABELS } from "./auditLog/labels";
import { AuditEntry } from "./auditLog/AuditEntry";
import { AuditStats } from "./auditLog/AuditStats";

const AdminCMSAuditLog: React.FC = () => {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    isAllowedAccess()
      .then((r) => mounted && (setAllowed(r), setLoading(false)))
      .catch(() => mounted && (setAllowed(false), setLoading(false)));
    return () => {
      mounted = false;
    };
  }, []);

  if (loading)
    return (
      <>
        <Header />
        <div className="p-8 text-center text-gray-400">Checking access…</div>
        <Footer />
      </>
    );

  return allowed ? (
    <AuditLog />
  ) : (
    <>
      <Header />
      <div className="p-8 text-center">
        <h1 className="text-xl font-bold">Access Denied</h1>
      </div>
      <Footer />
    </>
  );
};

export default AdminCMSAuditLog;

const AuditLog: React.FC = () => {
  const { loading: authLoading, authorized } = useAdminDashboard();
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterAction, setFilterAction] = useState("all");
  const [filterSource, setFilterSource] = useState<AuditSource | "all">("all");
  const [filterActor, setFilterActor] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showStats, setShowStats] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const refreshLogs = useCallback(() => {
    setLoading(true);
    setPage(0);
    fetchAuditLogs(0)
      .then(({ rows, hasMore: more }) => {
        setLogs(rows);
        setHasMore(more);
        setError(null);
      })
      .catch((e) => setError(e.message || "Failed to fetch audit logs"))
      .finally(() => setLoading(false));
  }, []);

  const loadMore = useCallback(() => {
    if (loadingMore || !hasMore) return;
    const nextPage = page + 1;
    setLoadingMore(true);
    fetchAuditLogs(nextPage)
      .then(({ rows, hasMore: more }) => {
        setLogs((prev) => [...prev, ...rows]);
        setPage(nextPage);
        setHasMore(more);
      })
      .catch((e) => setError(e.message || "Failed to load more logs"))
      .finally(() => setLoadingMore(false));
  }, [page, hasMore, loadingMore]);

  useEffect(() => {
    if (!authorized) return;
    refreshLogs();
  }, [authorized, refreshLogs]);

  useEffect(() => {
    if (loading || error || logs.length === 0) return;

    const el = sentinelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          loadMore();
        }
      },
      { rootMargin: "200px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [loadMore, loading, error, logs.length]);

  const uniqueActions = useMemo(() => Array.from(new Set(logs.map((l) => l.action))), [logs]);
  const uniqueSources = useMemo(
    () => Array.from(new Set(logs.map((l) => l.source))) as AuditSource[],
    [logs],
  );
  const uniqueActors = useMemo(() => Array.from(new Set(logs.map((l) => l.actor))), [logs]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (filterAction !== "all" && log.action !== filterAction) return false;
      if (filterSource !== "all" && log.source !== filterSource) return false;
      if (filterActor !== "all" && log.actor !== filterActor) return false;
      if (search) {
        const q = search.toLowerCase();
        const hay = [
          log.actor,
          log.target_table,
          log.action,
          String(log.target_id),
          log.function_name ?? "",
          log.ip_address,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, filterAction, filterSource, filterActor, search]);

  if (authLoading)
    return (
      <>
        <Header />
        <div className="p-8 text-center text-gray-400">Checking authorization…</div>
        <Footer />
      </>
    );

  if (!authorized)
    return (
      <>
        <Header />
        <div className="p-8 text-center">
          <p className="text-pink-500">You are not authorized to view this page.</p>
        </div>
        <Footer />
      </>
    );

  return (
    <>
      <Header />
      <div className="mx-auto mt-12 max-w-6xl px-4 pb-12">
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight">DEVS Audit Log</h1>
          <p className="text-sm text-gray-400 mt-1">
            {filteredLogs.length} of {logs.length} entries &middot; Confidential
          </p>
        </div>

        <div className="mb-4">
          <button
            onClick={() => setShowStats((p) => !p)}
            className="rounded-lg border border-gray-600 bg-gray-800 px-4 py-1.5 text-sm text-gray-300 hover:text-white transition-colors cursor-pointer"
          >
            {showStats ? "Hide Statistics ▲" : "Show Statistics ▼"}
          </button>
        </div>

        {showStats && logs.length > 0 && <AuditStats logs={logs} />}

        <div className="mb-6 flex flex-wrap items-center gap-3">
          <input
            type="text"
            placeholder="Search actor, table, action, ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1 min-w-50 rounded-lg border border-gray-600 bg-gray-800 px-3 py-2 text-sm placeholder:text-gray-500 focus:border-indigo-500 focus:outline-none"
          />

          <select
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
            className="rounded-lg border border-gray-600 bg-gray-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Actions</option>
            {uniqueActions.map((a) => (
              <option key={a} value={a}>
                {actionLabel(a)}
              </option>
            ))}
          </select>

          <select
            value={filterSource}
            onChange={(e) => setFilterSource(e.target.value as AuditSource | "all")}
            className="rounded-lg border border-gray-600 bg-gray-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Sources</option>
            {uniqueSources.map((s) => (
              <option key={s} value={s}>
                {SOURCE_LABELS[s]?.label ?? s}
              </option>
            ))}
          </select>

          <select
            value={filterActor}
            onChange={(e) => setFilterActor(e.target.value)}
            className="rounded-lg border border-gray-600 bg-gray-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Actors</option>
            {uniqueActors.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-700 bg-red-900/40 p-4 text-red-300">
            {error}
          </div>
        )}

        {loading && <p className="py-12 text-center text-gray-400">Loading audit entries…</p>}

        {!loading && !error && (
          <div className="space-y-2">
            {filteredLogs.length === 0 ? (
              <p className="py-12 text-center text-gray-500">No matching audit entries.</p>
            ) : (
              <>
                {filteredLogs.map((log) => (
                  <AuditEntry
                    key={log.id}
                    log={log}
                    expanded={expandedId === log.id}
                    onToggle={() => setExpandedId(expandedId === log.id ? null : log.id)}
                    onRestoreComplete={refreshLogs}
                  />
                ))}
                <div ref={sentinelRef} className="py-4 text-center text-xs text-gray-500">
                  {loadingMore
                    ? "Loading more…"
                    : hasMore
                      ? ""
                      : `All ${logs.length} entries loaded`}
                </div>
              </>
            )}
          </div>
        )}
      </div>
      <Footer />
    </>
  );
};

export { AuditLog };
