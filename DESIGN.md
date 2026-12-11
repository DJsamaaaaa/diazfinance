---
name: Diaz Finance
description: A private family ledger set in warm charcoal with a single gold voice and a rising olive-gold glow.
colors:
  ground: "oklch(0.195 0.007 85)"
  sidebar-ground: "oklch(0.165 0.007 85)"
  card: "oklch(0.235 0.009 85)"
  popover: "oklch(0.255 0.01 85)"
  muted: "oklch(0.275 0.009 85)"
  secondary: "oklch(0.29 0.011 85)"
  gold-tint: "oklch(0.3 0.03 92)"
  sidebar-accent: "oklch(0.255 0.025 92)"
  border: "oklch(0.34 0.012 88)"
  input-stroke: "oklch(0.56 0.016 88)"
  foreground: "oklch(0.965 0.006 90)"
  muted-foreground: "oklch(0.74 0.012 90)"
  primary: "oklch(0.8 0.125 92)"
  primary-foreground: "oklch(0.2 0.02 85)"
  accent-foreground: "oklch(0.93 0.07 94)"
  positive: "oklch(0.78 0.16 150)"
  negative: "oklch(0.72 0.18 25)"
  glow: "oklch(0.5 0.092 92)"
  glow-bright: "oklch(0.6 0.108 92)"
typography:
  display:
    fontFamily: "Space Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.25rem, 5.2vw, 4.5rem)"
    fontWeight: 700
    lineHeight: 1.04
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Space Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Space Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
    lineHeight: 1.375
  body:
    fontFamily: "Space Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Space Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.5
rounded:
  sm: "0.18rem"
  md: "0.24rem"
  lg: "0.3rem"
  xl: "0.42rem"
  2xl: "0.54rem"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.lg}"
    height: "36px"
    padding: "0 14px"
  button-primary-hover:
    backgroundColor: "color-mix(in oklch, {colors.primary}, white 12%)"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    height: "36px"
    padding: "0 14px"
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    height: "36px"
    padding: "0 14px"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.xl}"
    padding: "16px"
  input:
    backgroundColor: "transparent"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    height: "32px"
    padding: "4px 10px"
  nav-item-active:
    backgroundColor: "{colors.sidebar-accent}"
    textColor: "{colors.accent-foreground}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
---

# Design System: Diaz Finance

## Overview

**Creative North Star: "The Gold Ledger at Night"**

A household ledger kept after dark: warm near-black charcoal ground, opaque cards one step lighter, and a single gold voice that says "act here" or "you are here". Behind everything a fixed olive-gold glow rises from the bottom edge, like a lamp under the desk. The look is pinned by the user's reference image (dark charcoal, gold, Space Grotesk, four-point sparkle); the reference's brand "Dilocash" is not used.

Density is calm and compact: small corner radii (0.3rem base), thin hairline rings instead of shadows, generous gaps between cards. Money legibility outranks decoration, so every card is opaque and the glow never sits behind figures. The sparkle is the one ornament and appears sparingly.

**Key Characteristics:**
- Warm charcoal (hue ~85) ground, never pure black or cool grey.
- Gold is a scarce voice: primary actions, current nav, focus rings, titles.
- Green and red belong to money alone.
- Flat tonal layering with a 10% foreground ring; no drop shadows on UI.
- One typeface, Space Grotesk, with weight and tight tracking doing the hierarchy.
- Dark only: `:root` and `.dark` share one palette and `color-scheme: dark`.

## Colors

A restrained charcoal-and-gold palette with two reserved money hues. Values are OKLCH, defined in `src/app/globals.css`.

### Primary
- **Ledger Gold** (`primary`, also `ring`, `sidebar-primary`, `chart-1`): solid fill on the default button, outline stroke at 70% on the outline button, focus rings (50% alpha, 3px), caret and selection tint, the active-nav icon, the "Finance" half of the wordmark, term titles on the auth page, the sparkle. Never used for money or status.
- **Deep Ink on Gold** (`primary-foreground`): the text color on gold fills.
- **Pale Gold Text** (`accent-foreground`, sidebar variant oklch(0.95 0.04 94)): label color on the active nav row.

### Secondary
- **Money Green** (`positive`): positive amounts, active status badge. Reserved for money and healthy state.
- **Money Red** (`negative`, near `destructive`): negative balances, overdue bills, field error text. Reserved for money, overdue and errors.

### Neutral
- **Warm Charcoal** (`ground`): page background and the base of the glow.
- **Sidebar Charcoal** (`sidebar-ground`): darker than the page; the sidebar sits below the ground.
- **Card Charcoal** (`card`), **Popover Charcoal** (`popover`), **Muted** (`muted`), **Secondary** (`secondary`): the tonal layering steps, each lighter than the last.
- **Olive Gold Tint** (`gold-tint`, sidebar-accent oklch(0.255 0.025 92)): hover and active-row wash.
- **Hairline** (`border`): dividers; cards use a 10% foreground ring instead.
- **Field Stroke** (`input-stroke`): the brighter input border so fields read on dark.
- **Bone White** (`foreground`) and **Dim Bone** (`muted-foreground`): primary and secondary text.
- **Rising Glow** (`glow`, `glow-bright`): only used in the fixed body backdrop and the auth card-art light source.
- Chart series: gold, amber oklch(0.7 0.1 60), teal oklch(0.72 0.09 200), violet oklch(0.65 0.12 300), pale gold oklch(0.85 0.04 90). None reuse the money green or red.

### Named Rules
**The Money Hues Rule.** Green (`positive`) and red (`negative`) mean money or overdue and nothing else. Gold never signals money state, and green or red never decorate.

**The One Gold Voice Rule.** Gold is reserved for primary actions, the current nav item, focus rings and titles. A screen that needs a second emphasis uses weight or foreground contrast, not another hue.

**The Opaque Card Rule.** Cards are solid. The glow lives only on the body backdrop and never shows through a figure.

## Typography

**Display Font:** Space Grotesk (with ui-sans-serif, system-ui, sans-serif)
**Body Font:** Space Grotesk
**Label/Mono Font:** none distinct; Geist Mono is wired as `--font-mono` for code only.

**Character:** A geometric grotesk with a technical, slightly quirky edge, tight-tracked and bold at the top, plain and even at body size. `h1`-`h3` get balanced wrapping and -0.02em tracking globally.

### Hierarchy
- **Display** (700, clamp(2.25rem, 5.2vw, 4.5rem), 1.04): the auth page promise only.
- **Headline** (700, 1.875rem, tracking-tight): page titles via PageHeader.
- **Title** (500, 1rem, snug): card titles.
- **Body** (400, 0.875rem; 1rem on auth copy at sm and up): descriptions, table text, inputs. Page descriptions cap near `max-w-xl`.
- **Label** (500, 0.875rem): nav items, field labels, buttons (buttons use 600 on the gold fill). Small helper text is 0.75rem.

### Named Rules
**The Plain Label Rule.** Section and field labels are ordinary sentence-case text. No kickers, eyebrows, uppercase tracked captions or section numerals above headings.

**The Tabular Money Rule.** Tables and `[data-tabular]` use tabular numerals so amounts align.

## Layout

App shell: a fixed dark sidebar with a hamburger-driven mobile nav, content in a padded column. Pages open with PageHeader (title, optional description, right-aligned actions, 24px bottom margin). The spacing rhythm is Tailwind's 4px scale: 4px/8px between tight items, 16px card padding (12px for small cards), 24px section gaps, 32px between major blocks.

The auth shell is a two-column grid on large screens (1.15fr copy, 1fr form with card art), max width 6xl (72rem), collapsing to a single column where the form comes first. Below 1024px the backdrop glow is shortened to the bottom edge so copy never sits on the bright part.

## Elevation & Depth

Tonal layering, not shadows. Depth is: sidebar (darkest) below ground below card below popover, and cards carry a 1px ring at 10% foreground. The fixed body glow supplies atmosphere. Shadows exist only on the decorative auth card-art illustration (deep, soft, black), and are not a UI vocabulary.

### Named Rules
**The Flat-At-Rest Rule.** UI surfaces have no drop shadows. State is shown by tint (`hover:bg-primary/10`, lighter gold on hover), border color, and a 3px ring on focus.

## Shapes

Small, firm corners from a single `--radius: 0.3rem` (scale: 0.6x, 0.8x, 1x, 1.4x, 1.8x, 2.2x, 2.6x). Controls use lg (0.3rem), cards and empty states use xl (0.42rem), nav rows use md. Empty states use a dashed border. The decorative card art uses rounded-xl with a slight tilt (-9deg and 6deg). The sparkle is a four-point concave star, the system's one signature shape.

## Components

### Buttons
- **Shape:** 0.3rem radius, 36px tall by default (28px sm, 24px xs; icon 36px), 14px horizontal padding, text-sm medium.
- **Primary (default):** gold fill, deep-ink text, semibold. Hover mixes 12% white into the gold.
- **Outline:** transparent with a gold stroke at 70% (full gold on hover) and foreground text; hover and open state wash 10% gold. This is the gold outline secondary action.
- **Secondary / Ghost / Destructive / Link:** charcoal secondary fill; ghost with muted hover; destructive as a 10% red tint with red text; link in gold with underline on hover.
- **Focus / Active / Disabled:** 3px ring at 50% gold plus gold border; 1px press-down on active; 50% opacity disabled.

### Cards / Containers
- **Corner Style:** 0.42rem. **Background:** card charcoal. **Border:** 1px 10% foreground ring. **Padding:** 16px (12px small); footers use a muted 50% band with a top border. No shadow.

### Inputs / Fields
- **Style:** 32px tall, 0.3rem radius, transparent (30% input tint in dark), brighter Field Stroke border.
- **Focus:** gold border and 3px gold ring at 50%. **Error:** red border with 40% to 20% red ring; message in negative red at 0.75rem with role alert. **Disabled:** 50% opacity. FormField stacks label, input, then hint or error on a 6px gap. SelectField is a native select (36px tall) with a chevron.

### Navigation
Sidebar rows are 0.24rem-radius, 12px by 10px padding, 14px medium text at 75% sidebar foreground. Hover washes the olive-gold tint. The active row has the stronger tint, pale-gold text, and a gold icon; inactive icons are dim and turn gold on hover. Icons are 16px line icons from lucide. Wordmark: sparkle plus "Family" in foreground and "Finance" in gold.

### Status and Role Badges
Outline badges. Active uses positive green at 30% border, 10% fill; inactive uses muted grey. Administrator uses a secondary fill; Family Member is bordered muted text.

### Sparkle (signature)
A four-point star in gold. It twinkles on a 4.5s loop (opacity 0.55 to 1, scale 0.92 to 1.06, 8deg rotation), disabled under reduced motion. Static in the brand mark and card art. Decorative, `aria-hidden`.

### Auth Card Art
A tilted gold card behind a black card, both CSS and SVG, with an olive-gold light source behind. Decorative, no real data, hidden below large screens.

## Do's and Don'ts

### Do:
- **Do** use `primary` gold only for primary actions, current nav, focus rings and titles.
- **Do** show positive money in `positive` green and negative or overdue in `negative` red.
- **Do** layer surfaces tonally: sidebar, ground, card, popover, each opaque.
- **Do** keep radii small (0.3rem base) and use the 10% foreground ring for card edges.
- **Do** use the sparkle as the one ornament, sparingly, with `aria-hidden`.
- **Do** write labels as plain sentence-case text, and keep text contrast at WCAG AA on charcoal.

### Don't:
- **Don't** use gold for money or status, and don't use green or red as decoration.
- **Don't** add kickers, eyebrows, uppercase tracked section labels or section numerals.
- **Don't** put drop shadows on UI surfaces or let the glow show behind figures.
- **Don't** copy the reference's brand "Dilocash", its name, logo or its user-count claims.
- **Don't** add a second typeface or a light theme; the world is dark only.
