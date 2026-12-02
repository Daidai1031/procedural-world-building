# Tiny Dent UI Visual Restyle Notes (for Claude Code)

> Version: 2026-11-30 · Source: the 5 preview pages reviewed together with daisy (opening page, system view, D fine-tuning, resident dialogue, direction overview)
> Scope: **visual changes only** (CSS, SVG, icons, layout, motion, fonts). No change to game logic, state, events, data flow or the conditions that trigger buttons.


## 1. General principles

1. **Paper-white ground + planet stamp colours**: the ground and ink colours keep the game's current paper / card / ink. The "accent colour" follows the material of the current planet (one each for rock, metal, plastic, fur and ice). Places that do not belong to one planet, such as the opening page and the system view, use the homepage yellow `#f0b93a`.
2. **Fewer words, more icons**: long sentences become small labels of "icon + two or three words", and the full sentence goes into the `title` hover tip.
3. **One main button**: each screen has at most one **yellow crayon pill**, the one we want the player to press. All other options (Visit worlds, Back, Skip, Leave them be, What else?) are **text buttons with no fill and no border**.
4. **Only real controls get an outline**: input boxes, the close X, colour swatches, switches and small icon buttons. Things that are purely for display get no frame.
5. **One close key everywhere**: every Put away / Close / Shrink × / Exit / thin-circle × becomes **the same square X at the top right**.
6. **Hand-drawn feel**: borders use a rough ink line (the SVG `#rough` filter), the main button uses a crayon rough edge (the SVG `#crayon` filter), and title bars use a brush bar.
7. **Game feel**: anything clickable springs larger on hover and is gently squashed when pressed. The mouse pointer is a small shovel that digs.

---

## 2. Design tokens

### 2.1 Colours (added to `:root` in `src/style.css`)

```css
:root {
  /* kept */
  --paper: #F3F1EB; --card: #FBFAF6; --ink: #353632; --ink-soft: #62635c; --graphite: #454641; --rust: #a4533a;
  /* new */
  --gold: #f0b93a;        /* homepage yellow: the main button, and the accent of the opening page and the system view */
  --gold-hover: #f5c352;
  --gold-ink: #2f2a1c;    /* text on yellow */
  --dash: rgba(53,54,50,.3);   /* dashed cells, dividers */
  --shadow-paper: 4px 6px 0 rgba(53,54,50,.14);  /* paper shadow: solid, not blurred */
  --stamp: var(--gold);   /* the current accent colour; on a planet it is overridden by data-surface below */
  --stamp-ink: #fff;
}
```

### 2.2 The stamp colours of the five planets

Add an attribute `data-surface={world.surface}` to the root node of the planet scene. This is the only "data" to add, and it is used only for styling, never for logic. Then:

| Planet | data-surface | Stamp colour `--stamp` | Text on the stamp `--stamp-ink` | Secondary colour | Highlight | Getting better (up) | Getting worse (down) |
|---|---|---|---|---|---|---|---|
| Rock | `rock` | `#857f74` | `#fff` | `#5c5170` | `#cfa726` | `#6f8a3a` | `#a4533a` |
| Metal | `metal` | `#5f6a75` | `#fff` | `#4d5964` | `#9fc7bf` | `#4f8a7c` | `#c8702a` |
| Plastic | `plastic` | `#c4200e` | `#fff` | `#1a48bd` | `#e29400` | `#008a74` | `#c4200e` |
| Fur | `fur` | `#d8ad6e` | `#353632` | `#7d643c` | `#ecd3b3` | `#7d8a4a` | `#b8664a` |
| Ice | `ice` | `#4d94b8` | `#fff` | `#3f6f80` | `#a9d7e8` | `#3f9a8a` | `#c9604a` |

```css
[data-surface=rock]    { --stamp:#857f74; --stamp-ink:#fff; --up:#6f8a3a; --down:#a4533a; }
[data-surface=metal]   { --stamp:#5f6a75; --stamp-ink:#fff; --up:#4f8a7c; --down:#c8702a; }
[data-surface=plastic] { --stamp:#c4200e; --stamp-ink:#fff; --up:#008a74; --down:#c4200e; }
[data-surface=fur]     { --stamp:#d8ad6e; --stamp-ink:#353632; --up:#7d8a4a; --down:#b8664a; }
[data-surface=ice]     { --stamp:#4d94b8; --stamp-ink:#fff; --up:#3f9a8a; --down:#c9604a; }
```

All the colours are taken from the surface colours in `config/palette.ts`, **not** the residents' colours. Do not use purple.

### 2.3 Fonts

| Use | Font | Variable |
|---|---|---|
| All large titles: logo, page titles, resident names, planet names, mode banners, arrival cards, Welcome, guide-card titles | **Black Ops One** | `--font-title` |
| Small titles, buttons, numbers | Outfit (existing) | `--font-display` |
| Body text | Bricolage Grotesque (existing) | `--font-ui` |

- Install: `npm i @fontsource/black-ops-one`, and `import '@fontsource/black-ops-one'` in the entry file.
- Change `--font-title: 'Black Ops One', 'Outfit Variable', ui-sans-serif, sans-serif;`.
- Black Ops One has only the 400 weight. Everywhere it is used, set `font-weight: 400`, or the browser will fake a bold.
- The "t" in the title is a shovel SVG laid over a transparent letter (`.opening-title-t`). After the font change, only fine-tune `margin-left`, `margin-right` and `top` of `.opening-title-t svg` so the shovel still covers the t exactly. **The shovel stays the original pixel shovel with the `rotate(9 …)` angle; do not change the shape.** `OpeningTitle.tsx:284` uses its tail pixels to align to the right edge, and that logic is left alone.

### 2.4 Shapes, lines and shadows

| Element | Specification |
|---|---|
| Panel / paper slip | Corner radius 14–16px, background `--card`, **a 3px rough ink-line frame** (`#rough`), solid paper shadow `--shadow-paper` |
| Dashed cell (small cells for display) | `2px dashed var(--dash)`, corner radius 4–12px, no solid frame |
| Brush title bar `.banner` | Ink or stamp-colour ground, reversed-out text, a `clip-path` that makes an uneven brush edge (see Appendix A) |
| Mood stamp / state stamp | A small pill, paper-white ground, rough ink-line frame, coloured text + icon |
| Icons | 24×24 line icons, `stroke-width: 2.2`, round caps and joins, `currentColor` |

---

## 3. Common components

Preview image: `img/d2-rock-4.jpg` (component sampler)

### 3.1 Main button: the yellow crayon pill `.btn-primary`

- Pill shape, 54–58px high (44px for the small size), 24–36px of padding left and right, text in Outfit 800, 18–22px, text colour `--gold-ink`.
- **The ground is drawn on `::before` with `filter:url(#crayon)`**, and the button itself is transparent with no `box-shadow` and no border. This gives the edge a crayon-rubbed fringe while the text stays clear.
- On hover the ground becomes `--gold-hover`.
- Only one per screen.
- For "hold to trigger" buttons (Ready to go, Hold to travel), put the progress fill in a child element and give it `#crayon` too; do not use `overflow:hidden`, which would trim off the rough edge.
- Do **not** put a shovel icon in Ready to go; the button holds only text.

### 3.2 Secondary button: the text button `.btn-quiet`

No fill and no border. Outfit 700, ink colour or `--ink-soft`, and it may carry a small arrow or icon. Used for Visit worlds, Back, Skip, Leave them be, What else? and Cancel.

### 3.3 Outlined controls

Input boxes, colour swatches, switches and small icon buttons use a 3px rough ink-line frame. Swatches use a **thin light-grey frame** (`1.5px solid #d6d3ca`); the selected one gets a thicker, ink-coloured frame and a light-grey tick at the top right. Reply is a yellow crayon pill placed inside the input box, with **no white or cream outer frame**.

### 3.4 The close key X `.close-x` (one kind, used everywhere)

- A 44×44 square stamp with a 3px corner radius, ground `--stamp` (the stamp colour on a planet; `--gold` on the opening page and the system view), a thick white X (`stroke-width: 3.4`), and a rough ink line round it.
- Its position is always **inside the top right corner** of the panel: `top: 14px; right: 14px`. It does not press on the corner or sit outside the frame.
- Small cards (Field card, the dialogue slip) use a 32–40px smaller version.
- The existing close on Esc and close on clicking outside are kept.

**Where to replace (logic unchanged, only the look and the text):**

| Location | Now | Change to |
|---|---|---|
| `ui/PlanetBoard.tsx:139` | `Put away` text button | `<CloseX>`, `aria-label="Put away"` |
| `ui/manual/ManualDesigns.tsx:15` `.rm-close` | A 24px thin-circle × | `<CloseX>`, moved to the inside top right of the book page. The bookmark tabs move to the outside of the book so they do not compete with the X |
| `ui/WorldMap.tsx:85` `.map-close` | `Shrink ×` | `<CloseX>`, `aria-label` stays "Shrink back to the small map" |
| `ui/WorldDialogs.tsx:128` `.world-dialog-quiet` | `Close` | `<CloseX>` at the top right of the dialog |
| `ui/FieldCardPanel.tsx:8` | `×` | `<CloseX size="sm">` |
| `ui/ResidentEncounter.tsx:47` | `&times;` | `<CloseX size="sm">`, at the top right of the choice slip |
| `ui/ContractorSetup.tsx:145` | `Exit` / `Cancel` text | `<CloseX>` (yellow), `aria-label` uses the original Exit / Cancel |

"Return to orbit" switches the view and is not a close, so it is **not changed to an X** (see 5.8).

### 3.5 Motion (all clickable elements)

```css
.clickable { transition: scale .22s cubic-bezier(.34,1.56,.64,1), translate .22s cubic-bezier(.34,1.56,.64,1); }
.clickable:hover  { scale: 1.07; }   /* large cards and cells use 1.03–1.04 */
.clickable:active { scale: .95; transition-duration: .08s; }
```

Use the CSS `scale` and `translate` properties, **not `transform`**, so they do not conflict with an element's existing transform. The main button may also rise 2px on hover. `prefers-reduced-motion` must be respected.

### 3.6 Mouse pointer: the ink-line small shovel `<ShovelCursor/>`

- Hide the system pointer (`cursor: none` on the game's root node) and use a 42×42 SVG that follows the mouse. Ink outline, yellow handle, grey blade, **no white edge**. The hot spot is the tip of the blade (9px and 33px from the top left).
- **A click**: the shovel makes one digging motion, 0.32 seconds.
- **Held for more than 260ms**: it keeps digging, and every 300ms 3–6 **small square pebbles** fly from the tip, 2–4px on a side, in the grey-brown range of the ground. The pebbles fly out on a parabola, rotate and fade.
- Visual only: it does not intercept events (`pointer-events: none`) and changes no click logic.
- The full code is in Appendix C.

### 3.7 Small icon labels `.chip`

30px high, a `2px dashed var(--dash)` frame, a 16px icon + two or three words, in `--ink-soft`. A risk notice uses `--rust`, with the frame also a rust-red dashed line.

---

## 4. Two SVG filters (mounted once, globally)

Render a hidden `<svg width="0" height="0" style="position:absolute">` at the root of the App, holding the two filters `#rough` and `#crayon` (code in Appendix A).

- The rough border is applied only to the border of a `::after` pseudo-element, and **not** to elements that contain text, or the text will be distorted.
- The crayon filter is applied only to the `::before` ground of the main button.

---

## 5. Page by page

### 5.1 Title page `ui/OpeningTitle.tsx` → `img/entry-title.jpg`

- The "Tiny Dent" logo uses Black Ops One, and the t is still the original pixel shovel (angle unchanged).
- **Ready to go**: a round pill with a yellow crayon edge, **with the shovel icon (`.opening-shovel`) removed** from the button and no shovel beside it either. While it is held, a translucent crayon-bright band fills from left to right (using the existing hold progress, only the style changes).
- **Visit other worlds**: a text button with no fill and no border, with a small globe icon in front.
- No company stamp is added; the sound and settings at the top right stay as they are, only with line icons.

### 5.2 Contractor setup · name `ui/ContractorSetup.tsx` → `img/entry-name.jpg`

- Keep the night-sky background and the original layout. "Tiny Dent" at the top left uses Black Ops One.
- Exit at the top right becomes a yellow X (3.4).
- The large title (Hello, contractor.) uses Black Ops One.
- Only the input box has a rough ink-line frame. **Reply is a yellow crayon pill inside the box, with no white outer frame.**
- The progress bar of 8 small shovels stays as it is. Skip is a text button at the bottom right.
- Remove the other unnecessary frames.

### 5.3 Contractor setup · colour → `img/entry-color.jpg`

- Swatches use a thin light-grey frame; the selected one gets a thicker frame and a light-grey tick.
- Back is a text button (no frame) and Reply is the yellow main button.

### 5.4 Welcome page `ui/ArrivalGuide.tsx` (phase = welcome) → `img/entry-welcome.jpg`

- `FIRST FOOTPRINTS` (`.arrival-eyebrow`) becomes an ink-coloured brush title bar.
- "Welcome, Contractor." uses Black Ops One, **centred on one line**. Under the player's name goes a patch of the homepage yellow, tilted slightly (-1.5°).
- **Take a look around** is a yellow crayon pill centred at the bottom.
- Nothing is added at the top right, and no stamp.

### 5.5 Beginner guide card `ui/ArrivalGuide.tsx` → `img/entry-guide.jpg`

- The card is a paper slip (rough ink-line frame + paper shadow) with a pointed corner toward the place to look at. A yellow dashed circle is drawn round the target.
- The `.arrival-hand` little hand becomes a small shovel. The three-step progress `.arrival-shovels` still uses small shovels.
- The title uses Black Ops One. The body text is squeezed into one sentence, plus two small icon labels (drag to rotate, click to dig).
- Skip guide is an underlined text button, and Next / Let’s begin / Switch to Auto are yellow main buttons.

### 5.6 Main planet screen (left and right panels) → `img/d2-rock-0.jpg`

The background and the 3D stay as they are; only the panels change.

- **Top bar**: an ink-coloured bar with the logo in Black Ops One, and on the right line-icon buttons for outfit, settings and view.
- **Clock** `WorldClock`: a small pill paper slip with an icon on the left.
- **Left panel** (`AutopilotPanel`, `ModeSwitch`, `AutopilotLever`):
  - A "Crew" brush title bar in ink colour is stuck on the top.
  - The Auto / Manual switch is kept, only restyled as paper.
  - Each robot gets a dashed-cell row: a coloured square holding the robot icon, plus the name, and on the right a state icon + state word.
  - The counts at the bottom (ore, plants, antennas, terrain, signal, money) become a 3×2 grid of icons showing only the icon and the number, with the full explanation in `title`.
  - Remove long notes like "Left click the surface…", or put them in a hover tip.
- **Right panel** (`PlanetBoard`, `MiniMap`):
  - A "Planet" brush title bar is stuck on the top. The minimap gets a rough ink-line frame.
  - Handbook is a button with a book icon.
  - The planet log `.planet-log` is one line per entry: on the left a small stamp-colour square holding an icon, plus one short sentence. Important entries (such as not enough money) use rust red.
- **Key hints at the bottom**: stay on one line, with the key caps in a rough ink-line frame.

### 5.7 Planet handbook Handbook (`.planet-handbook` in `PlanetBoard`) → `img/d2-rock-3.jpg`

- An X (stamp colour) at the top right.
- A small planet ball + the planet name (Black Ops One, a stamp-colour brush title bar) + a small material label.
- **Remove the line "Empty. Awaiting development."** (`company.line` at `content/surfaces.ts:63`). Do not show it; the data can stay.
- 4 large number cells: funds, plants, holes, residents, each with an icon + number + small text.
- 3 ground properties: digging speed, noise and roots, shown on a 3-notch scale.
- The 3 plants that can grow: icon + name.
- A native-resident strip at the bottom: avatar, name, "Native · 12 here", and on the right a stamp-colour Manual pill button.

### 5.8 Resident handbook `ui/ResidentGuidePanel.tsx` + `ui/manual/*` → `img/d2-rock-1.jpg`, `img/d2-rock-2.jpg`

- An open book: two pages of paper, with a rough ink-line frame. An X sits inside the top right.
- The bookmarks that were on the left become a column of icon tabs on the **outside** of the book (eye, speech, heart, smile, palette, scroll), and the current one takes the stamp colour.
- Character page: the resident's large avatar in a round frame, the name on a Black Ops One stamp-colour brush title bar, under it a small material label, a small personality label (stamp-colour ground) and a quotation (with a yellow vertical line on its left). On the right page 3 dashed cells: icon + one sentence + a small explanatory text.
- Mood page: two avatars (Happy / Scared) with mood stamps hung under them, plus a "Here now · 82%" progress bar. The right page has two groups of 2×2 icon cells, "Happier when" and "Sadder when", with small headings in the `--up` and `--down` colours. Hovering any cell shows the whole original sentence.
- Page turning: two square arrow buttons left and right, with small dots between.
- All the text comes from `content/residentGuide.ts`, only split into labels.

### 5.9 Resident dialogue `ui/ResidentEncounter.tsx` → `img/enc-ask.jpg`, `img/enc-quiet.jpg`, `img/enc-reply.jpg`

The dialogue changes from one card into **two paper notes stuck in the scene + one choice slip**. The logic (page, reply, choosingCrew, send, reduce) is entirely unchanged.

- **Your note** (`.encounter-you`): paper-white, a rough ink-line frame, with a hand-drawn small tail pointing at the robot. An ink brush label "You" (Black Ops One) is stuck on the top left.
- **The resident's note**: the same kind of note, with the tail pointing at the resident. The label at the top left is "{species name} · No. {n}", in **the stamp colour of the planet the resident lives on**. A mood stamp hangs at the top right: `Very unhappy` (rust red, frowning icon) / `Hopeful` (green, smiling icon). Under the body text a small reason label (`reason.label`: Home / Quiet / Plants, with an icon). When there are several reasons, small dots at the bottom right show which one.
- **Choice slip** (`.encounter-choices`, centred at the bottom of the screen, about 560px wide):
  - The resident's small avatar and "What will you do?" at the top left, and an X at the top right.
  - The option that can solve the problem (Send a Leveler… / Add a tree-planting robot / Reduce robots) is **the only yellow crayon pill**, with an icon in front, and the button may carry a small cost label.
  - The long sentence of `.encounter-hint` is split into 2–3 small icon labels (for example Uses stored fill, Makes noise, May block burrows), the risky one in rust red. The original sentence goes into `title`.
  - A dashed line divides, and below it are text buttons: What else is troubling you? (may be shown as "What else?"), and Leave them be, to the right and paler.
- **Recalling robots** (choosingCrew): one small card for each kind of robot (4 kinds: Miner, Gardener, Rigger, Leveler). A colour dot at the top left, the robot icon and name in the middle, the number on site at the top right, and below a small "−1" crayon pill. A card whose number is 0 or that is disabled fades as a whole. At the bottom is a Back text button.
- **After the reply** (reply): the mood stamp becomes Hopeful, and a tilted green "{Crew} on the way" stamp is pressed beside the resident. The slip keeps only one yellow main button "Back to the planet", plus two small labels saying who was sent and where.
- Entrance animation: the notes pop up from below (spring, 0.5s), the resident's note 0.18s later, and the slip rises 0.3s later.
- The Field card (`FieldCardPanel.tsx`) uses the same paper style: a small X, facts as icon rows, and the rise and fall in `.field-card-points` in the `--up` and `--down` colours.

### 5.10 System view `SystemLabels` / `SystemCaption` / `HoldToTravel` / `LogisticsPanel` → `img/sys-overview.jpg`, `img/sys-focus.jpg`, `img/sys-trains.jpg`

The accent colour is the homepage yellow. Things that belong to one planet use its stamp colour.

- **Do not draw a circle round a planet.** The planet's structure lines get thinner (about 1.2px), routes are hand-drawn dashed lines (the `#sketch` filter, see Appendix A), and once opened they become solid lines in the stamp colour.
- **Planet label** `.system-tag`: a small paper-white sign with a small planet stamp-colour square on its left. A planet never visited gets a dashed sign + a signal icon. A tilted yellow "You are here" stamp is stuck above the current planet.
- **Mode banner**: an ink brush bar "System" (Black Ops One) at the top left, with the current state written beside it.
- **A selected planet**: a planet identity card pops up beside it, including the planet name (Black Ops One, stamp-colour brush bar), the material, a "Not visited" stamp, 4 icon scales (size, terrain, minerals, residents) and the native residents' avatars. An X sits at the top right of the card. The describePlanet sentence that used to be at the bottom goes into a hover tip.
- **Hold to travel** `.hold-travel`: a yellow crayon pill under the planet with dark text, a round progress ring on its left whose ground is pale and whose progress is the target planet's stamp colour. Beside it two small labels: "Home site pauses" and "₡276 comes with you".
- **Return to orbit** `.system-return`: an "Orbit" button with an Esc key cap at the bottom left. This switches the view, so no X is used.
- **Trains panel** `LogisticsPanel`: the two checkboxes become switches with icons, the station state one small card, and each route one row (planet colour square + name + price). The open button is a yellow crayon pill.
- **Arrival notice**: the "Arrived at …" that used to be at the bottom becomes a tilted arrival card at the top, in the destination's stamp colour, with the title in Black Ops One.

---

## 6. Suggested order of implementation

1. Global: colour tokens, `data-surface`, Black Ops One, the two SVG filters, the `.clickable` motion, `<CloseX/>`, `<ShovelCursor/>`, the basic button classes (`.btn-primary`, `.btn-quiet`).
2. Opening flow: title page → contractor setup → welcome page → guide card.
3. Main planet screen: the left and right panels, the clock, the key hints.
4. Planet handbook and resident handbook.
5. Resident dialogue and the Field card.
6. System view, the Trains panel and the arrival card.
7. World map and the Visit worlds dialog: only the X and the button styles change.

After each step, open the game in a browser and compare it with the matching image in `img/`.

## 7. Acceptance checklist

- [ ] There is no `Put away`, `Close`, `Shrink ×` or `Exit` text close button and no thin-circle ×; all are the square X at the top right.
- [ ] Each screen has at most one yellow crayon pill, and all secondary buttons have no fill and no border.
- [ ] The pill buttons have a crayon rough edge, and Reply has no white edge.
- [ ] All large titles are Black Ops One, weight 400.
- [ ] The t shovel in the title is the original pixel shovel, with the angle unchanged.
- [ ] There is no shovel icon in Ready to go.
- [ ] The stamp colour changes with each of the 5 planets, and there is no purple.
- [ ] The mouse is the ink-line shovel: a click digs once, and holding digs continuously and throws small square pebbles.
- [ ] Hover enlarges by 1.07 and press shrinks to 0.95.
- [ ] In the system view there is no circle round the planets, and the routes are hand-drawn dashed lines.
- [ ] "Empty. Awaiting development." is not shown in the handbook.
- [ ] All existing functions and shortcuts work as before: close on Esc, long press, dragging and keyboard operation.

---

## Appendix A: SVG filters and the brush bar

```html
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <filter id="rough"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="2.6"/></filter>
  <filter id="sketch"><feTurbulence type="fractalNoise" baseFrequency="0.025" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="4"/></filter>
  <filter id="crayon" x="-8%" y="-30%" width="116%" height="160%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="3" result="w"/>
    <feDisplacementMap in="SourceGraphic" in2="w" scale="5" xChannelSelector="R" yChannelSelector="G" result="d"/>
    <feGaussianBlur in="d" stdDeviation="1.4" result="b"/>
    <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="11" result="g"/>
    <feColorMatrix in="g" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.2 0 0 0 -0.1" result="ga"/>
    <feComposite in="b" in2="ga" operator="arithmetic" k2="1" k3="0.8" k4="-0.45" result="m"/>
    <feComponentTransfer in="m" result="t"><feFuncA type="linear" slope="7" intercept="-2.6"/></feComponentTransfer>
    <feComponentTransfer in="ga" result="tex"><feFuncA type="linear" slope="0.35" intercept="0.72"/></feComponentTransfer>
    <feComposite in="t" in2="tex" operator="in" result="t2"/>
    <feComposite in="d" in2="t2" operator="in"/>
  </filter>
</svg>
```

```css
/* Rough ink-line frame: add it to panels */
.rb { position: relative; }
.rb::after { content: ''; position: absolute; inset: 0; border: 3px solid var(--ink); border-radius: inherit; filter: url(#rough); pointer-events: none; }

/* Brush title bar */
.banner { display: inline-block; background: var(--ink); color: var(--card); padding: 3px 14px 2px;
  font: 400 16px/1.5 var(--font-title); letter-spacing: .03em;
  clip-path: polygon(0 8%,4% 0,30% 6%,58% 0,100% 5%,97% 50%,100% 96%,70% 100%,40% 94%,6% 100%,2% 60%); }
.banner.stamp { background: var(--stamp); color: var(--stamp-ink); }
```

## Appendix B: Buttons and the X

```css
.btn-primary { position: relative; isolation: isolate; display: inline-flex; align-items: center; gap: 12px;
  height: 56px; padding: 0 28px; border: 0; border-radius: 999px; background: transparent; box-shadow: none;
  color: var(--gold-ink); font: 800 19px var(--font-display); }
.btn-primary::before { content: ''; position: absolute; inset: 0; z-index: -1; border-radius: 999px;
  background: var(--gold); filter: url(#crayon); transition: background .16s; }
.btn-primary:hover::before { background: var(--gold-hover); }

.btn-quiet { border: 0; background: none; padding: 0 10px; min-height: 40px; display: inline-flex; align-items: center; gap: 6px;
  font: 700 16px var(--font-display); color: var(--ink); }

.close-x { position: absolute; top: 14px; right: 14px; width: 44px; height: 44px; display: grid; place-items: center;
  border: 0; border-radius: 3px; background: var(--stamp); color: var(--stamp-ink); outline: 3px solid var(--ink); outline-offset: -3px; filter: url(#rough); z-index: 3; }
.close-x svg { width: 20px; height: 20px; stroke: currentColor; stroke-width: 3.4; stroke-linecap: round; fill: none; }
.close-x.sm { width: 32px; height: 32px; top: 8px; right: 8px; }
```

X icon: `<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>`

## Appendix C: The shovel pointer (can be rewritten directly as a React component)

```html
<style>
.game-root, .game-root * { cursor: none !important; }
#digcur{position:fixed;left:0;top:0;width:42px;height:42px;pointer-events:none;z-index:9999;opacity:0;transition:opacity .12s}
#digcur.on{opacity:1}
#digcur .tool{position:absolute;inset:0;width:42px;height:42px;transform-origin:78% 22%}
#digcur.dig .tool{animation:dig1 .32s cubic-bezier(.3,.7,.4,1)}
#digcur.digging .tool{animation:dig1 .34s cubic-bezier(.3,.7,.4,1) infinite}
@keyframes dig1{0%{transform:none}38%{transform:rotate(-16deg) translate(-2px,3px)}72%{transform:rotate(12deg) translate(1px,-3px)}100%{transform:none}}
.pebble{display:block;position:fixed;left:0;top:0;pointer-events:none;z-index:9998}
@media (prefers-reduced-motion: reduce){#digcur .tool{animation:none!important}}
</style>
<div id="digcur" aria-hidden="true"><svg class="tool" viewBox="0 0 42 42"><g transform="rotate(45 21 21)" stroke="#353632" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round">
<path d="M14.6 4.3c2.2-.5 7.4-.7 12.6.1.7.9.6 2.4-.2 3.1-3.9.5-8.6.4-12.3-.1-.8-.8-.9-2.3-.1-3.1z" fill="#f0b93a"/>
<path d="M19.4 7.8l-.3 16.4M22.6 7.7l.2 16.6" fill="none"/>
<path d="M13.6 24.6c4.6-.9 10-.8 14.7.2.4 4.3-.3 8.4-2.6 11.3-1.6 2-3.3 3.4-4.8 4.1-1.8-.8-3.6-2.3-5-4.4-2-2.9-2.6-7-2.3-11.2z" fill="#8f8a80"/>
<path d="M17.2 28.4c.3 2.6 1.1 4.7 2.6 6.4" fill="none" stroke="#c9c3b6" stroke-width="1.6"/></g></svg></div>
<script>
(() => {
  const s = document.getElementById('digcur'), HX = 9, HY = 33
  let x = 0, y = 0, down = false, holdT = 0, pebT = 0
  addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; s.style.transform = `translate(${x - HX}px,${y - HY}px)`; s.classList.toggle('on', !!e.target.closest?.('.game-root')) }, { passive: true })
  document.documentElement.addEventListener('pointerleave', () => s.classList.remove('on'))
  const cols = ['#8a7f6e', '#a89c86', '#6b6357', '#c9b99a', '#4f4a42', '#b5a58a']
  const pebble = () => {
    const p = document.createElement('i'), sz = 2 + Math.round(Math.random() * 2.4)
    p.className = 'pebble'; p.style.cssText = `width:${sz}px;height:${sz}px;background:${cols[Math.random() * cols.length | 0]}`
    document.body.appendChild(p)
    const vx = (Math.random() - .35) * 140, vy = -(90 + Math.random() * 110), g = 520, T = .5 + Math.random() * .25, r = (Math.random() - .5) * 540
    const kf = []; for (let i = 0; i <= 8; i++) { const t = T * i / 8; kf.push({ transform: `translate(${x - 4 + vx * t}px,${y - 2 + vy * t + g * t * t / 2}px) rotate(${r * i / 8}deg)`, opacity: i < 6 ? 1 : 1 - (i - 5) / 3 }) }
    p.animate(kf, { duration: T * 1000, easing: 'linear' }).onfinish = () => p.remove()
  }
  const burst = () => { for (let i = 0; i < 3 + (Math.random() * 4 | 0); i++) pebble() }
  addEventListener('pointerdown', e => {
    if (!e.target.closest?.('.game-root')) return
    down = true; s.classList.remove('dig'); void s.offsetWidth; s.classList.add('dig')
    holdT = setTimeout(() => { if (!down) return; s.classList.remove('dig'); s.classList.add('digging'); burst(); pebT = setInterval(burst, 300) }, 260)
  })
  const up = () => { down = false; clearTimeout(holdT); clearInterval(pebT); s.classList.remove('digging') }
  addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('blur', up)
  s.addEventListener('animationend', () => s.classList.remove('dig'))
})()
</script>
```

When turning it into React: use `useEffect` to bind and unbind the events, use a `ref` in place of `getElementById`, and the pebbles can keep being appended directly to `document.body`. On touch devices (`pointerType === 'touch'`) the shovel is not shown, and either only the pebbles are kept or neither is shown.

## Appendix D: Reference images and preview pages

| Image | Content |
|---|---|
| `img/entry-title.jpg` | Title page |
| `img/entry-name.jpg` / `entry-color.jpg` | Contractor setup |
| `img/entry-welcome.jpg` / `entry-guide.jpg` | Welcome page / guide card |
| `img/d2-rock-0.jpg` / `d2-ice-0.jpg` | Main planet screen (rock / ice colours) |
| `img/d2-rock-1.jpg` / `d2-rock-2.jpg` | Resident handbook · character page / mood page |
| `img/d2-rock-3.jpg` | Planet handbook |
| `img/d2-rock-4.jpg` | Component sampler |
| `img/enc-ask.jpg` / `enc-quiet.jpg` / `enc-reply.jpg` | The three states of the resident dialogue |
| `img/sys-overview.jpg` / `sys-focus.jpg` / `sys-trains.jpg` | The three states of the system view |

Interactive preview pages (they move and have hover effects):
- Opening page: https://claude.ai/artifact/G7mz9sVyqTkbHz2yipLSvU
- System view: https://claude.ai/artifact/YFAkvAXPa39Excv8pxns9H
- D fine-tuning (main screen, handbooks, components): https://claude.ai/artifact/VC3f9M54idJ6UVVargb8Fh
- Resident dialogue: https://claude.ai/artifact/JHLygp7A5WGpPPCp4WeeUW

Note: the screenshots in the reference images use a local substitute font; the font named in this document is the one to follow.
