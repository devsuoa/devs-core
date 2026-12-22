import React from "react";
import { useImagePicker } from "../../../lib/useImagePicker";
import { uploadEventImage } from "../../../lib/manageEventsController";

/** Upload box for an event's image. The API checks the file's type and size again. */
export const ImageDropZone: React.FC<{
  imageUrl: string | null;
  onUpload: (url: string) => void;
  onRemove: () => void;
  onError: (msg: string) => void;
}> = ({ imageUrl, onUpload, onRemove, onError }) => {
  const picker = useImagePicker(async (file) => {
    try {
      onUpload(await uploadEventImage(file));
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : "Image upload failed.");
    }
  }, onError);
  const uploading = picker.busy;

  return (
    // The whole row still takes a dropped file.
    <div
      className={`flex flex-wrap items-center gap-3 rounded border-2 border-dashed p-1 transition-colors ${
        picker.dragOver ? "border-white/60 bg-white/5" : "border-transparent"
      }`}
      {...picker.dropProps}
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
        onClick={picker.open}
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
      <input {...picker.inputProps} />
    </div>
  );
};
