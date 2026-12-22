# Feature Flags and the 404 page

Everything merged into `main` goes live on [dev.devsuoa.org](https://dev.devsuoa.org). A feature flag lets you merge a page that isn't ready, while keeping it hidden.

## Where flags live

`apps/web/src/config/feature-flags.json`. Read one with `isFeatureEnabled("name")` from `lib/featureFlags.ts`.

Name flags after what they control, ending in `_is_enabled`, e.g. `events_page_is_enabled`.

## Hiding a page

Return a redirect to the 404 page before the page shows anything:

```tsx
import { Navigate } from "react-router-dom";
import { isFeatureEnabled } from "../lib/featureFlags";

const PrivacyPolicy: React.FC = () => {
  if (!isFeatureEnabled("privacy_policy_page_is_enabled")) {
    return <Navigate to="/404" replace />;
  }
  // the page
};
```

- **Order:** call all the page's hooks first, then the check (React's rules of hooks). Then return before any UI.
- **Navigation:** don't call `navigate()` or `onPageNotFound()` while rendering.
- **Back button:** `replace` keeps it from returning to the hidden page.
- **Links:** hide links to the page too. The header and footer already check each page's flag.

Some older pages still call `onPageNotFound()` in a `useEffect` and `return null`. That still works, but use `<Navigate>` in new code.

## The 404 page

`pages/PageNotFound.tsx`, at `/404`. Any unknown path shows it too (the `*` route in `App.tsx`).

It shows the DEVS logo, "Error 404 Page Not Found", a link back home and the DEVA mascot, with no header or footer.
