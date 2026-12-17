# QA report: Bloq.X Shop View (web app + AR preview)

Tested: app code at commit `6801644` (identical to `3282c3e` for `app/`), branch `claude/ar-v0`. Another session changed `app/` in the working tree while I was testing, so the suite ran against a frozen copy of the committed app (`QA_APP=<dir>`).
Browser: Playwright Chromium, software GL (swiftshader), emulated iPhone 14, Pixel 7, desktop 1440x860, 320x568, iPhone 14 landscape.
Method: 198 automated checks in 9 suites, each run twice. A failure counts only if it failed in both passes. Result: **150 pass, 48 fail (all 48 reproduced twice), 0 flaky.** The 48 failing checks collapse into the 22 bugs below.
Run it: `CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:qa` (about 20 min; `PASSES=1` for one pass). It is not part of `npm test`.

## Summary

| ID | Sev | Area | One line |
|---|---|---|---|
| QA-01 | P0 | Persistence | A failed save (storage full) deletes the earlier saved design, silently. "Continue my last design" disappears. |
| QA-02 | P1 | Floor | No upper limit on floor size. 350 (cm typed as m) freezes Build >12 s; 1e9 freezes the page (crashed the tab once). |
| QA-03 | P1 | Floor | Width/depth of 0, negative, 0.5, empty or text is silently ignored. The box shows the bad value; the layout uses the old one. |
| QA-04 | P1 | PDF | Shop names in Hebrew, CJK or emoji print as garbage in the PDF. |
| QA-05 | P2 | Persistence | Saved data includes three copies of result images (1.1 MB grows to 3.3 MB after one edit on the result page). |
| QA-06 | P2 | Design | The "N shelves are in a bad place" line stays "Every shelf can be reached" after a nudge makes shelves overlap. |
| QA-07 | P2 | Design/Result | Deleting every shelf and tapping Approve gives a result and PDF with zeros and no warning. |
| QA-08 | P2 | Result | Estimate inputs have no upper limits (80% in use can be 1000%, 400 open days). Rejected values stay in the box. |
| QA-09 | P2 | Persistence | An unreadable save leaves a "Continue" button that does nothing and says nothing. |
| QA-10 | P2 | Multi-photo | A view whose floor cannot be calibrated is dropped from the result with no message. |
| QA-11 | P2 | Accessibility | Floor dots, photo thumbnails and wall toggles are not keyboard or screen-reader usable. Three hidden file inputs are tab stops with no focus ring. |
| QA-12 | P2 | Layout | At 320 px wide the page is 28 px too wide. The "Result" step button is cut off. |
| QA-13 | P2 | Layout | On the design screen "Add a photo", "Move around" and "Show before" overlap (iPhone 14, Pixel 7, 320 px, landscape). |
| QA-14 | P2 | Layout | iPhone landscape: the design preview is about 90 px tall and the sticky "Approve" bar covers the shelf controls. |
| QA-15 | P2 | Touch | Step buttons are 32 px high; many other controls are under 44 px. |
| QA-16 | P2 | Design | Copy x30 puts 27 shelves outside the floor. |
| QA-17 | P3 | Design | "Remove" works on an approved (locked) shelf. |
| QA-18 | P3 | Photo | A 10x10 px photo is accepted with no warning. |
| QA-19 | P3 | Photo | Dropping a PDF on the photo area does nothing and says nothing. |
| QA-20 | P3 | Photo | A transparent PNG becomes a black photo. |
| QA-21 | P3 | Console | Five 404s for the .glb models on every load (known, documented). |
| QA-22 | P3 | AR | The "Use the photo planner" link on the AR start screen is 16 px tall. |

Counts: P0 1, P1 3, P2 12, P3 6.

## Details

Evidence files are in `docs/qa-evidence/`. Check ids in brackets are the automated checks (`tests/qa/*.test.js`, results in `tests/qa/out/*.json`).

### QA-01 P0. Failed save deletes the previous save
- Steps: build a design to the Design screen (saves 40 KB). Fill localStorage so the next write fails. Nudge a shelf. Reload. Open the welcome screen.
- Expected: the old save stays, or the user is told the design is not saved.
- Actual: `save()` catches the error and calls `removeItem`. The key is gone (40122 bytes before, -1 after). "Continue my last design" is hidden. No message (the tip says "Shelves overlap"). [PS-07b, PS-07c, PS-07d] Evidence: `PS-07d.png`.
- How it can happen for real: three closet-size photos use 1.1 MB. After one edit on the result page the save is 3.3 MB of a ~5 MB quota (QA-05). Larger photos pass the limit.
- Fix: on a failed write keep the old key and show "Could not save: storage is full"; do not store derived images.

### QA-02 P1. Floor size has no upper limit
- Steps: photo, 4 dots, set Width 350 and Depth 250, tap "Build my layout".
- Expected: a limit or a warning. Actual: no layout after 12 s (test timeout; 0 items). Width 1e9: the page froze for more than 8 s in both passes; in a manual probe the tab crashed ("Target crashed", 38 s). Width 999999 took 11 s and made 2000 shelves; 1000 took 9 s; 200 took 3 s (333 shelves). [FL-02-350, FL-03] Evidence: `FL-02-350.png`.
- Note: the crash was seen once in a manual probe, not in the repeated suite. The freeze was reproduced twice.
- Fix: `max` (for example 30 m) on `fW`/`fD`, enforced in the input handler.

### QA-03 P1. Invalid width/depth is silently ignored
- Steps: floor step, type 0, -3, 0.5, empty or text in Width or Depth.
- Expected: an error, or the box returns to the used value. Actual: the box shows the bad value, `P.W` stays at the old value, Build stays enabled and builds for the old size. No message. 10 of 10 variants fail in both passes. [FL-01-*]
- Fix: show a message and disable Build while the value is invalid, or reset the box on blur.

### QA-04 P1. Non-Latin shop names garble the PDF
- Steps: enter the shop name "חנות שלום" (or "Shop 😀 店"), go to the result, tap "Generate the report (PDF)".
- Expected: readable name. Actual: the PDF title reads like "×àÕê éÜÕÕ" (jsPDF built-in Helvetica). The on-screen result is correct. Latin accents (Café São João) are fine. [RS-04-hebrew, RS-04-emoji-cjk] Evidence: `RS-04-hebrew-1.png`, `RS-04-emoji-cjk-1.png`.
- Fix: embed a Unicode font (with RTL handling), or warn that the name will not print.

### QA-05 P2. Save contains result images
- Steps: three real photos, open the result, change one estimate. Actual: the save has `_snaps`, `_snapsKeep`, `_before` and grows from 1,113,045 to 3,337,330 characters. [PS-08b]
- Fix: strip keys starting with `_` in `save()`.

### QA-06 P2. Red-shelf message is stale
- Steps: Design, select shelf 2, tap Left 12 times so it overlaps shelf 1.
- Expected: "2 shelves are in a bad place". Actual: 2 are flagged red but the panel still says "Every shelf can be reached" (nudge does not call `panel()`). [DS-04b] Evidence: `DS-04b.png`.

### QA-07 P2. Empty layout gives an empty result
- Steps: remove all shelves, tap "Approve and see my result". Actual: result page with Capacity 0, quote and PDF with zeros, no warning. [DS-11b, RS-05] Evidence: `DS-11b.png`.

### QA-08 P2. Estimate inputs are unbounded
- Steps: result page, "How we got these numbers". Slots in use 1000 is accepted (throughput 1,020 parcels a day on 204 slots). Open days 400 accepted. Days a parcel waits 0 is stored and shows 1,632 a day (silently treated as 0.1). Slots in use -5 is rejected but stays in the box (box -5, used 80). [RS-08, RS-08b, RS-08c, RS-08d]

### QA-09 P2. Dead "Continue" button
- Steps: put a save with a broken photo data URL and 1 dot into storage, reload, tap Continue. Actual: nothing happens, no message, Continue stays. [PS-06b] Evidence: `PS-06b.png`.
- Fix: validate the save (4 points, decodable photo) in `load()`; on image error show a message and clear it.

### QA-10 P2. Unusable view silently dropped
- Steps: two photos; make the second view's dots collinear; go to the result. Actual: 2 images (1 before + 1 after), expected 3, no message. [MV-06]

### QA-11 P2. Keyboard and screen reader
- Floor dots: no tabindex, role or label. Photo thumbnails are `<img onclick>`. Wall buttons have no `aria-pressed`. Tabbing the welcome screen reaches three invisible file inputs (`fPhoto`, `fView`, `fLogo`) with no focus ring. [FL-09, MV-04, FL-07, RV-KB1] The dot drag is the only way to mark the floor.
- Passed: Enter or Space on the drop zone opens the file chooser (manual probe).

### QA-12 P2. 320 px overflow
- 320x568: document is 348 px wide on every screen (+28 px). "Result" button spans x 280..343. [RV-Smallphone320x568-overflow, -clipped] Evidence: `RV-Smallphone320x568-welcome.png`.

### QA-13 P2. Floating buttons overlap
- Design screen: "Add a photo" and "Move around" overlap by 27x42 px on iPhone 14; "Show before" and "Move around" overlap by about 7 px on Pixel 7, 320 px and landscape. [RV-*-overlap] Evidence: `RV-iPhone14-design.png`, `RV-Smallphone320x568-design.png`.

### QA-14 P2. Landscape phone
- iPhone 14 landscape (750x340 css): the photo preview is about 90 px tall; the control bar and the sticky "See my result" bar fill the screen and cover the Dividers, Copy and Remove rows. At 320x568 the sticky bar also covers the lower control rows. [RV-iPhone14landscape-overlap] Evidence: `RV-iPhone14landscape-design.png`.

### QA-15 P2. Touch targets
- Step buttons (Photo, Floor, Design, Result) are 32 px high; 35 distinct control types are under 44 px on the phone viewports (inputs 40 px, "Add logo" 40 px, others). [RV-*-touch] The size list for each screen is in `tests/qa/out/responsive.1.json`. Note: the audit also lists controls under the sign-in screen, so use the step buttons as the sure example.

### QA-16 P2. Copy leaves the floor
- Select a shelf, tap Copy 30 times. 27 copies have their centre outside the 3.5 x 2.5 m floor; 33 shelves are red. No error. [DS-07b] Evidence: `DS-07b.png`.
- Fix: place the copy at the next free spot or stop when there is no room.

### QA-17 P3. Remove on a locked shelf
- An approved shelf disables Left/Right/Turn/Size/Dividers/Copy but not Remove. Possibly intended; confirm. [DS-08d]

### QA-18 to QA-22 P3
- QA-18: 10x10 PNG goes on to the floor step, no warning. [PH-02] `PH-02.png`.
- QA-19: dropping a PDF on the photo area: no message. [PH-11] `PH-11.png`.
- QA-20: a PNG with transparency gets a black background (pixel 0,0,0). [PH-12]
- QA-21: 5 requests for `/models/*.glb` return 404 on every load. Documented in `app/models/README.md`, listed so it is not a surprise. [PH-15c]
- QA-22: AR start screen link "Use the photo planner in..." is 185x16 px. [AR-02b]

## What I tested and found fine
- Photo: 8000x6000 JPEG (downscaled to 1600, opens in under 10 s), real messy closet photo, EXIF-rotated JPEG (orientation 6 shown upright), HEIC-named file (clear message), non-image file, corrupt JPEG (clear message, recovery with a good photo works), same file twice, video (frame picker, Use frame, Cancel, pick again), corrupt video (message, no move on), logo upload and bad logo.
- Floor: swapped, collinear, identical, far-outside and upside-down dots all give a message or a valid floor, and recover when moved back. A dot dragged far off the photo stays bounded. Walls all off builds a layout with no red shelves. 50 m and 35 m widths build in under 3 s. Steps buttons go back to Floor when the floor is invalid.
- Design: mouse drag moves and clamps to the floor. Nudge clamps at every edge, Down stops at 0, Up stops at 1.5 m. Overlap is flagged red. Every shelf type adds one item. Dividers +/- stop at limits. Turn and Size cycle. Approve locks the shelf; unlock works; locked shelves do not move by buttons or drag. The three ideas and the four aisle settings give layouts with no red shelves and the right slot counts. Hand layout survives an aisle change. Show before, Walk around, rapid toggling: no errors.
- Persistence: Continue after reload on Floor, Design (same shelves, positions and approvals) and Result; storage cleared mid-flow; corrupt JSON in storage; multi-photo (3 views max, switching, reload keeps views, result shows 1 before + 3 after).
- Result: tiles match the formulas in `docs/TECH.md`; quote totals (bundles, price, module rows); PDF is a valid 2-page file in under 5 s; PDF capacity, throughput, total and cover quantities match the screen; Copy summary; Order online says demo; shop name with HTML is shown as text (no script ran); story, Back to result, second play, rapid taps.
- Offline: service worker controls the page after one reload, shell cached, offline reload, the full flow and the PDF work offline, the AR page loads offline.
- AR preview (3D only): loads with no errors; 10 rapid taps and rapid Rotate/More/main taps give no errors; screens at 320 px, landscape and desktop have no overflow.
- No page errors or failed requests on any screen except the five known 404s.
- Performance (headless, software GL, so pessimistic): time to interactive 0.7 to 1.2 s unthrottled and about 0.7 to 1.1 s at 4x CPU throttle; story frames at 4x throttle: median 50 ms, p95 50 to 67 ms (about 20 fps); AR tap to preview mode about 1.3 s; Floor to first design frame 2.0 to 2.2 s (check "under 2 s" failed by a small margin; I do not count it as a bug).

## What I could not test
- Real WebXR (AR on a phone): headless Chromium has no AR session. Only the 3D preview was driven.
- Real GPU and real phone frame rates: all numbers use software rendering.
- Real iPhone Safari and Android Chrome behaviour: camera capture, HEIC from the camera roll, touch drag, install to home screen, iOS storage rules. I only used Chromium emulation.
- Real touch gestures (pinch in Walk around) beyond mouse and emulated taps.
- Other browsers (Firefox, desktop Safari).
- The `.glb` shelf models: not in the repo, so the drawn fallback shelves were tested.
- Screen reader output (VoiceOver, TalkBack): I checked attributes only.
- The "Order online" and sign-in flows are demos; nothing real to test.
- The uncommitted changes another session made to `app/` during my run were not tested.
