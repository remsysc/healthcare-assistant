# Design System: Barangay San Isidro Health Center

## Direction: Cabuyao Civic Atelier (Arena Winner)

Synthesizes **Warm Civic Editorial** (Base) with **Clinical Swiss Bento** (Grafted: `Atkinson Hyperlegible` body/UI typography, asymmetric bento hierarchy, high-scan tabular clinical ledgers).

## Design Tokens (`src/app/globals.css`)

| Role | Token | Hex | Usage |
| --- | --- | --- | --- |
| Primary | `--color-primary` | `#701627` | Cabuyao civic crimson; primary focus rings, active accents, primary hover |
| Primary Container | `--color-primary-container` | `#8c1d32` | Primary CTAs, active nav highlights |
| Primary Fixed | `--color-primary-fixed` | `#f9eaed` | Soft rose surface tints, active subtle badges |
| On Primary | `--color-on-primary` | `#ffffff` | Text on primary/primary-container |
| On Primary Fixed | `--color-on-primary-fixed` | `#59101f` | High-contrast text on primary-fixed |
| Secondary | `--color-secondary` | `#9a4a06` | Burnished civic ochre; municipality eyebrow, warm badges |
| Secondary Fixed | `--color-secondary-fixed` | `#fdf0d5` | Warm parchment highlights, resident/clinician tags |
| On Secondary Fixed | `--color-on-secondary-fixed` | `#633004` | High-contrast text on secondary-fixed |
| Tertiary | `--color-tertiary` | `#0c5945` | Botanical clinical jade; First Aid, open status, positive actions |
| Tertiary Container | `--color-tertiary-container` | `#0f6e55` | Tertiary CTA hover/fills |
| Tertiary Fixed | `--color-tertiary-fixed` | `#ddf3eb` | Soft mint linen for first-aid callouts and available badges |
| On Tertiary | `--color-on-tertiary` | `#ffffff` | Text on tertiary fills |
| On Tertiary Fixed | `--color-on-tertiary-fixed` | `#073d2f` | High-contrast text on tertiary-fixed |
| Error | `--color-error` | `#b91c1c` | Clinical alerts, allergies, 911 emergency, destructive actions |
| Error Container | `--color-error-container` | `#fde8e8` | Allergy banners and error alerts |
| On Error | `--color-on-error` | `#ffffff` | Text on error fills |
| On Error Container | `--color-on-error-container` | `#7f1d1d` | High-contrast text on error-container |
| Surface | `--color-surface` | `#faf7f2` | Warm alabaster paper page background |
| Surface Lowest | `--color-surface-container-lowest` | `#ffffff` | Crisp elevated ledger sheets and primary cards |
| Surface Low | `--color-surface-container-low` | `#f2ede4` | Warm linen recessed strips, sidebars, table headers |
| Surface High | `--color-surface-container-high` | `#e6dfd3` | Warm sand pills, subtle interactive surfaces |
| On Surface | `--color-on-surface` | `#1c1917` | Warm charcoal ink for primary copy |
| On Surface Variant | `--color-on-surface-variant` | `#524b43` | Warm stone for secondary labels and descriptions |
| Outline | `--color-outline` | `#665e54` | Input borders, muted icons |
| Outline Variant | `--color-outline-variant` | `#d8cfc2` | Warm hairline dividers and subtle card borders |

## Typography

- **Display (`font-display`)**: `Newsreader` (serif, weights 500–700) — civic editorial authority on H1/H2/hero headlines.
- **Body & UI (`font-sans`, `font-label`)**: `Atkinson Hyperlegible` (weights 400, 700) — Braille Institute high-legibility sans for seniors, PWDs, dosages, and clinical tables.
- **Monospace (`font-mono`)**: `JetBrains Mono` (weights 400, 500, 600) — patient codes, prescription reference codes, queue tokens, and tabular figures.

## Layout & Surface Rules

1. **Zero raw hex or raw Tailwind palette classes** in `.tsx` files; use semantic tokens exclusively.
2. **Zero code comments** across `src/`, `tests/`, `scripts/`, `prisma/`.
3. **Typography floor**: `text-xs` (12px) minimum; never `text-[11px]` or smaller.
4. **Touch targets**: `min-h-11` (44px) for primary controls/links, `min-h-9` (36px) minimum for dense rows.
5. **No nested cards-in-cards**: Use warm tonal surfaces (`bg-surface-container-low`) and hairline dividers (`divide-outline-variant/60`) inside a single elevated sheet (`bg-surface-container-lowest`).
6. **Status indicators**: Always pair color with an icon or text label (never color alone).
7. **State completeness**: Handle loading, empty, error, success, focus-visible, reduced-motion, and mobile (`390px`) layouts.
