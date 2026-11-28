# NGDT Design Guide

Read this before building or changing any UI. If a choice isn't covered here, pick the simpler option and add a rule here afterwards.

## 1. What we are building

**NGDT, Neighbourhood Groundwater Digital Twin.** It's a website that tells Hyderabad communities when their borewells will fail and what to do before the tank runs dry.

Problem statement 1705 (UrbanTech): track groundwater and borewell health at the neighbourhood level, predict which borewells will fail, recommend actions (staggered pumping, recharge pits, demand cuts, other water sources), **show uncertainty clearly**, and show authorities where to act first.

**Who uses it (one home page per role):**

| Role | The one question their home page answers |
| --- | --- |
| RWA / gated community | "How many days of water do we have, and what do we do now?" |
| Water Board | "Which neighbourhoods need action first?" |
| Tanker operator | "Where will demand spike this week?" |
| Researcher / planner | "How good is the model, and where is data missing?" |
| Admin | "Is the data fresh and the pipeline healthy?" |

**Who judges it:** judges see it for 3 minutes. Every screen must make sense in 5 seconds.

## 2. Principles (in priority order)

1. **One decision per screen.** Each page leads with the single number or action that role needs. Everything else is secondary and sits lower down or one click away.
2. **Simple beats impressive.** If a chart, toggle or animation doesn't help someone decide, remove it. Fewer elements, more whitespace.
3. **Honest uncertainty.** Show ranges before single values ("4–7 days, most likely 5"). Confidence is always colour **plus** a text label, never colour alone.
4. **Every number shows its age.** Any forecast or measurement carries a small freshness stamp ("as of 8 Mar, 07:00").
5. **Plain words.** Say "Days of water left", not "DWC". Say "Chance this borewell fails before the monsoon", not "P(fail)". Technical terms belong on the Researcher pages only.
6. **Calm, not alarming.** It's a crisis tool, but the UI stays calm. Use the red risk colour only where action is needed.

## 3. Color

Use only the tokens in `app/web/tailwind.config.js`. **Never write raw hex codes in components.**

| Use | Token |
| --- | --- |
| Page background | `canvas` (#F7F8F5) |
| Cards | `surface` (white) |
| Sunken areas, table headers | `soft` |
| Primary text | `slate` |
| Secondary text | `muted` |
| Brand, primary buttons, key numbers | `forest` |
| Accents, links, focus ring | `emerald` |
| Water and depth visuals | `teal` |
| Risk: low / medium / high / critical / info | `risk.low` … `risk.info`, each with its `*bg` pair |

- Brand green (`forest`) appears **once or twice per screen**, on the primary action and the hero number. It loses meaning if it's everywhere.
- Risk colours are for risk only. Never use `risk.high` for decoration or for a plain error state.
- Text on a coloured background always uses that colour's pair (for example `risk.high` text on `risk.highbg`).
- Light theme only. No dark mode in this build.

## 4. Typography

- **Font:** Inter for everything. JetBrains Mono only for IDs and code on the Researcher pages. Noto Sans Telugu for Telugu strings.
- **Scale:** use the sizes in the Tailwind config (`xs` to `6xl`). Don't invent new sizes.
- **Hero numbers** (days of water, risk %): `5xl` or `6xl`, `font-semibold`, `tracking-[-0.02em]`, `forest`.
- **Page titles:** `3xl`, semibold, `tracking-[-0.02em]`. Every large heading gets tighter tracking.
- **Body:** `base` (15px). Cap paragraphs at `max-w-[65ch]`.
- **All numbers that change or line up in columns use the `.num` class** (tabular figures), so they don't jitter.
- **Eyebrow labels** (small caps above headings) use the `.eyebrow` class, at most once per section.
- Two weights do most of the work: 400 regular and 600 semibold. Use 500 for labels. Never use 700+.

## 5. Spacing and layout

- Use the 4px grid: Tailwind steps 1, 2, 3, 4, 6, 8, 12, 16, 24. No odd values like `p-[13px]`.
- Page content width: `max-w-6xl`, centred. Text-heavy pages: `max-w-3xl`.
- Space between page sections: `gap-12` or more. Inside a card: `p-6`. Between items in a card: `gap-3` or `gap-4`.
- **Whitespace is the main divider.** Reach for spacing before you reach for lines and boxes.
- Responsive: it must open cleanly at 375px wide (a phone browser). Stack to one column below `md`.

## 6. Surfaces

- **Cards:** `bg-surface rounded-card shadow-card` plus a hairline border `border border-line`. Don't stack shadows, and never nest a card inside a card.
- **Raised and floating things** (popovers, menus, dialogs, toasts): `shadow-pop`, no heavy border.
- **Hover lift** on clickable cards: shadow goes from `shadow-card` to `shadow-lift`. Never move the card's position on hover.
- Radii: `rounded-card` (14px) for cards, `rounded-ctl` (10px) for buttons and inputs, `rounded-full` only for pills and avatars.
- **Low or medium confidence** on maps and badges uses the `.hatch` pattern as well as colour.

## 7. Motion

Rules follow the emilkowalski/skills pack. The short version:

**Should it animate?**

| How often the user sees it | Decision |
| --- | --- |
| Constantly (nav clicks, typing, tab switches) | No animation |
| Often (hover, list items) | Colour or shadow change only, 150ms |
| Occasionally (dialogs, toasts, page load of the hero) | Standard animation |
| Rarely (first login, a key demo moment) | Can add a little delight |

**Easing tokens** (add these to `tailwind.config.js` when you first need them):

```
ease-out-strong:    cubic-bezier(0.23, 1, 0.32, 1)     enter / exit
ease-in-out-strong: cubic-bezier(0.77, 0, 0.175, 1)    moving on screen
```

- **Entering or exiting → ease-out.** Never use `ease-in` on UI. It feels sluggish.
- **Durations:** press feedback 100–160ms, tooltips 125–200ms, dropdowns 150–250ms, dialogs and drawers 200–400ms. **Nothing in the UI goes over 300ms** except dialogs, drawers and toasts.
- **Animate only `transform` and `opacity`** (and `filter: blur` for crossfades). Never animate width, height, top or left. Never write `transition: all`.
- **Enter from `scale(0.95)` plus `opacity: 0`, never from `scale(0)`.** Fade-ups move at most 6–8px.
- Popovers scale from their trigger (`transform-origin` at the trigger). Dialogs stay centred.
- Use CSS transitions for anything the user can retrigger quickly, because they can be interrupted. Keyframes are only for one-off entrances.
- **Stagger** list or card entrances by 30–50ms per item, with at most 6 items staggered. Run it on first load only, not on every re-render.
- Never animate keyboard-triggered actions.
- `prefers-reduced-motion` is already handled globally in `index.css`. Don't override it.

## 8. Interaction

- **Every pressable element gets `active:scale-[0.97]`** with `transition-transform duration-150`. Buttons must feel like they heard the click.
- Hover changes colour or shadow only, and only on devices that can hover (`@media (hover: hover)`, or Tailwind's `hover:` with the future flag).
- Focus is always visible, using the emerald ring that's already set in `index.css`.
- Click targets are at least 40px tall. Primary buttons are 44px.
- **One primary button per screen** (filled `forest`). Everything else is secondary (outline or ghost).
- Loading uses the `.skeleton` shimmer in the shape of the real content. No spinners in the middle of pages.
- Empty states say what's missing and what to do: "No borewells logged yet. Add your first borewell."

## 9. Data display

- **Ranges first:** show the range big and the median inside it, for example "4–7 days (most likely 5)". Fan charts show P5–P95 lightly and P25–P75 darker, with the P50 line solid.
- **Probabilities** are written as "62% chance", rounded to whole numbers. Don't show decimals to users.
- **Dates** are absolute ("Order by 12 Mar"), not relative, once they're more than 7 days away.
- **Confidence label** always appears next to forecasts: High / Medium / Low, each with a colour, plus the hatch for Medium and Low.
- **Freshness stamp** in `xs muted` under every forecast number.
- **Real vs synthetic data** is labelled wherever it's shown (Researcher pages). Never pass synthetic data off as real.
- Charts use ECharts with our tokens only: no default ECharts palette, no 3D charts, no legend when there's one series. Gridlines are `line` colour, axis text is `muted xs`.
- Maps: hex colour means priority or risk, and hatching means low confidence. Always include a small legend.

## 10. Copy

- Sentence case everywhere ("Days of water left"), never Title Case For Everything.
- Lead with the action: "Order a tanker by 12 Mar", not "Tanker ordering recommendation".
- Numbers use Indian format and units: ₹1.4 lakh, 6,000–7,000, "m below ground".
- Keep it short. If a label needs a tooltip to make sense, rename it.
- RWA pages show English and Telugu.

## 11. Never do this

- Raw hex colours, arbitrary font sizes or off-grid spacing in components
- `transition: all`, `ease-in`, animations over 300ms in normal UI
- Gradients on buttons or text, glassmorphism, neon glow, drop shadows on text
- Emojis as icons. Use `lucide-react` only, at 16px or 20px, with stroke width 1.75
- More than one primary button per screen
- Colour as the only signal for risk or confidence
- A single point forecast with no range
- Lorem ipsum or "Demo goes here" left anywhere in the demo

## 12. Checklist before you push a UI change

- [ ] The page's main number or action is obvious in 5 seconds
- [ ] Only tokens used (no raw hex, no off-scale sizes)
- [ ] Every forecast has a range, a confidence label and a freshness stamp
- [ ] Buttons have `active:scale-[0.97]`, and there's one primary per screen
- [ ] Animations are transform/opacity only, ease-out, ≤300ms
- [ ] Looks right at 375px wide
- [ ] `npm run build` passes

## 13. Page notes

Decisions for specific pages get recorded here as we make them.

### Login (`/`)
_To be decided._
