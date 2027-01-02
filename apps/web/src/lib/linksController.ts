import { useState, useEffect, useCallback } from "react";
import { api } from "./api";

export interface Link {
  id: string;
  title: string;
  url: string;
  is_active: boolean;
  active_from: string | null;
  active_to: string | null;
  display_order: number;
  is_spacer: boolean;
  custom_icon: string | null;
  created_at: string;
  updated_at: string;
}

export interface LinkFormData {
  title: string;
  url: string;
  is_active: boolean;
  active_from: string | null;
  active_to: string | null;
  display_order?: number;
  is_spacer?: boolean;
  custom_icon?: string | null;
}

export function getFaviconUrl(url: string): string {
  try {
    const domain = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
  } catch {
    return "https://www.google.com/s2/favicons?domain=example.com&sz=64";
  }
}

/**
 * Same rule as the API: spacers follow is_active; links must also be inside their date window.
 */
export function isLinkCurrentlyActive(link: Link, now = new Date()): boolean {
  if (!link.is_active) return false;
  if (link.is_spacer) return true;
  if (link.active_from && now < new Date(link.active_from)) return false;
  return !link.active_to || now <= new Date(link.active_to);
}

/**
 * Fetch the links visitors should see. The API applies the active and date-range rules;
 * filtering again here keeps the page right if a link expires while it is open.
 */
export async function fetchActiveLinks(): Promise<Link[]> {
  const data = await api<Link[]>("/api/links");
  return data.filter((link) => isLinkCurrentlyActive(link));
}

export function fetchAllLinks(): Promise<Link[]> {
  return api<Link[]>("/api/admin/links");
}

export function createLink(linkData: LinkFormData): Promise<Link> {
  return api<Link>("/api/admin/links", { method: "POST", body: linkData });
}

/**
 * Update an existing link. Send the whole form: the API replaces every field.
 */
export function updateLink(id: string, linkData: LinkFormData): Promise<Link> {
  return api<Link>(`/api/admin/links/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: linkData,
  });
}

export async function deleteLink(id: string): Promise<void> {
  await api(`/api/admin/links/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function saveLinkOrder(ids: string[]): Promise<void> {
  await api("/api/admin/links/order", { method: "PUT", body: { ids } });
}

export function useLinksManagement(enabled: boolean) {
  const [links, setLinks] = useState<Link[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLinks = useCallback(async () => {
    try {
      setError(null);
      setLinks(await fetchAllLinks());
    } catch (err) {
      console.error(err);
      setError("Couldn't load links. Refresh to try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled) loadLinks();
  }, [enabled, loadLinks]);

  const addLink = async (linkData: LinkFormData) => {
    await createLink(linkData);
    await loadLinks();
  };

  const editLink = async (id: string, linkData: LinkFormData) => {
    await updateLink(id, linkData);
    await loadLinks();
  };

  const removeLink = async (id: string) => {
    await deleteLink(id);
    await loadLinks();
  };

  /** Shows the new order straight away; reloads the saved order either way, so a failed save snaps back. */
  const reorderLink = async (newOrderedLinks: Link[]) => {
    setLinks(newOrderedLinks);
    try {
      await saveLinkOrder(newOrderedLinks.map((link) => link.id));
    } finally {
      await loadLinks();
    }
  };

  return { links, loading, error, addLink, editLink, removeLink, reorderLink };
}

export const uploadLinkIcon = async (file: File): Promise<string> => {
  const form = new FormData();
  form.append("file", file);
  const { url } = await api<{ url: string }>("/api/admin/uploads/link-icon", {
    method: "POST",
    form,
  });
  return url;
};

export function useActiveLinks() {
  const [links, setLinks] = useState<Link[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchActiveLinks()
      .then(setLinks)
      .catch((err) => {
        console.error(err);
        setError("Couldn't load links. Please try again later.");
      })
      .finally(() => setLoading(false));
  }, []);

  return { links, loading, error };
}
