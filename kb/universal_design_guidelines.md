# Design Guidelines

How the site should look, so every page feels like the same site. Every design must be confirmed with the design team in **Figma** before it's built.

## Colours

Use only these. Ask the design team before adding one.

| Colour       | Hex       | Use it for                    |
| ------------ | --------- | ----------------------------- |
| Pink         | `#EB75C5` | Highlights, accents           |
| Purple       | `#9D4CB7` | Secondary accents, gradients  |
| Light Purple | `#9060F0` | Links, hover and focus states |
| Deep Purple  | `#622ACB` | Main buttons, emphasis        |
| Light Blue   | `#B8C0E7` | Backgrounds, cards            |
| Blue         | `#6E80DA` | Secondary buttons, icons      |
| Navy         | `#19276F` | Headings, strong emphasis     |
| Dark Navy    | `#0C1439` | Footer, dark sections         |

- **Contrast:** text must be easy to read on its background (WCAG AA contrast).
- **Long text:** don't use pink or purple. Use white or navy.
- **Gradients:** fine in small doses, using these colours only.

## Fonts

| Font              | Use it for                                    |
| ----------------- | --------------------------------------------- |
| **Silkscreen**    | Big titles and main headings. Keep them short |
| **Pixelify Sans** | Sub-headings, labels, menus, card titles      |
| **Rethink Sans**  | Everything people read: paragraphs, details   |

Don't add other fonts.

## Layout

- **Spacing:** use Tailwind's spacing scale (`p-4`, `gap-6`) rather than made-up values.
- **Sections:** usually `py-16` or `py-24`.
- **Cards:** usually `p-6` or `p-8`.
- **Styling:** prefer Tailwind classes over custom CSS.

## Components

- **Reuse first:** reuse what's in [Components](components.md) before making something new.
- **Keep them small:** keep components small, with typed props.
- **Separate data:** keep data logic in `lib/` and out of the UI.

## Accessibility

- **Keyboard:** everything clickable works with the keyboard and has a visible focus outline.
- **Real elements:** use `<button>`, `<nav>`, `<main>` and friends instead of plain `<div>`s.
- **Icons:** icons that do something need a label for screen readers.

## Don't

- add new colours or fonts;
- copy the same styles again and again (make a component);
- ship UI the design team hasn't approved.
