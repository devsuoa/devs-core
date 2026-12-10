import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import { PageTitle } from "../../components/PageTitle";
import TaskColumn from "../../components/TaskColumn";
import TaskSidebar from "../../components/TaskSidebar";
import TaskListView from "../../components/TaskListView";
import { Task, TaskStatus } from "../../components/TaskCard";
import TaskCalendarView from "../../components/TaskCalendarView";
import { showSiteToast } from "../../components/SiteToast";

import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
  DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { useAdminDashboard } from "../../lib/adminDashboardController";
import {
  STATUSES,
  GLOBAL_TEAMS,
  getCurrentUserTeam,
  loadTasks,
  persistLane,
  sortByOrder,
  reindex,
  isStatus,
  createTask,
  updateTask,
} from "../../lib/taskTrackerController";

type ViewMode = "board" | "list" | "calendar";

const VIEWS: { key: ViewMode; label: string }[] = [
  { key: "board", label: "Board" },
  { key: "list", label: "List" },
  { key: "calendar", label: "Calendar" },
];

export default function TaskTracker() {
  const { loading, authorized } = useAdminDashboard();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksLoaded, setTasksLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [sidebarMode, setSidebarMode] = useState<"create" | "edit" | null>(null);
  const [userTeam, setUserTeam] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("board");

  const reload = async () => {
    try {
      setTasks(await loadTasks());
      setLoadError(null);
    } catch (error) {
      console.error("Failed to load tasks:", error);
      setLoadError("Couldn't load tasks. Refresh to try again.");
    } finally {
      setTasksLoaded(true);
    }
  };

  useEffect(() => {
    if (loading || !authorized) return;
    getCurrentUserTeam().then(setUserTeam);
    reload();
  }, [loading, authorized]);

  const visibleTasks = useMemo(() => {
    const active = tasks.filter((t) => !t.archived);
    if (GLOBAL_TEAMS.includes(userTeam)) return active;
    return active.filter((t) => t.team === userTeam);
  }, [tasks, userTeam]);

  const tasksByStatus = useMemo(() => {
    const map: Record<TaskStatus, Task[]> = {
      todo: [],
      doing: [],
      review: [],
      done: [],
    };
    for (const t of visibleTasks) map[t.status].push(t);
    for (const s of STATUSES) map[s] = sortByOrder(map[s]);
    return map;
  }, [visibleTasks]);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    let lanesToPersist: Task[][] = [];

    setTasks((prev) => {
      const moving = prev.find((t) => t.id === active.id);
      if (!moving) return prev;

      if (!GLOBAL_TEAMS.includes(userTeam) && moving.team !== userTeam) return prev;

      const sourceStatus = moving.status;
      const destStatus = isStatus(over.id) ? over.id : prev.find((t) => t.id === over.id)?.status;

      if (!destStatus) return prev;

      const team = moving.team;

      const sourceLane = sortByOrder(
        prev.filter((t) => t.team === team && t.status === sourceStatus),
      );

      const destLane =
        sourceStatus === destStatus
          ? sourceLane
          : sortByOrder(prev.filter((t) => t.team === team && t.status === destStatus));

      const sourceIndex = sourceLane.findIndex((t) => t.id === moving.id);

      const destIndex = isStatus(over.id)
        ? destLane.length
        : destLane.findIndex((t) => t.id === over.id);

      if (sourceStatus === destStatus) {
        const reordered = reindex(arrayMove(sourceLane, sourceIndex, destIndex));
        lanesToPersist = [reordered];
        return [
          ...prev.filter((t) => !(t.team === team && t.status === sourceStatus)),
          ...reordered,
        ];
      }

      const newSource = reindex(sourceLane.filter((t) => t.id !== moving.id));

      const movedTask = { ...moving, status: destStatus };

      const newDest = reindex([
        ...destLane.slice(0, destIndex),
        movedTask,
        ...destLane.slice(destIndex),
      ]);

      lanesToPersist = [newSource, newDest];

      return [
        ...prev.filter(
          (t) => !(t.team === team && (t.status === sourceStatus || t.status === destStatus)),
        ),
        ...newSource,
        ...newDest,
      ];
    });

    try {
      for (const lane of lanesToPersist) {
        await persistLane(lane);
      }
    } catch {
      showSiteToast("Couldn't save the new order. The board has been reset.", { variant: "error" });
      await reload();
    }
  };

  if (!loading && !authorized) return null;

  return (
    <>
      <Header />
      <div className="px-[8vw] pt-4 sm:pt-6">
        <Link
          to="/admin/dashboard"
          className="font-silkscreen text-sm sm:text-base text-white/80 hover:text-white py-2 touch-manipulation w-fit"
        >
          ← Back to dashboard
        </Link>
      </div>
      <main className="px-4 sm:px-6 md:px-[8vw] py-6 md:py-12 min-h-[90vh]">
        <PageTitle
          title="Task Tracker"
          subtext="Track your tasks and their progress. You can only see tasks assigned to your team."
          className="p-0"
        />

        {/* ACTION BAR */}
        <div className="mt-4 md:mt-6 mb-6 md:mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <button
            onClick={() => {
              setActiveTask(null);
              setSidebarMode("create");
            }}
            className="px-4 sm:px-6 py-2 border-2 border-[#6E80DA] rounded text-white font-silkscreen w-full sm:w-auto shrink-0"
          >
            + Add Task
          </button>

          <div className="flex gap-2">
            {VIEWS.map((v) => (
              <button
                key={v.key}
                aria-pressed={viewMode === v.key}
                onClick={() => setViewMode(v.key)}
                className={`flex-1 sm:flex-none px-3 sm:px-4 py-2 border rounded font-silkscreen text-sm sm:text-base ${
                  viewMode === v.key
                    ? "border-[#6E80DA] text-white"
                    : "border-white/30 text-white/50"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {(loading || !tasksLoaded || loadError || visibleTasks.length === 0) && (
          <p
            role={loadError ? "alert" : "status"}
            className="mb-6 font-pixelify text-white/80 text-center"
          >
            {loadError ??
              (loading || !tasksLoaded
                ? "Loading tasks..."
                : "No tasks yet. Add one to get started.")}
          </p>
        )}

        {/* BOARD VIEW */}
        {tasksLoaded && !loadError && viewMode === "board" && (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <div className="flex overflow-x-auto gap-4 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 md:grid md:grid-cols-4 md:gap-8 md:overflow-visible snap-x snap-mandatory">
              {STATUSES.map((status) => (
                <TaskColumn
                  key={status}
                  title={status}
                  status={status}
                  tasks={tasksByStatus[status]}
                  onTaskClick={(t) => {
                    setActiveTask(t);
                    setSidebarMode("edit");
                  }}
                />
              ))}
            </div>
          </DndContext>
        )}

        {/* LIST VIEW */}
        {tasksLoaded && !loadError && viewMode === "list" && (
          <TaskListView
            tasks={visibleTasks}
            onTaskClick={(t) => {
              setActiveTask(t);
              setSidebarMode("edit");
            }}
          />
        )}

        {/* CALENDAR VIEW */}
        {tasksLoaded && !loadError && viewMode === "calendar" && (
          <TaskCalendarView
            tasks={visibleTasks}
            onTaskClick={(t) => {
              setActiveTask(t);
              setSidebarMode("edit");
            }}
          />
        )}

        {sidebarMode && (
          <TaskSidebar
            mode={sidebarMode}
            task={activeTask ?? undefined}
            onClose={() => setSidebarMode(null)}
            onCreate={async (t) => {
              // New tasks go to the bottom of their lane.
              const lane = tasks.filter((x) => x.team === t.team && x.status === t.status);
              const task = { ...t, order: Math.max(-1, ...lane.map((x) => x.order)) + 1 };
              try {
                await createTask(task);
                setTasks((p) => [...p, task]);
                setSidebarMode(null);
              } catch (error) {
                console.error("Failed to create task:", error);
                showSiteToast("Failed to create task. Please try again.", { variant: "error" });
              }
            }}
            onUpdate={async (t) => {
              try {
                await updateTask(t);
                setTasks((p) => p.map((x) => (x.id === t.id ? t : x)));
              } catch (error) {
                console.error("Failed to update task:", error);
                showSiteToast("Failed to update task. Please try again.", { variant: "error" });
              }
            }}
          />
        )}
      </main>
      <Footer />
    </>
  );
}
