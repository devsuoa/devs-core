# Components

Shared UI lives in `apps/web/src/components/`. Use these before writing new UI.

- Event pieces (card, RSVP popup, event grid): [Events & RSVP](events_and_rsvp.md).
- Task board pieces: [Task Tracker](task_tracker.md).

## Page layout

### Header

`<Header />` takes no props. Put it at the top of every page.

It shows the logo, links to About, Events, Sponsors and Contact, and a **Join Us** button. The phone menu also has Team. Each link only shows when its [feature flag](feature_flags.md) is on.

### Footer

`<Footer />` takes no props. Put it at the bottom of every page, public or admin.

It has page links (each behind its flag), social icons, the contact email and Game Boy art.

The newsletter box doesn't do anything yet: it only logs the email in the browser console.

### PageTitle

The big `> TITLE` heading at the top of a page. The title is made uppercase and gets a `>` in front.

![Page title design](assets/page_title_design.png)

```tsx
<PageTitle
  image="/icons/logo.png"
  title="Upcoming Events"
  subtext="See and register for our events"
/>
```

| Prop        | Required | What it does                         |
| ----------- | -------- | ------------------------------------ |
| `image`     | yes      | Icon next to the title               |
| `title`     | yes      | The title                            |
| `subtext`   | no       | A line under the title               |
| `imageAlt`  | no       | Alt text (default `"Page Icon"`)     |
| `className` | no       | Extra Tailwind classes, e.g. spacing |

### PageMessage

A whole page with one message on it, for loading and error screens. It includes the header and footer.

```tsx
<PageMessage title="Manage Events">Loading...</PageMessage>
<PageMessage background error>Couldn't load events: {error}</PageMessage>
```

- `title`: shows a `PageTitle` above the message.
- `background`: adds the moving binary background.
- `error`: makes the message red and announces it to screen readers.

### BinaryBackground

`<BinaryBackground />`: the moving 0s and 1s behind the events, 404 and other pages. It reacts to the mouse.

## Buttons and messages

### PixelatedButton

A pixel-art button made of three images: normal, hover and pressed. All three must be the same size.

```tsx
<PixelatedButton
  to="/join"
  inactive="/buttons/join/join_us_inactive.png"
  hover="/buttons/join/join_us_hover.png"
  clicked="/buttons/join/join_us_click.png"
  alt="Join Us"
/>
```

| Prop                           | Required | What it does                                    |
| ------------------------------ | -------- | ----------------------------------------------- |
| `inactive`, `hover`, `clicked` | yes      | The three images                                |
| `to`                           | no       | Page to go to (a React Router link)             |
| `onClick`                      | no       | Use instead of `to` for actions or outside URLs |
| `alt`                          | no       | Text for screen readers                         |
| `className`                    | no       | Size and layout                                 |

Give it either `to` or `onClick`, not both. Without `to` it isn't a real button, so Enter and Space don't press it.

### Site toast

Pop-up messages in the site's style. Always use `showSiteToast`; don't call `react-toastify` yourself.

```tsx
showSiteToast("Saved");
showSiteToast("Something went wrong", { variant: "error" });
showSiteToast("Link copied!", { variant: "success", position: "bottom-center" });
```

| Option      | Default     | What it does                                           |
| ----------- | ----------- | ------------------------------------------------------ |
| `variant`   | `default`   | `default` (purple), `success` (green) or `error` (red) |
| `autoClose` | `4500`      | Milliseconds before it closes, or `false` to stay open |
| `position`  | `top-right` | Where it shows. RSVP messages use `top-center`         |

There is one `ToastContainer`, in `App.tsx`. Don't add another.

### CloseConfirmDialog

The "Are you sure?" popup before closing something with unsaved changes. Used by the task panel, Manage Events, Manage Links and group codes.

Props: `isOpen`, `onCancel`, `onConfirm`, plus optional `title`, `description`, `cancelLabel`, `confirmLabel` and `disableConfirm`.

### SlideOutCloseButton

A small × for a panel's top-right corner. Its label slides out on hover or keyboard focus.

### CookieDisclaimer

The cookie banner at the bottom of the screen, added once in `App.tsx`. It only shows if the visitor hasn't chosen yet and the `cookie_consent_is_enabled` flag is on.

- **ACCEPT** saves the choice, then downloads and starts PostHog.
- **DECLINE** saves the choice. PostHog never downloads.

See [Analytics](analytics.md).

## People and sponsors

### MemberIcon

A round photo with name and role, for the Team page.

```tsx
<MemberIcon
  name="Jane Doe"
  role="Tech Lead"
  image="/team/execs/2026/jane.jpg"
  team={Team.Tech}
  lead
/>
```

| Prop        | Required | What it does                                           |
| ----------- | -------- | ------------------------------------------------------ |
| `name`      | yes      | Shown under the photo                                  |
| `image`     | no       | Photo path                                             |
| `role`      | no       | Shown under the name                                   |
| `team`      | no       | Sets the border colour (white if not set)              |
| `lead`      | no       | Adds a star badge                                      |
| `eager`     | no       | Load the photo straight away (for the top of the page) |
| `className` | no       | Extra classes                                          |

`team` is one of `Presidents`, `SeniorAdvisor`, `Admin`, `Tech`, `Industry`, `Comps`, `Social` or `Marketing`. Photos load lazily unless `eager` is set.

### SocialLinks

The Instagram, Facebook and LinkedIn icons. Each opens our page in a new tab.

```tsx
<SocialLinks />
<SocialLinks facebook={false} />
```

Hide any icon with `instagram={false}`, `facebook={false}` or `linkedin={false}`. `className` adds classes.

### SponsorCard and SponsorItem

- **`SponsorCard`**: a sponsor tile with a tier heading, logo and short blurb. Props: `name`, `image` (the name shows instead if empty), `desc` and `tier` (`"gold"`, `"silver"` or `"bronze"`).
- **`SponsorItem`**: just a logo. Props: `name` (used as alt text), `logo` and `className`.

### SponsorForm

The form on the Sponsors and Contact pages. `formType` is `"sponsor"` (the default) or `"contact"`, which changes the labels and the email.

It posts to `/api/contact`. The API emails the team's address only (`contact@devsuoa.com`), as plain text, through PostHog. It shows a toast when sent or if it fails.

## Other

### Pagination

Page numbers with previous, next, first and last buttons.

```tsx
<Pagination currentPage={page} totalPages={total} onPageChange={setPage} />
```

- `currentPage` counts from 0.
- It shows at most 4 page numbers on screens up to 1024px wide, and 7 on wider ones.
- The event grid (`EventSection`) already includes it.

### PixelWindow

A retro desktop window frame: white title bar, purple window buttons and notched corners. Used on the About page.

### CachedImage

A drop-in `<img>` that keeps images in the browser's cache storage, so going back to a page shows them straight away. Used by the event cards.

### DescriptionEditorDialog

A rich-text editor popup (bold, underline, lists), used for task descriptions.
