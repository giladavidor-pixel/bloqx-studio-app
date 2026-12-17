# Bloq.X Shop View: UX review

Branch `claude/ar-v0`, 16 Dec 2026. Reviewer: automated walk-through plus one analyst's judgment.

How to read this. Every number marked **Measured** comes from `npm run test:ux` (`tests/ux/run.js`, raw data in `tests/ux/results.json`, screenshots in `docs/ux-evidence/`). Everything marked **Judgment** is heuristic expert opinion. There is no real user data. No user was observed. Do not read any judgment as user research.

Measurement limits. Chromium headless with software WebGL, on a server CPU. The iPhone runs are an emulated iPhone 14 viewport (390x844) in Chromium, not Safari on a phone. Timings show the machine's share only (the app's own work between a tap and the next screen being ready). They do not include human time. They are indicative, not a phone benchmark. The "closet" photo is the real messy closet photo. Its "good" dot positions in the guided run are plausible guesses, because the true floor corners are unknown.

---

## 1. Verdict

The happy path is very short. A first-time user on a phone reaches shelves on their own photo in 3 actions and 4 screens, and a full result in 4 actions and 5 screens. A salesperson with the demo room needs 3 actions to see shelves and 4 to reach the result. The look is consistent: dark graphite, orange used sparingly, Inter, plain short copy. The result page marks its estimates well. That is the good news.

The bad news is that the shortness is partly an illusion, and it creates the biggest trust risk. The Floor step accepts defaults silently, so a user who "has no idea about floor marking" skips it and still gets a confident result (240 parcels, EUR 360 a month) built on an invented 4 x 3 m floor and a wall position the app never checked. On the real closet photo, the shelves float over the pile in the middle of the picture. A shop owner would reject that at once. Second, the quote shows "Total indicative EUR 125" for a whole layout. That is a default placeholder price, while the project docs say prices do not exist yet. Third, the "wow" is weak: the first sight of the shelves is a small image with tiny drawn shelves, and the key "parcels move onto the shelf" payoff sits at the very bottom of the result page, behind a long scroll. On the demo room the app looks clean and credible. On a real, messy shop it looks wrong. Real shops are the point.

Priority: make the floor step impossible to skip without noticing, put the "before and after" in the first screen of the design, remove or clearly mark the price, and move the story up.

---

## 2. Measured funnel (Measured)

Action = one tap, click, file choice, drag or typed field. Screens = distinct screens seen, including sign-in.

### 2.1 Actions and screens

| Persona and path | Actions to first value (shelves visible on the photo) | Screens to first value | Actions to result | Screens to result | Extra actions measured |
|---|---|---|---|---|---|
| A. Shop owner, iPhone, closet photo, accepts floor defaults (what a user with no idea does) | 3 (tap Sign in, choose photo, tap Build my layout) | 4 | 4 | 5 | none |
| A. Same, but marks the floor properly | 9 (adds 4 dot drags and 2 typed sizes) | 4 | 10 | 5 | none |
| A. Same on the clean demo photo `room.jpg`, defaults | 3 | 4 | 4 | 5 | none |
| A. Clean photo, marks floor properly | 9 | 4 | 10 | 5 | none |
| B. Salesperson, laptop, demo room | 3 (Sign in, Try the demo room, Build my layout) | 4 | 4 | 5 | PDF + Order online + Play the story = 7 actions in total |
| C. Ops reviewer, laptop, demo room | 3 | 4 | 4 | 5 | open the how-we-got-these-numbers panel, PDF download |

The sign-in is a demo button. It costs one action and one screen on every run. It adds no value today.

### 2.2 Time per screen, machine share only (ms)

Time from the tap until the next screen is painted and ready. Column "x1" is no throttle. Column "x4" is 4x CPU throttle.

| Transition | A closet, defaults x1 | A closet, defaults x4 | B demo x1 | B demo x4 | C demo x1 | C demo x4 |
|---|---|---|---|---|---|---|
| Sign in to Photo | 257 | 583 | 289 | 768 | 313 | 545 |
| Photo chosen to Floor | 294 | 557 | 914 (demo room draw) | 1391 | 762 | 1253 |
| Floor to Design (shelves drawn) | 880 | 1103 | 1099 | 1119 | 883 | 1199 |
| Design to Result | 401 | 968 | 437 | 891 | 448 | 916 |
| Result to Story starts | n/a | n/a | 582 | 1019 | n/a | n/a |
| PDF download triggered | n/a | n/a | 57 | n/a | n/a | n/a |
| **Sum to result** | **1.8 s** | **3.2 s** | **2.7 s** | **4.2 s** | **2.4 s** | **3.9 s** |

Reading: no screen takes more than about 1.4 s on a 4x slower CPU. The app is fast. Speed is not the problem. A real phone with a 12 MP photo may differ (the app scales photos to 1600 px).

### 2.3 What is on each screen, iPhone 14 viewport (390x844)

| Screen | Visible controls | Words | Controls under 44 px tall or wide | Text that fails WCAG AA contrast |
|---|---|---|---|---|
| Sign-in | 5 | 29 | 4 (the four step buttons, 32 px high) | 1 of 8 checked (4.03:1) |
| Photo | 9 | 138 | 6 | 3 of 24 (4.3:1, "Step 1/2/3" labels) |
| Floor | 12 | 90 | 11 | 0 of 20 (lowest 6.9:1) |
| Design | 14 | 83 | 13 | 0 of 22 (lowest 5.8:1) |
| Result | 10 | 232 | 5 | 4 of 71 (4.03:1 and 4.3:1) |

Notes on this table.
- The "controls" count includes the 4 step buttons in the header on every screen. Real choices on a screen are fewer.
- The step buttons are 32 px high. Apple's guideline is 44 pt. The design screen also has the shelf chips and the select-bar buttons at 32 to 36 px.
- Contrast was computed from computed styles (text colour, opacity, background colours and gradient stops, worst case). Gradient backgrounds make the figure approximate. Failures are small grey captions and labels: "Demo. No account is checked and nothing is sent." (4.03:1), "Step 1/2/3" (4.3:1), the tile labels "Throughput / Income / Labour saved" (4.3:1, 11 px), "Parcel slots per idea." (4.03:1). The main text and both main buttons (dark text on a white pill) pass.
- Desktop (1440x860) numbers are the same within 1 to 3 words and controls (see `results.json`).
- Overlap found on iPhone design screen: "Add a photo", "Move around" and "Show before" overlap each other and the "Drop-off box" chip (see `docs/ux-evidence/iphone-A-closet-default-design.jpg`). Not seen on desktop.
- AR page: 2 controls, 47 words, contrast fine (lowest 6.5:1). One link ("Use the photo planner instead") is 16 px high. Page loads without errors; the 3D canvas renders headless.

### 2.4 Closet photo vs clean demo room (Measured)

| Run | Shelves placed | Conflicts | Capacity shown | Messages about photo quality |
|---|---|---|---|---|
| Closet, defaults | 7 | 0 | 240 | none |
| Closet, floor marked by hand | 5 | 0 | 180 | none |
| Clean room image, defaults | 7 | 0 | 240 | none |
| Clean room image, floor marked | 6 | 0 | 204 | none |

The defaults produce the same 7 shelves and the same capacity (240) on the closet and the clean room. The app never looks at the photo. It only knows four dots, width, depth and wall flags. So the capacity number is independent of what the photo shows. Seeing this in the screenshots: on the closet, shelves appear mid-air over the parcel pile (`iphone-A-closet-default-design.jpg`), not on a floor against a wall. After marking the floor by hand the shelf is lower and fits the picture better, but still hovers over the clutter and hides nothing. The "Before" picture on the result page contains synthetic white-and-brown blocks painted over the real clutter (`iphone-A-closet-guided-result.jpg`). That is the "parcels moved" illustration, and on a real photo it reads like a rendering glitch (Judgment).

### 2.5 Numbers an ops reviewer can check (Measured)

- Capacity tile (240) equals the quote's "Slots" (240).
- Slots = electronic dividers (198) + shelves (42) = 240. Matches the documented rule (dividers + 1) x shelves.
- Shelves 42 = 6 modules of 600 x 6 shelves + 1 module of 300 x 6 shelves. Consistent.
- Three ideas on the demo room: Essential 240, Balanced 456, Maximum 528. On the closet with marked floor: 180, 228, 228 (Balanced equals Maximum, which the page does not explain).
- Estimate arithmetic in the PDF: throughput = slots x 80% / 2 days = 96 a day (240 x 0.8 / 2 = 96, correct). Income = 96 x 25 x EUR 0.15 = EUR 360 a month (correct). Labour = 96 x 25 x 30 s = 20 h (correct).
- The PDF is 2 pages, 119 KB, file name `shop-bloqx-proposal.pdf`, generated in under 0.1 s. It repeats the "Estimates are not measured. Layout is confirmed on site." line on both pages and states the formulas and the placeholders (80% in use, 2 days waiting) in "HOW WE ESTIMATED".
- Price lines: "Price per bundle EUR 125", "Total indicative EUR 125". In the code the default price is 125 for "10 shelf modules + 1 camera" (`biz.price`). The demo layout has 7 modules and cameras are off, yet the quote says "1 bundle = 10 shelf modules + 1 camera". The PDF header says "YOUR INVESTMENT EUR 125" and "Indicative. Final price confirmed by Bloq.it." `CLAUDE.md` and `docs/PRODUCT.md` say prices are absent.

### 2.6 Stuck points and dead ends probed on iPhone (Measured unless noted)

| Situation | What happens |
|---|---|
| Tap "Result" or "Design" in the header before signing in | Nothing happens. No explanation. The buttons look active. |
| Tap "Design" with no photo yet | Silently goes back to the Photo screen. No message. |
| Upload a .txt file | A clear message: "Could not open "x.txt". Use a JPG or PNG photo." Good. |
| Floor width typed as 0 | Build my layout stays enabled. No message. |
| Floor width typed as 40 m | Accepted. Layout builds. No warning. |
| Drag dot 1 onto dot 3 (crossed floor) | A red message appears on the photo: "That does not look like a floor. Check the dots and the sizes." Build my layout is disabled. The button is below the fold, the message is on the photo. The user is told what is wrong, not how to fix it. |
| Duplicate a shelf on top of another (conflict) | The panel says "Shelves overlap". "Approve and see my result" stays enabled and goes to the result anyway. |
| Reload the page after reaching the result | Back on the sign-in screen. The "Continue my last design" button only appears on the Photo screen after signing in again. |
| First-time user who never marks the floor | Never told it matters. Defaults (4 x 3 m, camera trapezoid in the middle of the photo) are used silently. |
| 404 errors on every run | The five `.glb` models (`/models/m600-1800.glb`, `m300-1800`, `m600-900`, `m300-900`, `divider.glb`) are missing. Fallback drawn shelves are used. This is known and on the roadmap. |
| Browser Back button | Not tested. Judgment: the steps do not use browser history, so Back probably leaves the app. Verify on device. |

Jargon seen on screens (Judgment): "Module 600", "Electronic divider with guide light", "Shelf frontage", "Linear shelf length", "Space to stand 1200 mm", "Bundles", "Slots" next to "parcel slots", "Three ideas", "Drop-off box", "Essential / Balanced / Maximum". Plain-language rewrite is in section 5.

---

## 3. Judgment by theme

Everything here is judgment unless a number is cited.

**First impression.** The welcome page promises "See smart shelves in your own shop. One photo. One minute." That is a strong, honest line. The drop zone and "Try the demo room" are clear. The page is long (138 words, 9 controls, three how-it-works cards, shop name and logo field, an AR button). The first screen asks the user to decide between four things before any value.

**Clarity of each step.**
- Photo: clear. The tip "Stand at the entrance" is only in the how-it-works card, not at the moment of taking the photo.
- Floor: the weakest step. "Mark the floor. Drag the four dots to the corners of the floor" assumes the user can see a floor in the photo. In the closet there is no visible floor. The dots start as a small trapezoid in the middle of the picture. The "Order" line (far left, far right, near right, near left) is text for a diagram that is not shown. "Where are the walls?" and "Ceiling height, for the 3D view" are extra questions that block the "one minute" promise. The photo is small on a portrait picture (about 45% of the screen width) and the panel with the next button is below the fold.
- Design: good in principle ("Drag a shelf, or tap it and use the arrows"). The stage is small on a phone, and the overlapping buttons under it look broken. The "0 / 7 shelves approved" tile asks the user to approve each shelf, but "Approve and see my result" approves all at once, so the tile creates a task that does not exist.
- Result: strong structure (picture, 4 KPIs, ideas, quote, buttons). It is long: about 3000 px tall on an iPhone. The two photos (before/after) take most of the first screen and the KPIs are below. The story, the part that shows parcels moving onto shelves, is last.

**Cognitive load.** Floor and Result are the heavy screens. The result puts the quote and parts list (bundles, covers, dividers) before the user has decided anything. A shop owner needs 4 numbers and one picture. A salesperson wants a share link. An ops person wants the parts list. Three audiences share one scroll.

**Trust.**
- Good: the "estimate" and "demo value" chips on 4 KPI tiles. "To measure" instead of a made-up automation share. PDF carries the formulas and "Estimates are not measured".
- Risk 1: Capacity "240 parcels on the shelves at once" is shown as fact, but it depends on the silently defaulted floor and on an unconfirmed layout.
- Risk 2: "EUR 125 total" is a placeholder shown as a quote. It is labelled "indicative", but a figure that small against 42 shelves will look wrong to anyone who knows the product. A wrong price in a PDF handed to a client is worse than none.
- Risk 3: "Every slot has its own guide light" and "No drop-off box in the layout" are presented as product facts in KPI tiles. "No" as a big KPI value reads like a defect.
- Risk 4: the 80% and 2-day placeholders are visible only after opening "How we got these numbers" (and in the PDF). The chip says "estimate", not "placeholder".
- Risk 5: the "Before" picture is labelled "illustration", which is honest, but it looks like part of the real photo.

**Delight and wow.** The demo room with parcel-filled shelves looks good on desktop. The "Move around" 3D mode and the story are the wow features. Both are hidden: "Move around" is a small button under the photo and the story is at the bottom of the result page. On the real photo, the first shelf view is a rectangle of tiny white shelves that float. The owner's vision ("parcels on the floor move onto the shelf") is not visible at first value.

**Identity.** Dark graphite background, Inter, orange used on the brand mark, step numbers on desktop, the "Capacity" tile and the active bar chart. White glossy pill buttons are the main actions (the docs list this as an open decision against design-system rule DS-012). Green and red appear only for meaning. Orange in the app is #EA580C per `CLAUDE.md`, while the brand-system value is #EF4A23 (DS-022). The logo mark in the header uses #EF4A23, so two oranges sit on the same screen. Name usage in copy (Bloq.it, Bloq.X, Shop) is correct. "Shop View" is the product name in the header on desktop only.

**Copy.** Mostly short and plain. Weak spots: "Dots can sit outside the photo", "Order: 1 far left...", "Check: the white grid should lie flat on the floor. The ghost figure is 1.75 m tall." (a self-check instruction in the middle of the screen), "Concept view. Shelf sizes are the current Shop modules." "Approve" is used for something the user does not think of as approval.

**Mobile ergonomics.** Primary actions sit in a bottom panel, in the thumb zone. Good. But: the nav pills are at the top and 32 px high; floor and design use a panel that scrolls inside the screen; the stage is small in portrait; shelf nudge arrows are in a floating bar (36 px high buttons); the "Add a photo / Move around / Show before" row collides. The floor step needs dragging four small targets on a small photo with a finger. Dot handles are large (about 40 px circles), which is good.

**Accessibility basics.** Measured: small grey captions under 4.5:1, 32 px nav targets, one 16 px link on the AR page. Judgment: inputs have visible labels (good); the photo stage is a canvas, so there is no non-visual alternative for shelf placement; the red tip on the floor screen is a `status`-style message. Not tested with a screen reader or reduced motion.

---

## 4. Top problems ranked by impact

1. **The floor step can be skipped without the user knowing, and the result looks real anyway.** Measured: defaults give a result in 3 actions with no warning, identical capacity (240) on a messy closet and a clean room. Persona A, and every first sale.
2. **The result contains a placeholder price shown as a quote.** Measured: EUR 125 total, in the screen and the PDF, for a layout of 7 modules with "10 modules + 1 camera" in the bundle label. Personas B and C. Damages trust with clients and with ops.
3. **On a real messy photo the shelves float and the "before" looks broken.** Judgment from screenshots. Persona A. The honest fix is guidance and a visible check, since the brush tool is on the roadmap.
4. **The wow is hidden.** Measured: the story is the last element of a 3000 px result page and "Move around" is a small secondary button. Persona B.
5. **Floor screen is heavy and below the fold on a phone.** Measured: 12 controls, 90 words, Build my layout below the fold. The dot step asks for 6 inputs for the "good" path. Persona A.
6. **Silent or weak validation.** Measured: width 0 and 40 m accepted; conflicts do not block approval; the crossed-dots message does not say how to fix it. Personas A and C.
7. **No session memory and a pointless sign-in.** Measured: reload returns to sign-in; resume appears one screen later. Persona B demoing in front of a client loses the project on a reload. (Saved projects are on the roadmap; the sign-in friction is not.)
8. **Overlapping controls on iPhone design screen and 32 px targets.** Measured.
9. **Jargon in the quote and a mixed vocabulary** (shelf / module / slot / parcel slot / bundle). Judgment.
10. **Small contrast failures on captions and tile labels** (4.03 to 4.3 versus 4.5). Measured. Easy fix.

---

## 5. Ten recommended improvements, ranked

Ranking is by impact on the owner's goals (fast, impressive, trustworthy in the client's own shop), then by effort.

### 1. Make the floor step a guided check, not a form (effort M, impact H; persona A, B)
- Change: show the Floor screen as a full-height photo with the four dots and one line on top: **"Touch the four corners of the floor."** Show a small example picture of a marked floor. Move width and depth into a second small step on the same screen with the heading **"How big is this floor?"** and a helper: **"Not sure? Take a step as 0.75 m."** Remove "Where are the walls?" and "Ceiling height" from the first pass. Put them under **"More settings"**. Do not enable **"Build my layout"** until the user has moved at least one dot or typed a size. Until then, label the button **"Mark the floor first"**.
- Why: Measured: 3 actions skip the step with no warning; the result is the same on any photo. Floor screen has 12 controls and the main button is below the fold.
- Cost of doing nothing: wrong-looking shelves in the first client photo.

### 2. Remove the EUR 125 price, or mark it as a placeholder everywhere (effort S, impact H; persona B, C)
- Change: until a real price exists, replace "Price per bundle / Total indicative" with a single line: **"Price: Bloq.it will confirm."** Remove the bundle line ("10 shelf modules + 1 camera") when cameras are off. In the PDF, replace "YOUR INVESTMENT EUR 125" with **"Price to be confirmed by Bloq.it"**.
- Why: Measured: the default price is a code constant (`biz.price` 125), contradicting `docs/PRODUCT.md`. A wrong price on a client PDF is a trust and legal risk.

### 3. Put the wow in the first view of the Design screen (effort M, impact H; persona B, A)
- Change: on arrival at Design, run a 3-second automatic animation: parcels shown on the floor fall or slide onto the shelves, then stop. Add a prominent primary button **"Move the parcels"** under the photo. Rename **"Show before"** to **"Before / After"** as a two-part switch. Make **"Move around"** a visible secondary button with a short label: **"Walk around"**.
- Why: Judgment from the owner's vision. Measured: story is at the bottom of a 3000 px page; "Move around" is a 32 px button under the photo.

### 4. Move "Play the story" and a "Send" action to the top of the result (effort S, impact H; persona B)
- Change: result header: photo (after), then three buttons in one row: **"Play the story"**, **"Share quote"**, **"PDF"**. The KPIs come next. The detailed parts list goes into a closed section **"Parts list"** for ops.
- Why: Measured: the result is about 3000 px tall on iPhone with the story last. Judgment: the salesperson needs the wow and a quote within 10 seconds.

### 5. Add a photo check and a "messy photo" path (effort M, impact H; persona A)
- Change: after upload, show one short line: **"Can you see the floor and the back wall? If not, take the photo again from the door."** Add two buttons: **"Use this photo"** and **"Take another"**. When the floor corners are guessed (defaults used), label the Design screen **"Rough layout. Check that the shelves stand on the floor."** and show it as a neutral banner. Keep the brush tool on the roadmap, but until then add a plain **"Hide parcels in the Before picture"** option (turn off the synthetic parcels painted on the photo).
- Why: Measured: no check on any photo (all four runs show "none"). Judgment: the synthetic blocks on the closet photo look like glitches.

### 6. Fix validation and say how to fix it (effort S, impact M; persona A, C)
- Change: width or depth under 0.5 m or over 15 m: disable the button and show **"Enter a size between 0.5 and 15 m."** Crossed dots: **"The dots cross. Drag them back so 1 and 2 are far, 3 and 4 are near."** Conflicts at approval: show **"2 shelves overlap. Fix them or approve anyway."** with two buttons, **"Show me"** and **"Approve anyway"**. (The 0.5 and 15 m limits are my placeholders: confirm with André Lima's configurator rules.)
- Why: Measured in section 2.6.

### 7. Save the project and drop the fake sign-in from the demo path (effort M, impact M; persona B)
- Change: remove the sign-in screen from the demo path: a **"Try the demo room"** button on the first screen. Keep a small **"Sign in"** link for later. Restore the last project on reload and show **"Continue my last design"** on the first screen.
- Why: Measured: reload returns to sign-in and loses the screen. Every run spends one action and about 0.3 s on a screen that checks nothing. Saved projects overlap with a roadmap item, but the sign-in removal does not.

### 8. Fix the phone layout of Design and Floor (effort M, impact M; persona A)
- Change: make the photo stage at least 55% of the screen height; move **"Add a photo"**, **"Walk around"**, **"Before / After"** into one row of equal 44 px buttons below the photo (no overlap); raise the step pills and nudge buttons to 44 px; put the main button in a sticky bottom bar so it never sits below the fold.
- Why: Measured: overlaps of 3 controls, 13 of 14 controls under 44 px on Design, 11 of 12 on Floor.

### 9. Plain words in the result and quote (effort S, impact M; persona A, C)
- Change examples. "Electronic divider with guide light" becomes **"Light dividers"**. "Shelf frontage" becomes **"Shelf width in total"**. "Linear shelf length" becomes **"Shelf length in total"**. "Space to stand 1200 mm" becomes **"Walking space in front: 1.2 m"**. "Three ideas for this floor" becomes **"Three layouts to compare"**; "Essential / Balanced / Maximum" becomes **"Back wall / All walls / Most shelves"**. "No: drop-off box in the layout" becomes **"Drop-off box: not included"**. "Approve and see my result" becomes **"See my result"**, and remove the "0 / 7 shelves approved" tile unless approval is needed. "Slots" and "parcel slots" are merged into **"parcel spaces"** (confirm term with the owner).
- Why: Judgment. Plain-language rule from `CLAUDE.md`.

### 10. Contrast and accessible names (effort S, impact L; persona all)
- Change: lift the grey caption colour so the lowest ratio is 4.5:1 or more (current 4.03 and 4.3). Make the step buttons at least 44 px tall. Add a text alternative for the design canvas: **"7 shelves along the back wall. Select a shelf with the list below."** Add a list of shelves as buttons, which also helps phone users who cannot hit a small shelf.
- Why: Measured contrast failures in section 2.3; Judgment on canvas-only interaction.

---

## 6. Recommended order, next three sprints (judgment)

**Sprint 1: Trust and the first minute.** Items 2 (price), 6 (validation), 10 (contrast), 1 (floor step), 7 (remove the fake sign-in from the demo path). Goal: nothing wrong can reach a client PDF, and the floor step cannot be skipped by accident. Cheap items first, then the floor step.

**Sprint 2: Wow and phone layout.** Items 3 (parcels move on arrival), 4 (story and share at the top), 8 (phone layout). Goal: a salesperson can show the impressive part within 10 seconds, on an iPhone.

**Sprint 3: Real photos.** Items 5 (photo check and messy path) and 9 (plain words). Then connect to the roadmap: brush tool, saved projects, shareable quote link. Re-run `npm run test:ux`, compare with section 2, and test with 5 real shop owners and 3 Bloq.it salespeople (the research this review cannot replace).

---

## 7. Five questions the owner must answer

1. **Who is the first real user: the shop owner alone, or the salesperson with the owner next to them?** The answer decides whether the quote and the PDF come first (salesperson) or the picture and one number (owner). Today one screen serves both.
2. **What is the first real price, and who confirms it?** Until then, should every price line be hidden, or shown as a range that product and sales have approved?
3. **Is a wrong-looking result acceptable in a demo, or must the app refuse a photo that does not show a floor?** This sets how strict items 1 and 5 should be.
4. **Which number does a shop owner care about most?** Capacity, income a month, or time saved? The result page now shows four equally. (Open question in `docs/PRODUCT.md`: not tested with owners.)
5. **Orange: #EA580C (app) or #EF4A23 (brand system), and are orange primary buttons a product exception?** Today two oranges and white main buttons are on the same screen. Decision 1 and 2 in `docs/DESIGN.md` remain open.

---

## 8. How to re-run

```
CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:ux
```

- Writes `tests/ux/results.json` and screenshots to `docs/ux-evidence/`. Needs `pdftotext` for the PDF text check.
- The real closet photo is read from `CLOSET_PHOTO` or a scratchpad path. If it is missing, those runs are skipped. The photo is not stored in the repo.
- The run does not fail on UX findings. It is not part of `npm test`.
- Screenshot names: `iphone-<flow>-<screen>.jpg` and `desk-<flow>-<screen>.jpg`. The result screens use a tall window to capture the whole page. The other screens show the viewport only, because the app scrolls inside its own panels.
