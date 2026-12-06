import { toast, type ToastOptions } from "react-toastify";
import { SiteToastContent } from "./SiteToastContent";

export type SiteToastVariant = "default" | "success" | "error";

export type SiteToastOptions = Pick<ToastOptions, "autoClose" | "position"> & {
  variant?: SiteToastVariant;
};

const defaultToastOptions: ToastOptions = {
  autoClose: 4500,
  hideProgressBar: true,
  closeButton: false,
  closeOnClick: false,
  pauseOnHover: true,
  draggable: false,
  icon: false,
  className: "!bg-transparent !p-0 !m-0 !mb-3 !min-h-0 !shadow-none !rounded-none border-0",
};

export function showSiteToast(message: string, options?: SiteToastOptions): void {
  const variant = options?.variant ?? "default";
  const toastId = `site-toast-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  toast(
    <SiteToastContent
      message={message}
      variant={variant}
      closeToast={() => toast.dismiss(toastId)}
    />,
    {
      ...defaultToastOptions,
      toastId,
      position: options?.position ?? "top-right",
      autoClose: options?.autoClose ?? defaultToastOptions.autoClose,
    },
  );
}
