# Social Link Component

The **Social Links** component provides a consistent social links section for pages across the website.  
It displays all the social links in a fixed layout

## Purpose

Use this component to:

- Maintain consistent Social media links
- Reduce layout duplication across pages

## Usage

### Basic Example

```tsx
import { SocialLinks } from "../components/SocialLinks";

<SocialLinks />;
```

### Optionally remove social links

```tsx
<SocialLinks facebook={false} />
```

## Props

| Prop        | Type      | Required | Description                                          |
| ----------- | --------- | -------- | ---------------------------------------------------- |
| `instagram` | `boolean` | No       | Show the Instagram logo (default `true`)             |
| `facebook`  | `boolean` | No       | Show the Facebook logo (default `true`)              |
| `linkedin`  | `boolean` | No       | Show the LinkedIn logo (default `true`)              |
| `className` | `string`  | No       | Additional Tailwind classes for layout customization |

## Styling & Customization

You can extend or override layout styles using the className prop:

```tsx
<SocialLinks className="mt-[80vh]" />
```

The component uses:

- Tailwind CSS for layout
- The `.social-media` class in `src/main.css`, which sets the gap and the icon size

Each logo opens its DEVS page in a new tab.

## When to Use

Use this component when:

- Displaying social media icons on a page
- Consistent branding and spacing are required
