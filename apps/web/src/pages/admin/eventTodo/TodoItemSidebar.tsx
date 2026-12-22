import { useEffect, useRef, useState } from "react";
import {
  EventTodoItem,
  TodoComment,
  updateTodoItemNotes,
  updateTodoItemLabel,
  loadTodoComments,
  addTodoComment,
} from "../../../lib/eventTodoController";
import { showSaveError } from "./saveError";

function formatNZDate(utcDate: string) {
  return new Intl.DateTimeFormat("en-NZ", {
    timeZone: "Pacific/Auckland",
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(utcDate));
}

// ── Task Detail Sidebar ────────────────────────────────────────────────────────

export function TodoItemSidebar({
  item,
  onClose,
  onToggle,
  onNotesChange,
  onLabelChange,
}: {
  item: EventTodoItem;
  onClose: () => void;
  onToggle: (id: string, completed: boolean) => void;
  onNotesChange: (id: string, notes: string) => void;
  onLabelChange: (id: string, label: string) => void;
}) {
  const [notes, setNotes] = useState(item.item_notes ?? "");
  const [label, setLabel] = useState(item.label);
  const [saving, setSaving] = useState(false);
  const notesTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [comments, setComments] = useState<TodoComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentText, setCommentText] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const commentsEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setNotes(item.item_notes ?? "");
    setLabel(item.label);
    setComments([]);
    setCommentText("");
    setCommentsLoading(true);
    loadTodoComments(item.id)
      .then(setComments)
      .catch((err) => {
        console.error(err);
        showSaveError("Couldn't load comments.");
      })
      .finally(() => setCommentsLoading(false));
  }, [item.id, item.item_notes, item.label]);

  useEffect(() => {
    commentsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [comments]);

  const handleNotesChange = (value: string) => {
    setNotes(value);
    if (notesTimer.current) clearTimeout(notesTimer.current);
    setSaving(true);
    notesTimer.current = setTimeout(async () => {
      try {
        await updateTodoItemNotes(item.id, value);
        onNotesChange(item.id, value);
      } catch {
        showSaveError("Notes didn't save. Keep typing to try again.");
      } finally {
        setSaving(false);
      }
    }, 1000);
  };

  const handleLabelBlur = async () => {
    if (item.is_default || label.trim() === item.label) return;
    try {
      await updateTodoItemLabel(item.id, label.trim());
      onLabelChange(item.id, label.trim());
    } catch {
      setLabel(item.label);
      showSaveError("Couldn't rename the task.");
    }
  };

  const handleAddComment = async () => {
    const msg = commentText.trim();
    if (!msg) return;
    setCommentSubmitting(true);
    try {
      const comment = await addTodoComment(item.id, msg);
      setComments((prev) => [...prev, comment]);
      setCommentText("");
    } catch {
      showSaveError("Couldn't post the comment. Please try again.");
    } finally {
      setCommentSubmitting(false);
    }
  };

  return (
    <aside className="fixed right-0 top-0 w-full sm:w-[400px] max-w-full h-full bg-black border-l-2 border-[#6E80DA] p-4 sm:p-6 z-60 overflow-y-auto shadow-2xl flex flex-col gap-5">
      <button onClick={onClose} className="text-white/70 font-sans text-sm self-start">
        ← Back
      </button>

      <div>
        <p className="text-xs text-white/50 font-sans mb-1 uppercase tracking-widest">Task</p>
        {item.is_default ? (
          <h2 className="font-sans text-white text-base leading-relaxed">{item.label}</h2>
        ) : (
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onBlur={handleLabelBlur}
            className="w-full p-2 rounded bg-black border border-white/30 text-white font-sans text-sm focus:outline-none focus:border-[#6E80DA]"
          />
        )}
      </div>

      <div className="flex items-center gap-3">
        <input
          id="item-completed"
          type="checkbox"
          checked={item.completed}
          onChange={(e) => onToggle(item.id, e.target.checked)}
          className="w-4 h-4 accent-[#6E80DA] cursor-pointer"
        />
        <label
          htmlFor="item-completed"
          className="font-sans text-white/80 text-sm cursor-pointer select-none"
        >
          Mark as completed
        </label>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <p className="text-xs text-white/50 font-sans uppercase tracking-widest">Notes</p>
          {saving && <span className="text-xs text-white/30 font-sans">Saving…</span>}
        </div>
        <textarea
          value={notes}
          onChange={(e) => handleNotesChange(e.target.value)}
          placeholder="Add notes, context, or action details here…"
          rows={5}
          className="w-full p-3 rounded bg-black border border-white/20 text-white text-sm resize-none focus:outline-none focus:border-[#6E80DA] placeholder:text-white/20"
        />
      </div>

      <div className="border-t border-white/10" />

      <div className="flex flex-col gap-3">
        <p className="text-xs text-white/50 font-sans uppercase tracking-widest">Comments</p>

        {commentsLoading ? (
          <p className="font-sans text-white/30 text-xs">Loading…</p>
        ) : comments.length === 0 ? (
          <p className="font-sans text-white/20 text-xs">No comments yet.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {comments.map((c) => (
              <li key={c.id} className="flex flex-col gap-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="font-sans text-[#6E80DA] text-xs">{c.author_name}</span>
                  <span className="font-sans text-white/30 text-xs">
                    {formatNZDate(c.created_at)}
                  </span>
                </div>
                <p className="text-white/80 text-sm leading-relaxed whitespace-pre-wrap">
                  {c.message}
                </p>
              </li>
            ))}
            <div ref={commentsEndRef} />
          </ul>
        )}

        <textarea
          value={commentText}
          onChange={(e) => setCommentText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleAddComment();
          }}
          placeholder="Add a comment… (⌘↵ to submit)"
          rows={3}
          className="w-full p-3 rounded bg-black border border-white/20 text-white text-sm resize-none focus:outline-none focus:border-[#6E80DA] placeholder:text-white/20"
        />
        <button
          onClick={handleAddComment}
          disabled={!commentText.trim() || commentSubmitting}
          className="w-full py-2 border border-[#6E80DA] rounded font-sans text-white text-sm hover:bg-[#6E80DA]/20 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
        >
          {commentSubmitting ? "Posting…" : "Post Comment"}
        </button>
      </div>
    </aside>
  );
}
