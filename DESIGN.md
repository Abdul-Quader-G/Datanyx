# JalRakShak Design Guide — v2 "Descend"

Read this before building or changing any UI. If a choice isn't covered here, ask before inventing one.

> **Decisions to confirm (Abdul)**
> 1. **Everything is dark.** Story mode (landing, role picker) is cinematic; every workspace (Residents & RWAs, Water Board, Urban Planners) is dark too, with the same glass, type and meaning colours, plus its own subtle hue (§5 Workspace hues).
> 2. **The 3D aquifer is the hero**, and scrolling drives it: the camera descends, time moves forward, the water falls and the borewells fail.
> 3. New libraries: `lenis` (smooth scroll), `motion` (scroll-linked animation), `@number-flow/react` (counters). Three.js is already installed.

---

## 1. What we are building

**JalRakShak: groundwater early warning.** It tells Hyderabad communities when their borewells will fail and what to do before the tank runs dry.

**Brand.** The name and tagline live in `src/lib/brand.ts` (`BRAND_NAME`, `BRAND_TAGLINE`); never hardcode them. The mark (`BrandMark`, also `public/favicon.svg`) is a water drop in aqua → aqua-deep holding waves above a band of cracked earth in amber → ember, with a swoosh around the base. It is flat and transparent, and must read at 20px. The wordmark is `BRAND_NAME` in Space Grotesk 700 (`text-xl`, tracking -0.01em, `ink` on dark, `slate` on light) with `BRAND_TAGLINE` under it in `.hud` `ink-3`.

Problem statement 1705 (UrbanTech): track groundwater and borewell health at the neighbourhood level, predict which borewells will fail, recommend actions (staggered pumping, recharge pits, demand cuts, other water sources), **show uncertainty clearly**, and show authorities where to act first.

| Role | The one question their home page answers |
| --- | --- |
| Residents & RWAs | "How many days of water do we have, and what do we do now?" |
| Water Board | "Which neighbourhoods need action first?" |
| Urban Planners | "Where should the city invest to protect groundwater?" |

**The audience that matters tonight:** judges and ordinary people. In the first 10 seconds they should feel *"whoa"*, and by 30 seconds they should understand *"oh, the water under the city is running out, and this predicts it."*

## 2. The big idea: "Descend"

**Scrolling the landing page = going underground.**
You start above Hyderabad at night, scroll down through soil and rock to the water table, and watch it fall in front of you while Green Meadows' borewells fail one by one. Then JalRakShak shows how to stop it.

Every visual effect has to serve that story. If an effect doesn't show water, depth, time or risk, it doesn't go in.

**Colour meaning is fixed across the whole site:**
- **Amber/ember = dryness, heat, risk, the sun.** Warm glow on the left and top of the screen.
- **Aqua/teal = water.** Cool glow on the right and bottom of the screen.

That's the same split-glow trick datanyx.in uses, but here it *means* something.

## 3. Principles

1. **High-level simple.** It looks impressive, but each screen says **one** thing. Cinematic in feel, never cluttered.
2. **The story first, then the product.** Landing order: feel the problem → see it happen → see the solution → get in.
3. **Honest uncertainty, even in the show.** Numbers in the scroll story come with ranges ("41 days, likely 21–74").
4. **Plain words.** No jargon on the landing page. Technical terms live on the Urban Planner pages.
5. **Fast and smooth or not at all.** An effect that drops frames on a normal laptop gets cut. 60fps beats "cool".

## 4. Two modes

| | Story mode | Workspace mode |
| --- | --- | --- |
| Pages | `/` landing, `/login` role picker | All workspaces (`/rwa`, `/overview`, `/map`, `/simulation`, `/alerts`, `/settings`, board and planner pages) |
| Background | `night` with amber and aqua glows plus grain | `night` with the role's hue glows plus grain (`.dark` + `ws-<role>` on the workspace root) |
| Navigation | Floating glass nav | Floating glass top nav with the role's tabs (no sidebar) |
| Type | Display font, huge uppercase headlines | Space Grotesk titles (sentence case), Inter body, HUD labels |
| Motion | Scroll-scrubbed 3D, reveals, counters | Minimal: UI feedback only (≤300ms) |
| Goal | Impress and explain | Decide quickly |

## 5. Color

Add these as tokens in `tailwind.config.js`. **Never use raw hex in components.** The existing light tokens stay for Workspace mode.

### Story palette

| Token | Hex | Use |
| --- | --- | --- |
| `night` | `#05090B` | Page background (deepest) |
| `night-2` | `#0A1417` | Raised sections, menus and drawers |
| `glass` | `rgba(255,255,255,0.04)` | Card fill |
| `glass-line` | `rgba(255,255,255,0.09)` | Card border, dividers |
| `ink` | `#EAF2F0` | Primary text on dark |
| `ink-2` | `#A9BAB6` | Secondary text |
| `ink-3` | `#6E807C` | Captions, labels |
| `amber` | `#F5A524` | Primary CTA, risk numbers, the "dry" accent |
| `ember` | `#E8692E` | Amber gradient end, critical risk |
| `aqua` | `#3FD6CB` | Water, healthy, links on dark |
| `aqua-deep` | `#147C86` | Water body in 3D and illustrations |

**Glows** (static background layers only, never animated):
```
amber glow: radial-gradient(60% 50% at 0% 0%,   rgba(245,165,36,0.22), transparent 70%)
aqua glow:  radial-gradient(60% 50% at 100% 100%, rgba(63,214,203,0.18), transparent 70%)
```
- **Grain:** a 3–4% opacity noise texture over the whole page (a static PNG or SVG `feTurbulence`). It stops the gradients looking digital.
- **Gradient text is allowed for exactly one phrase per screen**, amber → ember (for example "RUNS DRY"). Nowhere else.
- **Amber is the only filled-button colour in Story mode.** At most one amber button per screen, plus the fixed bottom pill.
- Risk colours on dark: low `aqua`, medium `amber`, high `ember`, critical `#FF4D3D` (`risk-crit-dark`). Always show a text label next to them as well.

### Workspace tokens and dark mode

- `darkMode: 'class'`. The workspace tokens (`canvas`, `soft`, `surface`, `mist`, `line`, `slate`, `muted`, `forest`, `emerald`, `teal`, `risk.*`, the card/control radii and the shadows) are CSS variables in `src/index.css`. `:root` holds the light values; `.dark` remaps them to the Story palette: surfaces become `glass`, lines `glass-line`, text `ink`/`ink-2`/a slightly lifted `ink-3`, brand greens become the workspace `accent`, the risk scale becomes aqua/amber/ember/critical, shadows go to none, cards get 20px radius.
- Every workspace root carries `.dark`, so pages restyle without per-class changes. Shared primitives in `components/ui.tsx` add `dark:` variants for what tokens can't express (amber pill, glass radii, HUD type, opaque overlay panels).
- Charts read a dark ECharts theme (transparent background, `glass-line` grid, `ink-3` axes, aqua fan band and P50, amber/ember risk lines). The map uses the CARTO Dark Matter basemap on dark; hex colours stay the same, only their opacity drops.
- Extra tokens: `emerald-glow` `#34D399`, `sky` `#3B82F6`, `indigo` `#6366F1`, `accent` (= `rgb(var(--accent))`).

### Workspace hues

Each workspace has its own subtle hue, set by the **signed-in role** on the workspace root (`ws-rwa`, `ws-board`, `ws-research`), so every page inside a workspace, including `/map`, `/simulation`, `/alerts` and `/settings`, uses that role's hue. CSS variables: `--glow-a`, `--glow-b`, `--accent`.

| Where | Glow A (top-left) | Glow B (bottom-right) | Accent | Mood |
| --- | --- | --- | --- | --- |
| Landing + `/login` | amber `rgba(245,165,36,.22)` | aqua `rgba(63,214,203,.18)` | – | story |
| Residents & RWAs | emerald `rgba(52,211,153,.18)` | aqua `rgba(63,214,203,.14)` | `emerald-glow` | living water |
| Water Board | sky `rgba(59,130,246,.18)` | aqua `rgba(63,214,203,.14)` | `sky` | operations |
| Urban Planners | indigo `rgba(99,102,241,.18)` | aqua `rgba(63,214,203,.14)` | `indigo` | analysis |

- **Only the ambient glows and the accent tint change**: the active tab underline, focus ring, `.hud` eyebrows, the card top highlight, the avatar ring and the role dot next to the account name. Glows are static background layers.
- **Meaning colours never change with the hue**: amber/ember = dry/risk, aqua = water, the risk scale is fixed. The amber pill stays the only filled button.

## 6. Typography

| Role | Font | Style |
| --- | --- | --- |
| Display (headlines) | **Space Grotesk** 700 | UPPERCASE, tracking `-0.02em`, line-height 0.95 |
| Body | **Inter** 400/500 | Sentence case, `ink-2` on dark |
| Data / HUD | **JetBrains Mono** 500 | UPPERCASE labels at 11–12px, tracking `0.14em`. Numbers in readouts |

Install with `npm i @fontsource/space-grotesk @fontsource/jetbrains-mono` (Inter is already in use).

**Display sizes (Story mode):**
- Hero headline: `clamp(56px, 9vw, 136px)`
- Section titles: `clamp(40px, 6vw, 88px)`
- Big stat numbers: `clamp(56px, 8vw, 120px)`, tabular (`.num`)
- Body: 17–18px, `max-w-[56ch]`

**HUD labels** (the mono uppercase readouts like `DAY 41 · WATER TABLE 41.2 M`) are the signature detail. Use them for the scroll-story readouts, eyebrows and card meta. They make it feel like an instrument, not a brochure.

## 7. The landing page, section by section

### Global
- **Floating glass nav** (top, `h-24` (96px), `max-w-7xl`, `px-8`, rounded-full, `glass` + `glass-line`, backdrop blur 12px). A `grid-cols-[1fr_auto_1fr]` grid: BrandMark at 52px + wordmark (`text-2xl`, tagline `.hud` 12px) in column 1; "How it works" (`/how`) and "3D twin" (anchor to Descend) truly centred in column 2 (16px, medium, `gap-10`, `ink-2` → `ink` on hover); column 3 is an equal-width spacer (the role picker puts "← Back" there). No button in the nav. Under 768px: logo only, `h-20`. It hides on scroll down and returns on scroll up (200ms). Hero content keeps top padding of nav inset + nav height + 32px (a true 32px gap).
- **Fixed bottom pill bar** (like datanyx.in): amber pill "Dive in →" (`/login`) and outline pill "How it works" (`/how`). It appears after the hero, and hides over the final CTA so it isn't duplicated.
- **Lenis smooth scroll** on Story pages only.

### S1. Hero (100vh)
- **Background: the 3D aquifer** (`AquiferSim`) full-bleed in a new *cinematic* mode: no orbit controls, no labels, a slow 0.05 rad/s auto-orbit, night sky, lit windows on the buildings. The camera starts above the rooftops.
- Over it, bottom-left aligned:
  - HUD eyebrow: `HYDERABAD · GROUNDWATER EARLY WARNING`
  - Headline: **KNOW WHEN YOUR BOREWELL** *RUNS DRY.*, with "RUNS DRY" in the amber gradient
  - One line: "JalRakShak watches the water under your neighbourhood and warns you weeks before the tank is empty."
  - Amber pill "Dive in →", plus a text link "Watch it happen ↓"
- A dark gradient at the bottom (night, 0→80%) keeps the text readable over the 3D.
- Scroll cue: mono `SCROLL` + a thin line that drains downward like water (2s loop, off with reduced motion).

### S2. Descend (pinned, about 300vh of scroll)
The 3D scene **stays pinned**, and scroll progress (0→1) scrubs the simulation:

| Progress | Camera | Simulation | Caption (fades in, left side) |
|---|---|---|---|
| 0–0.33 | Rooftops → cross-section view | Day 0 | "This is Green Meadows, Kondapur. 420 people. Three borewells." |
| 0.33–0.66 | Slides down to the water table | Day 0 → 60, water falling | "The water under them is falling about 1.2 m every month. Across Hyderabad it fell 6.85 m in a single year." |
| 0.66–1 | Close on Borewell 2 | Day 60 → 120. BW2 goes Dry, BW3 goes At risk | "Borewell 2 runs dry in about 41 days (likely 21–74). Today, nobody finds out until the tank is empty." |

- A **HUD panel** (right side, glass, mono) updates live: `DAY 41 · 18 APR 2027`, `WATER TABLE 41.2 M (39.8–43.0)`, `BOREWELL 2 · DRY`. Its numbers come from the same `buildFanChart()` data the dashboards use, so the story and the product agree.
- Status changes on the HUD flash once: a 150ms background tint in that risk colour.
- Scroll in reverse rewinds everything. It must be fully reversible.

### S3. How JalRakShak works (Forecast → Warn → Act)
- Title: **SEE IT COMING. ACT IN TIME.**
- Three **sticky stacking cards**: each card pins and the next slides up over it as you scroll (scale the previous card to 0.96 and dim it to 0.6). Glass cards, each with a live mini-visual:
  - **Forecast:** a small fan chart (P5–P95 band in aqua, P50 line), "Falling ~1.2 m a month"
  - **Warn:** a probability ring at 62% in amber, "Borewell 2: 62% chance of failing before the monsoon"
  - **Act:** an action list with a bar for days gained, "Stagger pumps 2 & 3: +11 days (4–18), ₹0"

### S4. Built for everyone who depends on groundwater
- 3 role cards fanned out like datanyx.in's photo cards (rotations −5°, 0°, 5°). On hover the card straightens and lifts (transform only, 250ms). Each shows an icon, the role and its question.
- Clicking a card goes to `/login`. This is **not** the login itself, it's showing who the product serves.

### S5. Final CTA
- Huge title **SEE IT BEFORE THE TANK IS EMPTY.** with an amber pill "Dive in →" to `/login`.
- Both glows at full strength behind it.

### Footer
Mono xs, `ink-3`: "Built for DATANYX'26 · MJCET Hyderabad · Team : LakeIntel"

### `/login` (role picker)
- Same night background, glows and floating nav, centred.
- Title **CHOOSE YOUR WORKSPACE**, sub "Pick your role. One click and you're in."
- 3 glass role cards in a row (stacked on mobile): icon, role, question, the account name in `.hud` (e.g. "Green Meadows RWA · Kondapur"), "Enter workspace →". Hover: border goes from `glass-line` to `aqua/40`, plus a soft aqua glow. Click: `setRole` then `nav(r.home)`.
- "← Back" to `/`, on the right of the nav.

## 8. Motion

Follows the emilkowalski/skills rules, with the **marketing exception**: Story mode is explanatory, so reveals may run longer.

| Kind | Rule |
| --- | --- |
| Scroll-scrubbed (3D, sticky cards) | Linked 1:1 to scroll, no easing on the link itself; Lenis provides the smoothing. Use `motion`'s `useScroll` + `useTransform` (MotionValues). **Never `setState` on scroll.** |
| Section reveals (once) | Fade up 16px + `blur(6px)→0`, 600ms, `cubic-bezier(0.23,1,0.32,1)`, stagger 60ms, max 5 items |
| Headline reveal (hero only) | Words rise from a mask (`clip-path` / overflow-hidden lines), 700ms, 50ms per word |
| Counters | NumberFlow, once in view |
| UI feedback (buttons, cards, nav) | ≤300ms, ease-out, transform/opacity only. Buttons `active:scale-[0.97]` |
| Hover | Only on `(hover: hover)` devices |

**Easing tokens** (add to Tailwind):
```
out-strong:    cubic-bezier(0.23, 1, 0.32, 1)
in-out-strong: cubic-bezier(0.77, 0, 0.175, 1)
```

**Libraries:** `three` (existing), `lenis`, `motion`, `@number-flow/react`. **Don't add GSAP.** One animation library is enough.

**Performance rules (non-negotiable):**
- Render the 3D only while it's on screen (IntersectionObserver), and pause it on `visibilitychange`.
- `renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))`. Shadows off on screens under 768px.
- Animate only `transform`, `opacity` and `filter` (blur ≤ 20px). Never animate glows, box-shadows or sizes.
- `prefers-reduced-motion`: no Lenis, no scrub. The 3D shows three still frames that crossfade per caption, and counters show their final value.
- Test on a normal laptop with integrated graphics. If it's under 50fps, reduce the effect.

## 9. Surfaces (Story mode)

- **Glass card:** `bg-glass border border-glass-line rounded-[20px]`, plus a 1px top highlight `inset 0 1px 0 rgba(255,255,255,0.06)`. Backdrop blur (12px) **only** on the nav, the bottom pill bar and the HUD. It's too expensive on big cards.
- **Pills:** `rounded-full`, height 48px. Primary: `bg-amber text-night font-semibold`. Secondary: `border border-white/15 text-ink`.
- Radii: 20px for cards, full for pills and nav, 12px for small chips.
- No drop shadows on dark. Use glows (static) and borders instead.

## 10. Workspace mode (dashboards)

All workspaces are dark (§4, §5). Rules:
- One decision per screen, a hero number at the top
- Ranges before single values, a confidence label (colour + text + `.hatch`), and data freshness **once per page** as a `.hud` line under the title (`MODEL RUN 07:00 · 8 MAR`), never repeated per card
- One primary (amber) button per screen, `active:scale-[0.97]`, UI motion ≤300ms
- No duplicated page headers, breadcrumbs or eyebrows that repeat the active tab

### Shell: top nav for every role
The left sidebar is gone. A sticky floating glass top nav (rounded-full, `h-20`, `max-w-7xl`, `grid-cols-[1fr_auto_1fr]`) holds:
- **Left:** BrandMark + wordmark, linking to the role's home
- **Centre:** the role's tabs. The active tab gets an `accent` underline that slides between tabs (transform only, 200ms out-strong)
  - Residents & RWAs: Home (`/rwa`), Groundwater map (`/map`), 3D twin (`/simulation`)
  - Water Board: Overview, Groundwater map, Action priorities, Tanker intelligence
  - Urban Planners: Overview, Groundwater map, Research & insights, Model & data (`/research/model`, with a switch to `/research/data`)
- **Right:** EN/తె toggle (residents only), alerts bell with an unread dot and a glass dropdown of the 5 latest alerts + "View all" (`/alerts`), settings gear, avatar menu (account name with the role dot, "Switch role" → `/login`, "Sign out" → `/`)
- **Below 1024px:** logo + bell + menu button → a full-width glass sheet with the tabs, language, settings, switch role and sign out. (The four board/planner tabs don't fit beside the logo at 768–1023px.)
- No bottom banner. Never "demo" or "synthetic" (§12).

### Resident home (`/rwa`)
Answers "How many days of water do we have, and what do we do now?" in five seconds. Order, one idea each, revealed once on scroll:
1. **Hero (answer + WaterRunway)**, full width, `min-h-[60vh]`: HUD eyebrow `GREEN MEADOWS · KONDAPUR` + freshness; giant `5 DAYS OF WATER LEFT`, "likely 4–7" with the confidence label, one sentence on why, ONE amber pill with the top action ("Order tankers by 12 Mar"); then the WaterRunway across the full width.
2. **Pulse row:** three glass cards, each a mini graphic + number + label: borewells (well icons by risk, "1 of 3 safe through the monsoon"), highest risk (mini ProbabilityRing, "Borewell 2 · 62% before monsoon"), water table (tiny P50 depth sparkline, "falling ~1.2 m a month").
3. **Your borewells** (`#borewells`): DepthGauge + one row per well; details in a closed "More about …".
4. **What you can do** (`#actions`): only the top 3 recommended actions as glass cards in a row (name, gain bar with range whiskers, cost, one line on how to do it); the cheapest effective one gets the accent border. Then "Try your own mix → Ask JalRakShak".
5. **Your groundwater:** map preview focused on the community's hex + the 6-month fan chart.
6. **See it underground:** live 3D twin preview + "Open 3D twin →".
- No number repeats outside the hero and pulse row. `/rwa/borewells` → `/rwa#borewells`, `/rwa/what-if` → `/rwa#actions`.

### Ask JalRakShak (resident workspace only)
"Try a mix" lives here, not on the page. A floating round button bottom-right (56px, glass, accent ring) opens a glass chat panel (380×560 on desktop, a full-height sheet on phones) from the button's corner: scale 0.95 → 1 + opacity, 220ms out-strong; Esc and outside click close it.
- First message offers the recommended bundles as quick-reply chips + "Build my own" (inline what-if controls: stagger, demand cut, recharge pits, tankers). Every result card shows extra days (median + range), total cost and a mini 14-day tank chart, all from the existing what-if engine.
- Typed questions go through `askAssistant()` in `src/lib/assistant.ts` (keyword matching for now; the backend can swap in a model behind the same `Reply` shape). Never label it "AI".
- Messages enter with a fade + 6px rise, 200ms.

### 3D twin (`/simulation`)
The canvas takes the full content width (`rounded-[20px]`, `h-[calc(100vh-160px)]`). A floating glass toolbar top-left holds Play/Pause, speed (1×/2×/4×), Reset and two dropdowns: **Try a change ▾** (stagger pumping, recharge pits) and **Show ▾** (forecast range, cones, labels, camera view). Dropdowns pop from their trigger (scale 0.96 → 1 + opacity, 180ms out-strong) and close on outside click and Esc. The timeline scrubber and the HUD readouts (day, date, water table with range, borewell statuses) sit in a glass bar at the bottom of the canvas. The page uses the non-cinematic scene (orbit controls, labels) and renders whenever it is on screen.

### Key-number graphics (`src/components/viz/`)
**Rule: every key number is shown as a graphic AND as the exact number in text, with a range where one exists, and an `aria-label` stating the value.** Animations play once on first view, ≤700ms, transform/opacity only (stroke-dashoffset for the ring); reduced motion shows the final state.
- **WaterRunway:** the next 14 days as a strip of day columns; aqua fill = projected tank level (median), faint band = likely range, exact kL in each column. Markers above: Today, "Order tanker by …" (amber), "Tank likely empty ~… (…–…)" (ember); day axis below in `.hud`. Columns fill left to right once (40ms stagger, 500ms).
- **DepthGauge:** one shaft per borewell on the same depth scale, ground at the top. The water table's likely range (P5–P95, by the monsoon) is a translucent aqua band, the median a dashed line; each pump intake is a marker that turns amber/ember with its risk label where the band reaches it. Shows at a glance why Borewell 2 fails first.
- **ProbabilityRing:** chance of failing before the monsoon, coloured by the risk scale, % in the centre (whole numbers), risk label beside it.
- **GainBars:** one card per recommended action with a gain bar (median days gained, likely range as whiskers), the cost and how to do it; the cheapest action that gains days gets the accent border.
- The groundwater forecast reuses the fan chart (dark theme).

### Groundwater map
For residents, `/map` opens centred on the community's own hex (zoom 13.5) with that hex selected and its panel open; a "My area" button eases back (700ms). They can still zoom out to the whole city (minZoom 9). Other roles open on the city view. Layers control, legend, tooltip and zoom controls are glass.

## 11. Data display (both modes)

- Ranges first: "41 days (likely 21–74)". Fan charts show P5–P95 light, P25–P75 darker, and a solid P50.
- Probabilities as whole numbers: "62% chance".
- Absolute dates once they're more than 7 days away: "Order by 12 Mar".
- Real vs simulated data labelled wherever it's shown (`Observed` / `Simulated` badges).
- Charts use our tokens only. No default ECharts palette, no 3D charts.

## 12. Copy

- Story headlines: UPPERCASE, short, punchy, max 6 words. Body: sentence case, plain words.
- Lead with the human stakes ("the tank is empty"), not the tech ("ensemble Kalman filter").
- Indian formats: ₹1.4 lakh, 6,000–7,000, "m below ground".
- RWA dashboard pages show English and Telugu.
- Never use the words "demo" or "synthetic" in the UI. Generated data is labelled "Simulated". Code identifiers (e.g. `DEMO_RUN_ID`) may keep their names but are never shown.

## 13. Never do this

- Raw hex in components, or font sizes and spacing outside the scale
- `setState` inside scroll, rAF or pointer handlers
- Animated glows, box-shadows, widths or heights; `transition: all`; `ease-in`
- More than one gradient-text phrase per screen, or gradients on buttons
- Neon outlines, a custom cursor, or parallax on body text
- Emojis as icons (use `lucide-react`, 1.75 stroke)
- A number without a range on any forecast
- Effects that don't serve the water/depth/time/risk story
- Shipping anything under 50fps on a normal laptop

## 14. Checklist before you push

- [ ] A first-time visitor gets "whoa" in 10s and the problem by 30s
- [ ] Scrolling through Descend rewinds perfectly when scrolling back up
- [ ] 3D pauses off-screen; no `setState` on scroll
- [ ] Reduced-motion version works and still tells the story
- [ ] Looks right at 375px wide (3D simplified, cards stacked)
- [ ] Only tokens used; one amber CTA per screen (plus the bottom pill)
- [ ] Workspace hue changes only glows and accent; amber/aqua meanings identical in every workspace
- [ ] Every key number in a workspace is a graphic + the exact number + an aria-label
- [ ] `npm run build` passes

## 15. Page notes

### Landing (`/`)
Hero 3D → Descend (pinned scroll story) → How it works (sticky cards) → Built for everyone → Final CTA → Footer. No login form on the landing page.

### Water Board: Command + Procurement
Tabs: Command (`/board`, the board's home), Procurement (`/board/procurement`), Groundwater map (`/map`). `/overview` (for the board) and `/board/tankers` redirect to `/board`. Water Board hue (sky + aqua glows, `sky` accent). Money figures are always tagged "Estimate"; maths and assumptions live in `src/lib/procurement.ts`.
- **Command:** one screen, four blocks. (1) Hero: HUD eyebrow + freshness, bookings a day for the week with its range and capacity, divisions short, the DemandVsCapacity graphic, ONE amber "Rebalance fleet" pill. (2) Money row: revenue kept, emergency spend avoided, backlog avoided, each a graphic + number + "Estimate". (3) Rebalance this week: fleet moves as rows with "Mark done" + a division schematic. (4) Where to act first: top 5 priority areas with rank range, people, recommended action, confidence, "Open map →". Everything else (weights, KPIs, filters, ranked table, division charts, alerts) sits in one collapsed Details section.
- **Procurement:** "How many tankers should we contract for next month?" Controls: horizon (14/30 days) and shortage risk accepted (P50/P75/P90). Hero result (tankers to contract, expected cost, difference vs reactive hiring), cost curve (contract cost stacked with expected emergency cost, recommended and current fleet markers, the minimum labelled "Sweet spot"), by-division table, assumptions panel (editable, open by default, Reset), footnote on sources.

### Login (`/login`)
One-click glass role cards, 3 roles: Residents & RWAs, Water Board, Urban Planners. No tanker operator or administrator role, no email or password.
