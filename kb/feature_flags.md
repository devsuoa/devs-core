# Feature Flags

Everything merged into `main` is **automatically deployed to [dev.devsuoa.org](https://dev.devsuoa.org)**.
Sometimes we need to merge work that **isn’t ready to be public yet**.

Feature flags let us safely ship code without exposing unfinished features.

## Where feature flags are set

Feature flags are defined in:

```
apps/web/src/config/feature-flags.json
```

Each flag controls whether a feature, page, or section of the site is accessible at runtime.

## When to use a feature flag

Use a feature flag when:

- A page is incomplete
- A feature is under development
- Something should only be visible later
- You need to temporarily disable access without reverting code

## How to use a feature flag

### 1. Import the required helpers

```tsx
import { Navigate } from "react-router-dom";
import { isFeatureEnabled } from "../lib/featureFlags";
```

### 2. Gate the page before it renders any UI

```tsx
if (!isFeatureEnabled("privacy_policy_page_is_enabled")) {
  return <Navigate to="/404" replace />;
}
```

## Important rules ⚠️

- **The check must come before any UI is rendered**
- If the page uses hooks, call them all first and put the check after them (React's rules of hooks)
- Do **not** trigger navigation (`navigate()`, `onPageNotFound()`) during render

Failing to do this can cause:

- UI flashes
- Hooks running when they shouldn’t
- Unexpected navigation bugs

## Example

From `apps/web/src/pages/PrivacyPolicy.tsx`:

```tsx
const PrivacyPolicy: React.FC = () => {
  if (!isFeatureEnabled("privacy_policy_page_is_enabled")) {
    return <Navigate to="/404" replace />;
  }
  // normal component logic below
};
```

Some older pages still use `onPageNotFound()` inside a `useEffect` plus `return null`. It still works, but use `<Navigate>` for new code. See [Page Not Found](pageNotFound.md).

## Naming conventions

Feature flag names should:

- Be descriptive
- End with `_is_enabled`
- Match the feature or page they control

**Examples**

- `links_page_is_enabled`
- `events_page_is_enabled`
- `admin_dashboard_is_enabled`
