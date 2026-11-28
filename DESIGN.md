# NGDT Design Guide — v2 "Descend"

Read this before building or changing any UI. If a choice isn't covered here, ask before inventing one.

> **Decisions to confirm (Abdul)**
> 1. **Story mode is dark and cinematic** (landing and role picker). **Workspace mode** (the dashboards) keeps its light content area for readability, but gets the dark sidebar, the new fonts and the amber/aqua accents, so it reads as the same product. Repainting every dashboard dark tonight is too risky.
> 2. **The 3D aquifer is the hero**, and scrolling drives it: the camera descends, time moves forward, the water falls and the borewells fail.
> 3. New libraries: `lenis` (smooth scroll), `motion` (scroll-linked animation), `@number-flow/react` (counters). Three.js is already installed.

---

## 1. What we are building

**NGDT, Neighbourhood Groundwater Digital Twin.** It tells Hyderabad communities when their borewells will fail and what to do before the tank runs dry.

Problem statement 1705 (UrbanTech): track groundwater and borewell health at the neighbourhood level, predict which borewells will fail, recommend actions (staggered pumping, recharge pits, demand cuts, other water sources), **show uncertainty clearly**, and show authorities where to act first.

| Role | The one question their home page answers |
| --- | --- |
| Residents & RWAs | "How many days of water do we have, and what do we do now?" |
| Water Board | "Which neighbourhoods need action first?" |
| Urban Planners | "Where should the city invest to protect groundwater?" |

**The audience that matters tonight:** judges and ordinary people. In the first 10 seconds they should feel *"whoa"*, and by 30 seconds they should understand *"oh, the water under the city is running out, and this predicts it."*

## 2. The big idea: "Descend"

**Scrolling the landing page = going underground.**
You start above Hyderabad at night, scroll down through soil and rock to the water table, and watch it fall in front of you while Green Meadows' borewells fail one by one. Then NGDT shows how to stop it.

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
| Pages | `/` landing, `/login` role picker | All dashboards |
| Background | `night` with amber and aqua glows plus grain | Light `canvas`, sidebar in `night` |
| Type | Display font, huge uppercase headlines | Inter, current scale |
| Motion | Scroll-scrubbed 3D, reveals, counters | Minimal: UI feedback only (≤300ms) |
| Goal | Impress and explain | Decide quickly |

## 5. Color

Add these as tokens in `tailwind.config.js`. **Never use raw hex in components.** The existing light tokens stay for Workspace mode.

### Story palette

| Token | Hex | Use |
| --- | --- | --- |
| `night` | `#05090B` | Page background (deepest) |
| `night-2` | `#0A1417` | Raised sections, sidebar |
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
- Risk colours on dark: low `aqua`, medium `amber`, high `ember`, critical `#FF4D3D`. Always show a text label next to them as well.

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
- **Floating glass nav** (top, `h-16`, rounded-full, `glass` + `glass-line`, backdrop blur 12px): logo left; links "The problem", "How it works", "3D twin" in the middle; "Open the demo" pill on the right. It hides on scroll down and returns on scroll up (200ms).
- **Fixed bottom pill bar** (like datanyx.in): amber pill "Open the demo →" and outline pill "How it works". It appears after the hero, and hides over the final CTA so it isn't duplicated.
- **Lenis smooth scroll** on Story pages only.

### S1. Hero (100vh)
- **Background: the 3D aquifer** (`AquiferSim`) full-bleed in a new *cinematic* mode: no orbit controls, no labels, a slow 0.05 rad/s auto-orbit, night sky, lit windows on the buildings. The camera starts above the rooftops.
- Over it, bottom-left aligned:
  - HUD eyebrow: `HYDERABAD · GROUNDWATER EARLY WARNING`
  - Headline: **KNOW WHEN YOUR BOREWELL** *RUNS DRY.*, with "RUNS DRY" in the amber gradient
  - One line: "NGDT watches the water under your neighbourhood and warns you weeks before the tank is empty."
  - Amber pill "Open the demo", plus a text link "Watch it happen ↓"
- A dark gradient at the bottom (night, 0→80%) keeps the text readable over the 3D.
- Scroll cue: mono `SCROLL` + a thin line that drains downward like water (2s loop, off with reduced motion).

### S2. Descend (pinned, about 300vh of scroll)
The 3D scene **stays pinned**, and scroll progress (0→1) scrubs the simulation:

| Progress | Camera | Simulation | Caption (fades in, left side) |
|---|---|---|---|
| 0–0.33 | Rooftops → cross-section view | Day 0 | "This is Green Meadows, Kondapur. 420 people. Three borewells." |
| 0.33–0.66 | Slides down to the water table | Day 0 → 60, water falling | "The water under them is falling about 1.2 m every month." |
| 0.66–1 | Close on Borewell 2 | Day 60 → 120. BW2 goes Dry, BW3 goes At risk | "Borewell 2 runs dry in about 41 days (likely 21–74). Today, nobody finds out until the tank is empty." |

- A **HUD panel** (right side, glass, mono) updates live: `DAY 41 · 18 APR 2027`, `WATER TABLE 41.2 M (39.8–43.0)`, `BOREWELL 2 · DRY`. Its numbers come from the same `buildFanChart()` data the dashboards use, so the story and the product agree.
- Status changes on the HUD flash once: a 150ms background tint in that risk colour.
- Scroll in reverse rewinds everything. It must be fully reversible.

### S3. The problem (3 giant numbers)
- Section title: **THE CITY IS RUNNING OUT**
- Three numbers in amber with NumberFlow count-up (once, when in view, 900ms): **6.85 m** "groundwater fall in one year" · **6,000–7,000** "tanker bookings a day in October" · **17%** "rainfall shortfall this monsoon"
- Source in mono xs `ink-3`: "Figures from news reports cited in the DATANYX'26 problem statement."

### S4. How NGDT works (Forecast → Warn → Act)
- Title: **SEE IT COMING. ACT IN TIME.**
- Three **sticky stacking cards**: each card pins and the next slides up over it as you scroll (scale the previous card to 0.96 and dim it to 0.6). Glass cards, each with a live mini-visual:
  - **Forecast:** a small fan chart (P5–P95 band in aqua, P50 line), "Falling ~1.2 m a month"
  - **Warn:** a probability ring at 62% in amber, "Borewell 2: 62% chance of failing before the monsoon"
  - **Act:** an action list with a bar for days gained, "Stagger pumps 2 & 3: +11 days (4–18), ₹0"

### S5. Built for everyone who depends on groundwater
- 3 role cards fanned out like datanyx.in's photo cards (rotations −5°, 0°, 5°). On hover the card straightens and lifts (transform only, 250ms). Each shows an icon, the role and its question.
- Clicking a card goes to `/login`. This is **not** the login itself, it's showing who the product serves.

### S6. Final CTA
- Huge title **SEE IT BEFORE THE TANK IS EMPTY.** with an amber pill "Open the demo →" to `/login`.
- Both glows at full strength behind it.

### Footer
Mono xs, `ink-3`: "Built for DATANYX'26 · MJCET Hyderabad · Demo scenario dated 8 March 2027."

### `/login` (role picker)
- Same night background and glows, centred.
- Title **CHOOSE YOUR WORKSPACE**, sub "Demo accounts. One click, no password."
- 3 glass role cards in a row (stacked on mobile). Hover: border goes from `glass-line` to `aqua/40`, plus a soft aqua glow. Click: `setRole` then `nav(r.home)`.
- "← Back" to `/`.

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

Keep the current light system (tokens `canvas`, `surface`, `forest`, `emerald`, `risk.*`) and these v1 rules:
- One decision per screen, a hero number at the top
- Ranges before single values, a confidence label (colour + text + `.hatch`), and a freshness stamp under every forecast
- One primary button per screen, `active:scale-[0.97]`, UI motion ≤300ms
- **Bridge to Story mode:** the sidebar becomes `night-2` with `ink` text, the active nav item gets an `aqua` indicator, page titles use Space Grotesk (sentence case, not uppercase), and the 3D Simulation page uses the night background.

## 11. Data display (both modes)

- Ranges first: "41 days (likely 21–74)". Fan charts show P5–P95 light, P25–P75 darker, and a solid P50.
- Probabilities as whole numbers: "62% chance".
- Absolute dates once they're more than 7 days away: "Order by 12 Mar".
- Real vs synthetic data labelled wherever it's shown.
- Charts use our tokens only. No default ECharts palette, no 3D charts.

## 12. Copy

- Story headlines: UPPERCASE, short, punchy, max 6 words. Body: sentence case, plain words.
- Lead with the human stakes ("the tank is empty"), not the tech ("ensemble Kalman filter").
- Indian formats: ₹1.4 lakh, 6,000–7,000, "m below ground".
- RWA dashboard pages show English and Telugu.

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
- [ ] `npm run build` passes

## 15. Page notes

### Landing (`/`)
Hero 3D → Descend (pinned scroll story) → The problem → How it works (sticky cards) → Built for everyone → Final CTA → Footer. No login form on the landing page.

### Login (`/login`)
One-click glass role cards, 3 roles: Residents & RWAs, Water Board, Urban Planners. No tanker operator or administrator role, no email or password.
