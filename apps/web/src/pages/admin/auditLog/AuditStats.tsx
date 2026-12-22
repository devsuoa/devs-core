import React, { useMemo } from "react";
import { AuditLogRow, actionLabel } from "../../../lib/auditLogController";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { SOURCE_LABELS } from "./labels";

const CHART_PALETTE = [
  "#6366f1",
  "#22c55e",
  "#ef4444",
  "#f59e0b",
  "#06b6d4",
  "#f97316",
  "#8b5cf6",
  "#ec4899",
];

export const AuditStats: React.FC<{ logs: AuditLogRow[] }> = ({ logs }) => {
  const activityByDay = useMemo(() => {
    const map: Record<
      string,
      {
        dashboard: number;
        edge_function: number;
        public: number;
        system: number;
      }
    > = {};
    for (const log of logs) {
      const day = log.created_at.slice(0, 10);
      if (!map[day]) map[day] = { dashboard: 0, edge_function: 0, public: 0, system: 0 };
      map[day][log.source]++;
    }
    return Object.entries(map)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, counts]) => ({
        date,
        ...counts,
        total: counts.dashboard + counts.edge_function + counts.public + counts.system,
      }));
  }, [logs]);

  const actionBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    for (const log of logs) {
      const label = actionLabel(log.action);
      map[label] = (map[label] ?? 0) + 1;
    }
    return Object.entries(map)
      .sort(([, a], [, b]) => b - a)
      .map(([name, count]) => ({ name, count }));
  }, [logs]);

  const sourceBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    for (const log of logs) {
      const label = SOURCE_LABELS[log.source]?.label ?? log.source;
      map[label] = (map[label] ?? 0) + 1;
    }
    return Object.entries(map).map(([name, value]) => ({ name, value }));
  }, [logs]);

  const topActors = useMemo(() => {
    const map: Record<string, number> = {};
    for (const log of logs) {
      map[log.actor] = (map[log.actor] ?? 0) + 1;
    }
    return Object.entries(map)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 8)
      .map(([name, count]) => ({ name, count }));
  }, [logs]);

  const tableBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    for (const log of logs) {
      if (!log.target_table) continue;
      map[log.target_table] = (map[log.target_table] ?? 0) + 1;
    }
    return Object.entries(map)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 8)
      .map(([name, count]) => ({ name, count }));
  }, [logs]);

  const tooltipStyle = {
    backgroundColor: "#1f2937",
    border: "1px solid #374151",
    borderRadius: "8px",
  };

  return (
    <div className="mb-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div className="rounded-lg border border-gray-700 bg-gray-800/60 p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
          Activity Over Time
        </h3>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={activityByDay}>
            <defs>
              <linearGradient id="gradTotal" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: "#9ca3af" }}
              tickFormatter={(v: string) => v.slice(5)}
            />
            <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} allowDecimals={false} width={30} />
            <Tooltip
              contentStyle={tooltipStyle}
              labelStyle={{ color: "#d1d5db" }}
              itemStyle={{ color: "#a5b4fc" }}
            />
            <Area
              type="monotone"
              dataKey="total"
              stroke="#6366f1"
              fill="url(#gradTotal)"
              strokeWidth={2}
            />
            <Area
              type="monotone"
              dataKey="public"
              stroke="#06b6d4"
              fill="none"
              strokeWidth={1}
              strokeDasharray="4 2"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="rounded-lg border border-gray-700 bg-gray-800/60 p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
          Actions Breakdown
        </h3>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={actionBreakdown} layout="vertical">
            <XAxis type="number" tick={{ fontSize: 10, fill: "#9ca3af" }} allowDecimals={false} />
            <YAxis
              type="category"
              dataKey="name"
              tick={{ fontSize: 10, fill: "#9ca3af" }}
              width={70}
            />
            <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: "#d1d5db" }} />
            <Bar dataKey="count" radius={[0, 4, 4, 0]}>
              {actionBreakdown.map((_, i) => (
                <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="rounded-lg border border-gray-700 bg-gray-800/60 p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
          Source Distribution
        </h3>
        <ResponsiveContainer width="100%" height={200}>
          <PieChart>
            <Pie
              data={sourceBreakdown}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              outerRadius={70}
              innerRadius={40}
              paddingAngle={3}
              label={({ name, percent }: { name?: string; percent?: number }) =>
                `${name ?? ""} ${((percent ?? 0) * 100).toFixed(0)}%`
              }
              labelLine={false}
            >
              {sourceBreakdown.map((entry, i) => {
                const srcColour = Object.values(SOURCE_LABELS).find(
                  (s) => s.label === entry.name,
                )?.colour;
                return <Cell key={i} fill={srcColour ?? CHART_PALETTE[i % CHART_PALETTE.length]} />;
              })}
            </Pie>
            <Tooltip contentStyle={tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: 11, color: "#9ca3af" }} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="rounded-lg border border-gray-700 bg-gray-800/60 p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
          Most Active Tables
        </h3>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={tableBreakdown} layout="vertical">
            <XAxis type="number" tick={{ fontSize: 10, fill: "#9ca3af" }} allowDecimals={false} />
            <YAxis
              type="category"
              dataKey="name"
              tick={{ fontSize: 10, fill: "#9ca3af" }}
              width={100}
            />
            <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: "#d1d5db" }} />
            <Bar dataKey="count" radius={[0, 4, 4, 0]} fill="#8b5cf6" />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="rounded-lg border border-gray-700 bg-gray-800/60 p-4 lg:col-span-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-3">
          Top Actors
        </h3>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={topActors}>
            <XAxis
              dataKey="name"
              tick={{ fontSize: 10, fill: "#9ca3af" }}
              interval={0}
              angle={-20}
              textAnchor="end"
              height={50}
            />
            <YAxis tick={{ fontSize: 10, fill: "#9ca3af" }} allowDecimals={false} width={30} />
            <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: "#d1d5db" }} />
            <Bar dataKey="count" radius={[4, 4, 0, 0]}>
              {topActors.map((_, i) => (
                <Cell key={i} fill={CHART_PALETTE[i % CHART_PALETTE.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
