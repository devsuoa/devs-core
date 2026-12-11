# Page Not Found Handling

The **Page Not Found** page provides a consistent way to handle invalid, inaccessible, or restricted routes across the application. It ensures users are redirected to a safe fallback page instead of seeing broken UI or partial content.

This system is commonly used alongside **feature flags**, **access control**, and **route validation**.

## Purpose

- Handle invalid or unknown routes
- Block access to disabled pages
- Prevent users from viewing unfinished or restricted content
- Provide a consistent fallback experience
- Avoid rendering UI when access should not be allowed

## Core Concepts

The Page Not Found system consists of two parts:

1. **PageNotFound page** – the UI shown to the user
2. **`<Navigate to="/404" replace />`** – how a page sends the user there

## PageNotFound Page

### Route

```
/404
```

### Component

```
apps/web/src/pages/PageNotFound.tsx
```

### What it shows

- The DEVS logo and an **“Error 404 Page Not Found”** heading
- “The page you are looking for does not exist.” and a **Return to home page** link
- The DEVA mascot (`/branding/deva_not_found.png`) over the binary background. On phones it sits above the text, flipped

It has no header or footer.

### Responsibilities

- Display a user-friendly “page not found” message
- Act as the final fallback for:
  - Invalid URLs
  - Disabled features
  - Restricted pages

- Provide a consistent experience regardless of how the user reached the page

## Route-Level Fallback

The router includes a catch-all route:

```tsx
<Route path="*" element={<PageNotFound />} />
```

This ensures that **any unknown route** automatically resolves to the Page Not Found page.

## Redirecting from a page: `<Navigate to="/404" replace />`

A page that should be blocked at runtime returns React Router's `<Navigate>` instead of its UI. `replace` swaps the history entry, so the back button doesn't return to the blocked page.

Common use cases include:

- Feature flags
- Permission checks
- Invalid state detection

### Older pattern: `onPageNotFound()`

Some older pages still call `onPageNotFound()` from `apps/web/src/lib/pageNotFoundController.ts` inside a `useEffect` and `return null`. It still works (`App.tsx` registers the navigator), but use `<Navigate>` in new code and when you rebuild a page.

## When to Use Page Not Found

Use the Page Not Found system when:

- A page is behind a **disabled feature flag**
- A user tries to access a page that is not ready for public use
- A route exists in code but should not be accessible
- Access depends on runtime conditions (e.g. environment, role, config)
- You want to block rendering without exposing partial UI

## How It Works with Feature Flags

When a feature flag is disabled, the page returns `<Navigate to="/404" replace />` and renders nothing else.

This prevents:

- UI flashes
- Hooks running unnecessarily
- Incomplete content appearing briefly

## Correct Usage Pattern

### Inside a Page Component

From `apps/web/src/pages/PrivacyPolicy.tsx`:

```tsx
import { Navigate } from "react-router-dom";
import { isFeatureEnabled } from "../lib/featureFlags";

const PrivacyPolicy: React.FC = () => {
  if (!isFeatureEnabled("privacy_policy_page_is_enabled")) {
    return <Navigate to="/404" replace />;
  }

  return (
    // page UI
  );
};
```

### Why this pattern works

- `<Navigate>` is rendered, not called, so rendering stays **pure**
- The redirect and the "render nothing" are one step, so no UI can slip through

## Important Rules ⚠️

- Put the check before any UI is rendered
- If the page uses hooks, call them all first and put the check after them (React's rules of hooks)
- Never call `navigate()` or `onPageNotFound()` during render

Breaking these rules can cause:

- React warnings
- Infinite re-renders
- UI flickering
- Unexpected navigation behaviour

## Page Not Found vs Hiding Navigation Links

These serve different purposes and should be used together:

| Scenario                      | Solution                      |
| ----------------------------- | ----------------------------- |
| Feature should not be visible | Hide the navigation link      |
| User manually visits the URL  | Redirect to Page Not Found    |
| Page is disabled but merged   | Feature flag + Page Not Found |
| Unknown route                 | Catch-all `*` route           |

## Summary

- Page Not Found is the **default safety net** for inaccessible pages
- Use it for disabled features, invalid routes, and restricted access
- Block a page by returning `<Navigate to="/404" replace />`
- Combine with feature flags for full protection

This ensures the application remains stable, predictable, and production-safe even when unfinished work is merged into `main`.
