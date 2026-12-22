import { expect, test, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type React from "react";
import { useImagePicker } from "./useImagePicker";

const drop = (file: File) =>
  ({ preventDefault: () => {}, dataTransfer: { files: [file] } }) as unknown as React.DragEvent;
const png = new File(["x"], "a.png", { type: "image/png" });

test("takes an image and refuses anything else", async () => {
  const onImage = vi.fn();
  const onError = vi.fn();
  const { result } = renderHook(() => useImagePicker(onImage, onError));

  await act(async () => result.current.dropProps.onDrop(drop(new File(["x"], "a.pdf"))));
  expect(onError).toHaveBeenCalledWith("Only image files are supported.");
  expect(onImage).not.toHaveBeenCalled();

  await act(async () => result.current.dropProps.onDrop(drop(png)));
  expect(onImage).toHaveBeenCalledWith(png);
});

test("ignores new files while one is still being handled, or when disabled", async () => {
  let finish = () => {};
  const onImage = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
  const { result } = renderHook(() => useImagePicker(onImage, vi.fn()));

  await act(async () => result.current.dropProps.onDrop(drop(png)));
  expect(result.current.busy).toBe(true);
  await act(async () => result.current.dropProps.onDrop(drop(png)));
  expect(onImage).toHaveBeenCalledTimes(1);

  await act(async () => finish());
  expect(result.current.busy).toBe(false);

  const disabled = renderHook(() => useImagePicker(onImage, vi.fn(), true));
  await act(async () => disabled.result.current.dropProps.onDrop(drop(png)));
  expect(onImage).toHaveBeenCalledTimes(1);
});
