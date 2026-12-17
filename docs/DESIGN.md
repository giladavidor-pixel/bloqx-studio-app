# Design

## Source of truth to pull
- GitHub: `bloqit/BLOQ.X-Brand-Design-System`. The chat session had no access to it. First job: read it and replace the hand-copied tokens below.
- Marta Leão's Bloq.X Design System artifact: https://claude.ai/artifact/HsdkfJPAR2cKzPA7pnzm6y
- Bloq.it design system v3.1 (document): orange scale and component rules.

## Tokens used today (hand-copied)
- Orange: 50 #FFF7ED, 100 #FFEDD5, 600 #EA580C (brand accent), 700 #C2410C, 900 #7C2D12. 400 #FB923C and 500 #F97316 are assumed from the same scale; confirm in the repo.
- Neutrals (Soft Graphite, Marta): 950 #050609, 925 #0d0e12, 900 #16171a, 850 #202225, 800 #2d2e30, 750 #393a3d, 600 #626366, 400 #9d9ea1, 200 #d6d7da, 50 #f3f3f5.
- Type: Inter. h1 600 2rem/2.5rem, h2 600 1.25rem/1.75rem, body 1rem/1.5, small .875rem/1.25rem, caption .75rem/1rem.
- Spacing 4/8/12/16/24/32/48. Control heights 32/40/48.
- Functional colours: green #16a34a ok, red #dc2626 conflict, LED green #19ff8c, entrance blue #3b82f6.

## Look Gilad asked for
- Bloq.X orange for main actions, active step and the top number.
- Glossy, 3D, "liquid glass": raised pill buttons with a top highlight that sink on press; frosted glass cards, panel and header; soft orange glow in the background.
- Light and dark themes follow the system setting.
- Most beautiful, most simple. A child should know what to tap.

## Rules
- Do not redraw logos. Use `assets/bloqx-icon.png` or files from the design-system repo.
- Few colours: orange plus neutrals. Green, red and blue only carry meaning.
- Respect `prefers-reduced-motion`.

## Connected to the design-system repo (16 Dec 2026)
- Source: `bloqit/BLOQ.X-Brand-Design-System`, commit in `app/design/SOURCE.txt`.
- Copied in: `app/design/tokens.css` (generated tokens), `app/design/Inter-Variable.woff2` (OFL licence beside it).
- Update with `tools/sync-design.sh <path to your clone>`. Not a submodule: the repo is 199 MB and private, which would slow and break builds.
- **Not yet applied to the app.** Decisions needed first:
  1. Brand orange in the repo is **#EF4A23** (DS-022, approved). The app uses #EA580C. Switch to the repo value?
  2. The repo says orange is brand expression only, not the main action colour (DS-012). Primary buttons are neutral graphite. The look Gilad asked for uses orange main buttons. Decide: follow the repo, or keep orange buttons as a product exception.
  3. Logo V4.1-D (shown in the design portal) is "pending approval" and its files are not on `main` of the repo. Keep `assets/bloqx-icon.png` until it is approved.
- Token names use dots, so in CSS write `var(--color\.brand\.orange)`.
