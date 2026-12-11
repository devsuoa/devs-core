import React, { useCallback, useRef, useState } from "react";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import { PageTitle } from "../../components/PageTitle";
import CloseConfirmDialog from "../../components/CloseConfirmDialog";
import { showSiteToast } from "../../components/SiteToast";
import { useAdminDashboard } from "../../lib/adminDashboardController";
import {
  useLinksManagement,
  uploadLinkIcon,
  Link,
  LinkFormData,
  getFaviconUrl,
  isLinkCurrentlyActive,
} from "../../lib/linksController";
import { Link as RouterLink } from "react-router-dom";

import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

const EMPTY_FORM: LinkFormData = {
  title: "",
  url: "",
  is_active: true,
  active_from: null,
  active_to: null,
  is_spacer: false,
  custom_icon: null,
};

const buttonClass =
  "pixel-button font-silkscreen text-[10px] sm:text-[8px] px-4 py-2 min-h-[40px] touch-manipulation";

function errorMessage(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

function showError(err: unknown, fallback: string) {
  console.error(err);
  showSiteToast(errorMessage(err, fallback), { variant: "error" });
}

const ImageDropZone: React.FC<{
  imageUrl: string | null;
  onUpload: (url: string) => void;
}> = ({ imageUrl, onUpload }) => {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        showSiteToast("Only image files are supported.", { variant: "error" });
        return;
      }
      setUploading(true);
      try {
        onUpload(await uploadLinkIcon(file));
      } catch (err: unknown) {
        showError(err, "Image upload failed.");
      } finally {
        setUploading(false);
      }
    },
    [onUpload],
  );

  return (
    <div>
      <button
        type="button"
        aria-label={imageUrl ? "Replace custom icon" : "Upload custom icon"}
        disabled={uploading}
        className={`pixel-input w-full min-h-[100px] p-4 border-dashed flex flex-col items-center justify-center gap-3 cursor-pointer transition-colors ${dragOver ? "opacity-70" : ""}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const file = e.dataTransfer.files[0];
          if (file) handleFile(file);
        }}
      >
        {uploading ? (
          <span className="font-pixelify text-xs text-white/70">Uploading...</span>
        ) : imageUrl ? (
          <>
            <img src={imageUrl} alt="Icon preview" className="w-10 h-10 object-contain" />
            <span className="font-pixelify text-xs text-white/50">Click or drop to replace</span>
          </>
        ) : (
          <>
            <span className="font-pixelify text-xs text-white/70">
              Drag & drop or click to upload icon
            </span>
            <span className="font-pixelify text-xs text-white/40">PNG, JPG, SVG, WEBP</span>
          </>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = "";
        }}
      />
    </div>
  );
};

const ActiveBadge: React.FC<{ active: boolean }> = ({ active }) =>
  active ? (
    <span className="font-pixelify text-green-400 text-[0.8rem]">ACTIVE</span>
  ) : (
    <span className="font-pixelify text-gray-400 text-[0.8rem]">INACTIVE</span>
  );

const DateRange: React.FC<{ link: Link }> = ({ link }) =>
  link.active_from || link.active_to ? (
    <div className="font-pixelify text-gray-500 text-[0.8rem] mt-2">
      {link.active_from && `From: ${new Date(link.active_from).toLocaleDateString()}`}
      {link.active_from && link.active_to && " | "}
      {link.active_to && `To: ${new Date(link.active_to).toLocaleDateString()}`}
    </div>
  ) : null;

const SortableLinkItem: React.FC<{
  link: Link;
  onEdit: (link: Link) => void;
  onDelete: (link: Link) => void;
}> = ({ link, onEdit, onDelete }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: link.id,
  });
  // dnd-kit sets the drag position every frame, so it has to be an inline style.
  const style = { transform: CSS.Transform.toString(transform), transition };
  const active = isLinkCurrentlyActive(link);

  const buttons = (
    <div className="flex gap-2 shrink-0">
      <button onClick={() => onEdit(link)} className={buttonClass}>
        Edit
      </button>
      <button
        onClick={() => onDelete(link)}
        className={`${buttonClass} !text-red-400 hover:!text-red-300`}
      >
        Delete
      </button>
    </div>
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`pixel-panel relative font-pixelify text-[1rem] flex flex-col sm:flex-row gap-3 sm:gap-4 p-4 sm:p-6 rounded break-words min-w-0 cursor-pointer ${
        isDragging ? "opacity-50 z-10" : "z-[1]"
      } ${link.is_spacer ? "border-dashed bg-white/5 sm:items-start" : "bg-[#1a1a1a] sm:items-center"}`}
      {...attributes}
      {...listeners}
    >
      {link.is_spacer ? (
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-2">
            <span className="text-white/70 text-[10px]">{link.title || "(Empty Space)"}</span>
            <span className="text-gray-500 text-[8px]">SPACER</span>
            <ActiveBadge active={active} />
          </div>
          <DateRange link={link} />
        </div>
      ) : (
        <div className="flex items-start gap-3 flex-1 min-w-0">
          <img
            src={link.custom_icon || getFaviconUrl(link.url)}
            alt=""
            className="shrink-0 object-contain rounded w-10 h-10"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <span className="text-white">{link.title}</span>
              <ActiveBadge active={active} />
            </div>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gray-400 text-[0.8rem] hover:text-white break-all block"
            >
              {link.url}
            </a>
            <DateRange link={link} />
          </div>
        </div>
      )}
      {buttons}
    </div>
  );
};

const ManageLinks: React.FC = () => {
  const { loading: authLoading, authorized } = useAdminDashboard();
  const { links, loading, error, addLink, editLink, removeLink, reorderLink } =
    useLinksManagement(authorized);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingLink, setEditingLink] = useState<Link | null>(null);
  const [deleting, setDeleting] = useState<Link | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<LinkFormData>(EMPTY_FORM);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  if (authLoading || (authorized && loading)) {
    return (
      <>
        <Header />
        <PageTitle title="Manage Links" className="mt-[5vh]" />
        <div className="flex items-center justify-center min-h-[50vh]">
          <p role="status" className="font-pixelify text-white">
            Loading...
          </p>
        </div>
        <Footer />
      </>
    );
  }

  if (!authorized) return null;

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const oldIndex = links.findIndex((l) => l.id === active.id);
    const newIndex = links.findIndex((l) => l.id === over.id);
    reorderLink(arrayMove(links, oldIndex, newIndex)).catch((err) =>
      showError(err, "Couldn't save the new order."),
    );
  };

  const closeForm = () => {
    setShowAddForm(false);
    setEditingLink(null);
    setFormData(EMPTY_FORM);
  };

  const openAddForm = (isSpacer: boolean) => {
    setEditingLink(null);
    setFormData({ ...EMPTY_FORM, is_spacer: isSpacer });
    setShowAddForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.is_spacer && !formData.url.trim()) {
      showSiteToast("URL is required for links.", { variant: "error" });
      return;
    }
    if (
      formData.active_from &&
      formData.active_to &&
      new Date(formData.active_from) > new Date(formData.active_to)
    ) {
      showSiteToast("Active From date must be before or equal to Active To date.", {
        variant: "error",
      });
      return;
    }

    setSaving(true);
    try {
      if (editingLink) await editLink(editingLink.id, formData);
      else await addLink(formData);
      closeForm();
    } catch (err) {
      showError(err, "Couldn't save the link.");
    } finally {
      setSaving(false);
    }
  };

  const handleEditClick = (link: Link) => {
    setEditingLink(link);
    setFormData({
      title: link.title,
      url: link.url,
      is_active: link.is_active,
      active_from: link.active_from,
      active_to: link.active_to,
      is_spacer: link.is_spacer,
      custom_icon: link.custom_icon,
    });
    setShowAddForm(false);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await removeLink(deleting.id);
      setDeleting(null);
    } catch (err) {
      showError(err, "Couldn't delete the link.");
    }
  };

  const kind = formData.is_spacer ? "Spacer" : "Link";

  return (
    <>
      <Header />
      <div className="px-[8vw] pt-4 sm:pt-6">
        <RouterLink
          to="/admin/dashboard"
          className="font-silkscreen text-sm sm:text-base text-white/80 hover:text-white py-2 touch-manipulation w-fit"
        >
          ← Back to dashboard
        </RouterLink>
      </div>
      <PageTitle
        title="Manage Links"
        subtext="Add, edit, and manage active links"
        className="mt-[5vh]"
      />
      <div className="flex items-center justify-center mb-8 sm:mb-[10vh] px-4 sm:px-6 py-8 sm:py-12">
        <div className="w-full sm:max-w-[90%] md:max-w-[75%] lg:w-[50vw] lg:max-w-[900px]">
          {error && (
            <div role="alert" className="pixel-panel font-pixelify mb-4 p-4 sm:p-5">
              <p className="font-pixelify text-red-400 text-xs sm:text-[10px]">{error}</p>
            </div>
          )}

          {!showAddForm && !editingLink && (
            <div className="mb-6 flex flex-col sm:flex-row gap-3 sm:gap-4">
              <button
                onClick={() => openAddForm(false)}
                className="pixel-button font-silkscreen min-h-[44px] touch-manipulation"
              >
                Add New Link
              </button>
              <button
                onClick={() => openAddForm(true)}
                className="pixel-button font-silkscreen min-h-[44px] touch-manipulation"
              >
                Add Spacer
              </button>
            </div>
          )}

          {(showAddForm || editingLink) && (
            <div className="pixel-panel font-pixelify relative mb-6 p-6 sm:p-8 md:p-10 lg:px-10 lg:py-12">
              <h2 className="font-pixelify text-white mb-6 text-sm sm:text-xs">
                {editingLink ? `Edit ${kind}` : `Add New ${kind}`}
              </h2>
              <form onSubmit={handleSubmit}>
                <div className="mb-6">
                  <label className="pixel-label font-pixelify flex items-center cursor-pointer gap-2 touch-manipulation">
                    <input
                      type="checkbox"
                      checked={formData.is_spacer || false}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          is_spacer: e.target.checked,
                          url: e.target.checked ? "" : formData.url,
                        })
                      }
                      className="w-4 h-4 min-w-[16px] min-h-[16px]"
                    />
                    <span className="font-pixelify text-xs">This is a spacer/divider</span>
                  </label>
                </div>

                <div className="mb-6">
                  <label htmlFor="title" className="pixel-label font-pixelify block mb-4">
                    {formData.is_spacer ? "Spacer Title (optional)" : "Title"}
                    <span className="text-red-400">{formData.is_spacer ? "" : "*"}</span>
                  </label>
                  <input
                    id="title"
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="pixel-input font-pixelify w-full"
                    placeholder={
                      formData.is_spacer
                        ? "Example: Photos! 📷 (leave empty for blank space)"
                        : "Example: Sign up to be a DEVS member"
                    }
                    required={!formData.is_spacer}
                  />
                </div>

                {!formData.is_spacer && (
                  <>
                    <div className="mb-6">
                      <label htmlFor="url" className="pixel-label font-pixelify block mb-4">
                        URL<span className="text-red-400">*</span>
                      </label>
                      <input
                        id="url"
                        type="url"
                        value={formData.url}
                        onChange={(e) => setFormData({ ...formData, url: e.target.value })}
                        className="pixel-input font-pixelify w-full"
                        placeholder="https://example.com"
                        required
                      />
                    </div>

                    <div className="mb-6">
                      <p className="pixel-label font-pixelify block mb-4">Custom Icon (optional)</p>
                      <ImageDropZone
                        imageUrl={formData.custom_icon || null}
                        onUpload={(url) => setFormData((f) => ({ ...f, custom_icon: url }))}
                      />
                      <p className="font-pixelify text-gray-400 mt-2 text-[10px] sm:text-[8px]">
                        Leave empty to use the website's favicon automatically
                      </p>
                    </div>
                  </>
                )}

                <div className="mb-6">
                  <label className="pixel-label font-pixelify flex items-center cursor-pointer gap-2 touch-manipulation">
                    <input
                      type="checkbox"
                      checked={formData.is_active}
                      onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                      className="w-4 h-4 min-w-[16px] min-h-[16px]"
                    />
                    <span className="font-pixelify text-xs">Active</span>
                  </label>
                </div>

                <div className="mb-6">
                  <label htmlFor="active_from" className="pixel-label font-pixelify block mb-4">
                    Active From (optional)
                  </label>
                  <input
                    id="active_from"
                    type="date"
                    // Saved links come back as full timestamps; the date field only takes YYYY-MM-DD.
                    value={formData.active_from?.slice(0, 10) ?? ""}
                    onChange={(e) =>
                      setFormData({ ...formData, active_from: e.target.value || null })
                    }
                    className="pixel-input font-pixelify w-full"
                  />
                </div>

                <div className="mb-6">
                  <label htmlFor="active_to" className="pixel-label font-pixelify block mb-4">
                    Active To (optional)
                  </label>
                  <input
                    id="active_to"
                    type="date"
                    value={formData.active_to?.slice(0, 10) ?? ""}
                    onChange={(e) =>
                      setFormData({ ...formData, active_to: e.target.value || null })
                    }
                    className="pixel-input font-pixelify w-full"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mt-6">
                  <button
                    type="submit"
                    disabled={saving}
                    className="pixel-button font-silkscreen min-h-[44px] touch-manipulation"
                  >
                    {editingLink ? `Update ${kind}` : `Add ${kind}`}
                  </button>
                  <button
                    type="button"
                    onClick={closeForm}
                    className="pixel-button font-silkscreen min-h-[44px] touch-manipulation"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="pixel-panel relative p-6 sm:p-8 md:p-10 lg:px-10 lg:py-12 min-w-0">
            <h2 className="font-pixelify text-white mb-6 text-sm sm:text-xs">
              All Links ({links.length})
            </h2>
            {links.length === 0 ? (
              <p className="font-pixelify text-white text-center text-xs sm:text-[10px]">
                No links yet. Add your first link!
              </p>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={links.map((l) => l.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="flex flex-col gap-4">
                    {links.map((link) => (
                      <SortableLinkItem
                        key={link.id}
                        link={link}
                        onEdit={handleEditClick}
                        onDelete={setDeleting}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </div>
        </div>
      </div>

      <CloseConfirmDialog
        isOpen={deleting !== null}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
        title="Delete link"
        description={`Delete "${deleting?.title || "this spacer"}"? This can't be undone.`}
        cancelLabel="Keep link"
        confirmLabel="Delete"
      />

      <Footer />
    </>
  );
};

export default ManageLinks;
