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

/**
 * Get favicon URL for a given domain
 */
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

/**
 * Fetch all links (for admin)
 */
export function fetchAllLinks(): Promise<Link[]> {
  return api<Link[]>("/api/admin/links");
}

/**
 * Create a new link. Without a display_order it goes to the end of the list.
 */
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

/**
 * Delete a link
 */
export async function deleteLink(id: string): Promise<void> {
  await api(`/api/admin/links/${encodeURIComponent(id)}`, { method: "DELETE" });
}

/**
 * Save a new order in one request: each link's position in the list becomes its display_order.
 */
export async function saveLinkOrder(ids: string[]): Promise<void> {
  await api("/api/admin/links/order", { method: "PUT", body: { ids } });
}

/**
 * Hook for the admin page. Loads only once the person is a confirmed admin.
 * Changes throw, so the page can show the API's message.
 */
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

/**
 * Upload a custom icon image through the API and return its public URL
 */
export const uploadLinkIcon = async (file: File): Promise<string> => {
  const form = new FormData();
  form.append("file", file);
  const { url } = await api<{ url: string }>("/api/admin/uploads/link-icon", {
    method: "POST",
    form,
  });
  return url;
};

/**
 * Hook for displaying active links on public page
 */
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
