import React, { useCallback, useRef, useState } from "react";
import { uploadEventImage } from "../../../lib/manageEventsController";

/** Upload box for an event's image. The API checks the file's type and size again. */
export const ImageDropZone: React.FC<{
  imageUrl: string | null;
  onUpload: (url: string) => void;
  onRemove: () => void;
  onError: (msg: string) => void;
}> = ({ imageUrl, onUpload, onRemove, onError }) => {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(
    async (file: File) => {
      if (!file.type.startsWith("image/")) {
        onError("Only image files are supported.");
        return;
      }
      setUploading(true);
      try {
        const url = await uploadEventImage(file);
        onUpload(url);
      } catch (err: unknown) {
        onError(err instanceof Error ? err.message : "Image upload failed.");
      } finally {
        setUploading(false);
      }
    },
    [onUpload, onError],
  );

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile],
  );

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  };

  return (
    // The whole row still takes a dropped file.
    <div
      className={`flex flex-wrap items-center gap-3 rounded border-2 border-dashed p-1 transition-colors ${
        dragOver ? "border-white/60 bg-white/5" : "border-transparent"
      }`}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
    >
      {imageUrl && !uploading && (
        <img
          src={imageUrl}
          alt="Event thumbnail"
          className="h-16 w-auto max-w-[8rem] rounded border border-white/40 object-cover [image-rendering:auto]"
        />
      )}
      <button
        type="button"
        className="pixel-button text-xs px-4 py-2 min-h-[40px] touch-manipulation disabled:opacity-60"
        disabled={uploading}
        onClick={() => inputRef.current?.click()}
      >
        {uploading ? "Uploading..." : imageUrl ? "Replace" : "Upload Thumbnail Image"}
      </button>
      {imageUrl && !uploading && (
        <button
          type="button"
          className="pixel-button text-xs px-4 py-2 min-h-[40px] touch-manipulation text-red-400! hover:text-red-300!"
          onClick={onRemove}
        >
          Remove
        </button>
      )}
      {!imageUrl && !uploading && (
        <span className="font-sans text-xs text-white/40">PNG, JPG, GIF or WEBP</span>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onInputChange}
      />
    </div>
  );
};
