import React, { useRef, useState } from "react";

/**
 * Click-or-drop picking of one image file, shared by the upload boxes. Spread `dropProps` on the
 * drop target and `inputProps` on a hidden <input>; `open()` shows the file chooser. While
 * `onImage` runs (e.g. an upload) `busy` is true and new files are ignored. Only checks the file
 * claims to be an image: the API checks what it really is.
 */
export function useImagePicker(
  onImage: (file: File) => void | Promise<void>,
  onError: (message: string) => void,
  disabled = false,
) {
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const off = disabled || busy;

  const take = async (file: File | undefined) => {
    if (!file || off) return;
    if (!file.type.startsWith("image/")) {
      onError("Only image files are supported.");
      return;
    }
    setBusy(true);
    try {
      await onImage(file);
    } finally {
      setBusy(false);
    }
  };

  return {
    dragOver,
    busy,
    open: () => {
      if (!off) inputRef.current?.click();
    },
    dropProps: {
      onDragOver: (e: React.DragEvent) => {
        e.preventDefault();
        if (!off) setDragOver(true);
      },
      onDragLeave: () => setDragOver(false),
      onDrop: (e: React.DragEvent) => {
        e.preventDefault();
        setDragOver(false);
        take(e.dataTransfer.files[0]);
      },
    },
    inputProps: {
      ref: inputRef,
      type: "file",
      accept: "image/*",
      className: "hidden",
      disabled: off,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
        take(e.target.files?.[0]);
        e.target.value = ""; // choosing the same file again still counts
      },
    },
  };
}
