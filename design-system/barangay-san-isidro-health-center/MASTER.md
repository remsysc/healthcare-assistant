# Design System: Barangay San Isidro Health Center

## Direction: Quiet Civic Discover

A near-white public health service shaped by Perplexity's editorial Discover aesthetic: graphite actions, teal used sparingly, deep teal-navy ink, hairline cards, generous whitespace, and clear reading hierarchy.

## Design Tokens (`src/app/globals.css`)

| Role | Token | Value | Usage |
| --- | --- | --- | --- |
| Primary | `--color-primary` | `#252525` | Graphite primary actions and focus |
| Primary container | `--color-primary-container` | `#15171b` | Deep graphite action state |
| On primary | `--color-on-primary` | `#fbfbfb` | Text on primary actions |
| Secondary | `--color-secondary` | `#016a71` | Rationed teal accent |
| Secondary tint | `--color-secondary-fixed` | `#dbeaea` | Teal badges and quiet highlights |
| Tertiary | `--color-tertiary` | `#016b1d` | Positive and available states |
| Error | `--color-error` | `#a23544` | Clinical errors and urgent status |
| Canvas | `--color-surface` | `#fbfbfb` | Page background |
| White surface | `--color-surface-container-lowest` | `#ffffff` | Cards and reading surfaces |
| Subtle surface | `--color-surface-container-low` | `#f3f3f3` | Quiet inset surfaces and bands |
| Tonal surface | `--color-surface-container-high` | `#ebebeb` | Tonal controls and badges |
| Ink | `--color-on-surface` | `#0b2833` | Main text |
| Muted ink | `--color-on-surface-variant` | `#475d65` | Secondary text |
| Outline | `--color-outline` | `#586c73` | Accessible input and icon contrast |
| Hairline | `--color-outline-variant` | `#d7dbdd` | Borders and dividers |
| Soft hairline | `--color-hairline-soft` | `#eaeced` | Card edges and quiet separators |

Semantic text and surface pairs meet WCAG AA contrast of at least 4.5:1. The outline token is darkened from the analyzed source's subtle ink value to remain readable on white.

## Typography

- **Editorial display (`font-display`)**: `Newsreader`, weights 300, 400, 500, and 600.
- **Interface (`font-sans`, `font-label`)**: `Hanken Grotesk`, weights 400, 500, 600, and 700.
- **Monospace (`font-mono`)**: `JetBrains Mono`, weights 400 and 500, for reference codes and tabular metrics.
- Minimum rendered text size is 12px (`text-xs`); smaller source micro labels are clamped to this floor.

## Layout & Components

- A 280px quiet rail is the reference width for workspace navigation; public pages keep a restrained, centered content column.
- Use white hairline cards with soft shadows only where a raised surface helps orientation. Reading lists use whitespace and hairline dividers.
- Graphite is the committed action color. Teal is rationed to small badges, guide cues, and selected highlights.
- Keep controls at least 36px high, with 44px primary touch targets. Use semantic tokens and local imagery.
