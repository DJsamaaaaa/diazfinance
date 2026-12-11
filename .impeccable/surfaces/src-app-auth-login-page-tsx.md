---
version: 1
slug: "src-app-auth-login-page-tsx"
primary_target: "src/app/(auth)/login/page.tsx"
related_targets: ["src/app/globals.css","src/app/(app)/layout.tsx"]
---

# Surface brief: Diaz Finance visual world (sign-in + authenticated shell)

Scope: whole app restyle. Sign-in/auth screens are a Persuade-leaning first impression; every screen after login is Operate (tables, forms, dialogs, money figures).

Audience/job: household members checking and recording money; the administrator managing accounts. Mobile and desktop. Constraints: green = positive money, red = negative/overdue, WCAG AA, no copied brand (reference's "Dilocash" name/logo/claims excluded).

## Direction contract

THESIS: A private family ledger dressed like a premium metal card: near-black surfaces with one gold voice, refusing the cream/terracotta "family finance" default and the generic fintech blue.

OWN-WORLD: Warm near-black charcoal ground (hue ~85) lit by an olive-gold glow rising from the bottom edge; cards one step lighter with hairline warm borders; a single gold accent (~#d4b44f) used for primary buttons (solid, dark text), secondary buttons (gold outline, light text), active nav icon, section titles and focus rings; Space Grotesk throughout (pinned by the reference) in heavy display weights; four-point sparkle glyphs as the recurring ornament; low-radius rectangular buttons; layered black-and-gold payment-card illustration built in CSS/SVG. Green and red stay semantic and never gold.

STORY: A visitor understands it is a private family money tracker, that accounts come only from the administrator, and signs in. Inside, the shell recedes: gold marks only the primary action and the current place.

FIRST VIEWPORT: Desktop sign-in is a two-column frame. Left: brand row top, then a very large bold heading, one short paragraph, two small gold-titled facts at the bottom, a sparkle near the heading. Right: tilted black and gold card illustration with the sign-in card (gold primary button) overlapping its lower edge. Mobile stacks: brand, heading, compact card art hidden, form first.

FORM: Pinned by the user: they attached a reference image and asked "make the design like this", so the image is the pin for world and first-surface composition (not rolled). seed: none (pinned) "make the design like this"

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
