# AR mode (v0, 16 Dec 2026)

Page: `app/ar/index.html` + `app/ar/ar.js`. Own page, not part of the one-file photo app.

## Flow
Scan the floor -> **Here** (place) -> turn, add or remove modules, **Move** -> **Move the parcels** (animation, floor to shelf) -> **Bloq.X it** (LED wave) -> **Get quote** (summary).

## Where it runs
| Device | What you get |
|---|---|
| Android, Chrome, https page | Real AR (WebXR): floor hit-test, shelf stays in place as you walk, anchors when the phone supports them. |
| iPhone, any browser | 3D preview only (drag to orbit, pinch to zoom). iPhone Safari has no WebXR. For the photo planner use `index.html`. |
| Desktop | 3D preview. |

WebXR needs a secure page: https, or `localhost`.

## What is real and what is illustration
- Shelf size, 6 levels, 5 dividers per module, shelf heights: from the Shop configurator (docs/TECH.md).
- Parcels, 80% fill, shelf colours, the header sign and LED colours: illustration or demo value.
- Logo: the supplied Bloq.X icon (`app/icons/icon-512.png`, scaled from 128 px, soft). The new logo V4.1-D is not approved yet.
- Price in the quote: EUR 125 per bundle of 10 modules + 1 camera is an open assumption.
- **"Bloq.X it" does not erase real parcels.** It lights the shelf. Real erasing needs a computer-vision model (see Next).

## Not tested on a device
Headless tests cover the preview flow (`npm run test:ar`). WebXR code paths (hit-test, anchors, dom-overlay) were written to the spec and have NOT been run on a phone. First job: test on an Android phone and report what happens.

## Next
1. Test on Android. Fix what breaks.
2. iPhone AR: either USDZ Quick Look (place and walk around, no custom buttons) or a native app (full flow, needs Apple Developer account and TestFlight).
3. Erase real parcels: photo step with a segmentation + inpainting model on a server. Not possible live in Chrome (no clean camera frames). Needs a decision on cost and hosting.
4. Real .glb models from Andre Lima instead of drawn boxes.
5. Light estimation so the shelf matches the room light.
6. Button colour: set `--action` in `app/ar/index.html` once Gilad names the colour.

## iPhone AR with Apple Quick Look (added 17 Dec 2026)
- iPhone browsers (Safari and Chrome) have no WebXR. Apple's way is Quick Look with a USDZ file.
- The planner's Result page has "View in your room": it turns the designed layout into a USDZ file in the browser (three.js USDZExporter, vendored) and opens Quick Look. Real size, anchored on the floor.
- "Download 3D file" saves the same .usdz. On iPhone, open it from Files to see it in AR. Use this when Quick Look does not open from inside the Claude artifact frame.
- The AR page (`app/ar/`) shows "View in your room (iPhone)" when Quick Look is available.
- Quick Look shows the model only: no app buttons, no parcel animation, no "Bloq.X it".
- Test: `npm run test:usdz` checks the file is a valid USDZ with model.usda first, parts, textures and floor anchoring. Not yet opened on a real iPhone.

## Test link for phones (GitHub Pages)
- `.github/workflows/pages.yml` publishes `app/` when started by hand (Actions > Publish test link > Run workflow).
- First enable Pages: repo Settings > Pages > Source: GitHub Actions. Pages from a private repo needs a paid GitHub plan. Anyone with the link can open the page.
