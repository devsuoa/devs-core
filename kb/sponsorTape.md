# Sponsor Tape Component

The **SponsorTape** renders a **horizontally scrolling strip** of sponsor logos. It is used on the About page.

## Purpose

- Repeat sponsor marks in a single row for an infinite-marquee style track
- Keep data in one place: **`src/data/current_sponsors.json`**

## Implementation

- Imports **`current_sponsors.json`** and maps each entry’s **`image`** field to an `<img>`.
- The logo list is **drawn twice** so the track can loop with no gap. The second copy has empty `alt` and `aria-hidden`, so screen readers only hear each logo once.
- Styling is all Tailwind. The scroll uses **`animate-sponsor-scroll`**, defined in the `@theme` block of **`src/main.css`** (25s loop, 16s on small screens).
- With reduced motion turned on, the track stops, the second copy is hidden, and the logos wrap and centre.
- Logos use a fixed height (`h-10`) and **`object-contain`**; container is full width with **`overflow-hidden`**.

## Usage

```tsx
import SponsorTape from "./components/SponsorTape";

<SponsorTape />;
```

No props. Update **`src/data/current_sponsors.json`** to change logos.

## Related

- [Sponsor Card](sponsorCard.md), [Sponsor Item](sponsorItem.md) – other sponsor presentations
- `src/pages/Sponsors.tsx` – full sponsors page layout
