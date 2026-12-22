import { useEffect, useRef, useState } from "react";
import { formatEventDate, PublicEvent } from "../../../lib/eventsController";
import {
  EventTodoItem,
  EventDocLink,
  loadEventTodos,
  toggleTodoItem,
  addTodoItem,
  deleteTodoItem,
  loadEventNote,
  saveEventNote,
  loadEventDocLinks,
  addDocLink,
  deleteDocLink,
} from "../../../lib/eventTodoController";
import { showSaveError } from "./saveError";
import { TodoItemSidebar } from "./TodoItemSidebar";

export function EventTodoPanel({ event, onClose }: { event: PublicEvent; onClose: () => void }) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [todos, setTodos] = useState<EventTodoItem[]>([]);
  const [eventNote, setEventNote] = useState("");
  const [docLinks, setDocLinks] = useState<EventDocLink[]>([]);
  const [activeTodo, setActiveTodo] = useState<EventTodoItem | null>(null);

  const [newTaskLabel, setNewTaskLabel] = useState("");
  const [newLinkTitle, setNewLinkTitle] = useState("");
  const [newLinkUrl, setNewLinkUrl] = useState("");

  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [noteSaving, setNoteSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setActiveTodo(null);
    Promise.all([loadEventTodos(event.id), loadEventNote(event.id), loadEventDocLinks(event.id)])
      .then(([todoData, noteData, linkData]) => {
        if (cancelled) return;
        setTodos(todoData);
        setEventNote(noteData?.content ?? "");
        setDocLinks(linkData);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Failed to load event todo data:", err);
        setLoadError("Couldn't load this event's to-dos. Close and open it to try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [event.id]);

  const handleToggle = async (id: string, completed: boolean) => {
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, completed } : t)));
    setActiveTodo((prev) => (prev?.id === id ? { ...prev, completed } : prev));
    try {
      await toggleTodoItem(id, completed);
    } catch {
      setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, completed: !completed } : t)));
      setActiveTodo((prev) => (prev?.id === id ? { ...prev, completed: !completed } : prev));
      showSaveError("Couldn't update the task.");
    }
  };

  const handleNotesChange = (id: string, notes: string) => {
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, item_notes: notes } : t)));
    setActiveTodo((prev) => (prev?.id === id ? { ...prev, item_notes: notes } : prev));
  };

  const handleLabelChange = (id: string, label: string) => {
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, label } : t)));
    setActiveTodo((prev) => (prev?.id === id ? { ...prev, label } : prev));
  };

  const handleAddTask = async () => {
    const label = newTaskLabel.trim();
    if (!label) return;
    try {
      const item = await addTodoItem(event.id, label);
      setTodos((prev) => [...prev, item]);
      setNewTaskLabel("");
    } catch {
      showSaveError("Couldn't add the task. Please try again.");
    }
  };

  const handleDeleteTask = async (id: string) => {
    if (!confirm("Delete this task?")) return;
    const before = todos;
    setTodos((prev) => prev.filter((t) => t.id !== id));
    if (activeTodo?.id === id) setActiveTodo(null);
    try {
      await deleteTodoItem(id);
    } catch {
      setTodos(before);
      showSaveError("Couldn't delete the task.");
    }
  };

  const handleEventNoteChange = (value: string) => {
    setEventNote(value);
    if (noteTimer.current) clearTimeout(noteTimer.current);
    setNoteSaving(true);
    noteTimer.current = setTimeout(async () => {
      try {
        await saveEventNote(event.id, value);
      } catch {
        showSaveError("The event note didn't save. Keep typing to try again.");
      } finally {
        setNoteSaving(false);
      }
    }, 1000);
  };

  const handleAddLink = async () => {
    const title = newLinkTitle.trim();
    const url = newLinkUrl.trim();
    if (!title || !url) return;
    try {
      const link = await addDocLink(event.id, title, url);
      setDocLinks((prev) => [...prev, link]);
      setNewLinkTitle("");
      setNewLinkUrl("");
    } catch (err) {
      showSaveError(err instanceof Error ? err.message : "Couldn't add the link.");
    }
  };

  const handleDeleteLink = async (id: string) => {
    if (!confirm("Remove this link?")) return;
    const before = docLinks;
    setDocLinks((prev) => prev.filter((l) => l.id !== id));
    try {
      await deleteDocLink(id);
    } catch {
      setDocLinks(before);
      showSaveError("Couldn't remove the link.");
    }
  };

  const completedCount = todos.filter((t) => t.completed).length;

  return (
    <>
      {/* Mobile backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/60 z-40 sm:hidden"
        aria-hidden="true"
      />

      <aside className="fixed right-0 top-0 w-full sm:w-[520px] max-w-full h-full bg-[#07090f] border-l-2 border-[#6E80DA]/60 z-50 overflow-y-auto shadow-2xl flex flex-col">
        {/* Sticky header */}
        <div className="sticky top-0 bg-[#07090f] border-b border-white/10 px-5 py-4 flex items-start justify-between gap-4 z-10">
          <div className="flex flex-col gap-0.5 min-w-0">
            <button
              onClick={onClose}
              className="text-white/40 font-sans text-xs hover:text-white transition-colors self-start mb-1"
            >
              ← All Events
            </button>
            <h2 className="font-sans text-white text-sm leading-snug">{event.title}</h2>
            <p className="font-sans text-white/40 text-xs">{formatEventDate(event.event_date)}</p>
          </div>
          {!loading && (
            <span
              className={`shrink-0 mt-1 px-2 py-1 rounded font-sans text-xs border ${
                completedCount === todos.length && todos.length > 0
                  ? "border-green-500/60 text-green-400"
                  : "border-white/20 text-white/50"
              }`}
            >
              {completedCount}/{todos.length}
            </span>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center flex-1">
            <p className="font-pixelify text-white/50">Loading…</p>
          </div>
        ) : loadError ? (
          <div className="flex items-center justify-center flex-1 px-5">
            <p role="alert" className="font-pixelify text-red-400 text-center">
              {loadError}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-8 px-5 py-6">
            {/* Checklist */}
            <section>
              <p className="text-xs text-white/40 font-sans uppercase tracking-widest mb-3">
                Checklist
              </p>
              <ul className="flex flex-col gap-2">
                {todos.map((todo) => (
                  <li
                    key={todo.id}
                    className={`flex items-center gap-3 border rounded px-3 py-3 cursor-pointer transition-colors ${
                      activeTodo?.id === todo.id
                        ? "border-[#6E80DA] bg-[#6E80DA]/10"
                        : "border-white/10 hover:border-white/25"
                    }`}
                    onClick={() => setActiveTodo(activeTodo?.id === todo.id ? null : todo)}
                  >
                    <input
                      type="checkbox"
                      checked={todo.completed}
                      onChange={(e) => {
                        e.stopPropagation();
                        handleToggle(todo.id, e.target.checked);
                      }}
                      onClick={(e) => e.stopPropagation()}
                      className="w-4 h-4 accent-[#6E80DA] cursor-pointer shrink-0"
                    />
                    <span
                      className={`flex-1 font-sans text-xs leading-relaxed ${todo.completed ? "line-through text-white/25" : "text-white"}`}
                    >
                      {todo.label}
                    </span>
                    {todo.item_notes && (
                      <span className="text-white/25 text-xs font-sans shrink-0">notes</span>
                    )}
                    {!todo.is_default && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTask(todo.id);
                        }}
                        className="text-white/20 hover:text-red-400 transition-colors shrink-0 text-base leading-none"
                        title="Delete task"
                      >
                        ×
                      </button>
                    )}
                  </li>
                ))}
              </ul>

              <div className="flex gap-2 mt-3">
                <input
                  value={newTaskLabel}
                  onChange={(e) => setNewTaskLabel(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddTask()}
                  placeholder="Add a task…"
                  className="flex-1 p-2 rounded bg-black border border-white/15 text-white text-xs font-sans focus:outline-none focus:border-[#6E80DA] placeholder:text-white/20"
                />
                <button
                  onClick={handleAddTask}
                  disabled={!newTaskLabel.trim()}
                  className="px-3 py-2 border border-[#6E80DA] rounded font-sans text-white text-xs hover:bg-[#6E80DA]/20 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  Add
                </button>
              </div>
            </section>

            {/* General Notes */}
            <section>
              <div className="flex items-center gap-3 mb-3">
                <p className="text-xs text-white/40 font-sans uppercase tracking-widest">Notes</p>
                {noteSaving && <span className="text-xs text-white/25 font-sans">Saving…</span>}
              </div>
              <textarea
                value={eventNote}
                onChange={(e) => handleEventNoteChange(e.target.value)}
                placeholder="General event notes, reminders, context…"
                rows={5}
                className="w-full p-3 rounded bg-black border border-white/15 text-white text-sm resize-y focus:outline-none focus:border-[#6E80DA] placeholder:text-white/20"
              />
            </section>

            {/* Linked Documents */}
            <section>
              <p className="text-xs text-white/40 font-sans uppercase tracking-widest mb-3">
                Linked Documents
              </p>

              {docLinks.length > 0 ? (
                <ul className="flex flex-col gap-2 mb-3">
                  {docLinks.map((link) => (
                    <li
                      key={link.id}
                      className="flex items-center gap-3 border border-white/10 rounded px-3 py-2.5"
                    >
                      <a
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 font-sans text-[#6E80DA] hover:text-white text-xs transition-colors truncate"
                      >
                        {link.title}
                      </a>
                      <button
                        onClick={() => handleDeleteLink(link.id)}
                        className="text-white/20 hover:text-red-400 transition-colors shrink-0 text-base leading-none"
                        title="Remove link"
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="font-sans text-white/25 text-xs mb-3">No documents linked yet.</p>
              )}

              <div className="flex flex-col gap-2">
                <input
                  value={newLinkTitle}
                  onChange={(e) => setNewLinkTitle(e.target.value)}
                  placeholder="Link title (e.g. Meeting Minutes)"
                  className="w-full p-2 rounded bg-black border border-white/15 text-white text-xs font-sans focus:outline-none focus:border-[#6E80DA] placeholder:text-white/20"
                />
                <div className="flex gap-2">
                  <input
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handleAddLink()}
                    placeholder="https://docs.google.com/…"
                    className="flex-1 p-2 rounded bg-black border border-white/15 text-white text-xs font-sans focus:outline-none focus:border-[#6E80DA] placeholder:text-white/20"
                  />
                  <button
                    onClick={handleAddLink}
                    disabled={!newLinkTitle.trim() || !newLinkUrl.trim()}
                    className="px-3 py-2 border border-[#6E80DA] rounded font-sans text-white text-xs hover:bg-[#6E80DA]/20 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    Add
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}
      </aside>

      {/* Task detail sidebar stacked on top */}
      {activeTodo && (
        <TodoItemSidebar
          item={activeTodo}
          onClose={() => setActiveTodo(null)}
          onToggle={handleToggle}
          onNotesChange={handleNotesChange}
          onLabelChange={handleLabelChange}
        />
      )}
    </>
  );
}

// ── Main Page ──────────────────────────────────────────────────────────────────
