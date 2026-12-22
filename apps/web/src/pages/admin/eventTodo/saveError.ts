import { showSiteToast } from "../../../components/SiteToast";

export function showSaveError(message: string) {
  showSiteToast(message, { variant: "error" });
}

// ── Event Todo Panel ───────────────────────────────────────────────────────────
