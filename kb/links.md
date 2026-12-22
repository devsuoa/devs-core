# Links

`/links` is our Linktree-style page. Execs edit it at `/admin/manage-links`.

## The public page

`pages/Links.tsx`: a list of link cards.

- **Icons:** each card shows its uploaded icon, or else the site's favicon from Google's favicon service.
- **Spacers:** a blank gap, with a heading if it has a title.
- **Flag:** the page goes to `/404` when the `links_page_is_enabled` flag is off.

A link shows only when all of these hold:

1. it's ticked **Active**;
2. today is on or after its **Active From** date, if it has one;
3. today is on or before its **Active To** date, if it has one.

Spacers only follow **Active**; their dates are ignored. The API uses the same rules.

## Manage Links

`pages/admin/ManageLinks.tsx`, execs only.

- **Add links:** title, URL, **Active**, and optional from and to dates.
- **Add spacers:** with an optional title, e.g. "Photos! 📷".
- **Edit and delete:** deleting asks first.
- **Reorder:** drag a link to a new spot (the keyboard works too). The new order saves in one request.
- **Custom icon:** click or drop an image to upload one.

## API

All in `lib/linksController.ts`:

| Call                                   | What it does                    |
| -------------------------------------- | ------------------------------- |
| `GET /api/links`                       | Public: the links to show       |
| `GET /api/admin/links`                 | Every link, for Manage Links    |
| `POST`/`PUT`/`DELETE /api/admin/links` | Add, edit, delete               |
| `PUT /api/admin/links/order`           | Save a new order                |
| `POST /api/admin/uploads/link-icon`    | Upload an icon; returns its URL |

The API rejects unsafe URLs (such as `javascript:`) and too-long fields.

## The `links` table

| Column                     | What it's for                              |
| -------------------------- | ------------------------------------------ |
| `title`, `url`             | What the card shows and where it goes      |
| `is_active`                | The **Active** tick box                    |
| `active_from`, `active_to` | Optional dates                             |
| `display_order`            | Position (lowest first)                    |
| `is_spacer`                | A gap instead of a link                    |
| `custom_icon`              | Uploaded icon, used instead of the favicon |
