// UX walk-through. Run: npm run test:ux   (needs CHROMIUM_PATH or a Playwright chromium)
// Walks three personas, counts actions and screens, times each screen (CPU x1 and x4),
// measures controls, words and contrast, probes stuck points, takes screenshots into docs/ux-evidence/.
// Writes tests/ux/results.json. Measures only. It does not fail on UX findings.
const { chromium, devices } = require("playwright");
const fs = require("fs"), path = require("path");
const { serve, measure, screenOf, raf2, dragDots, EVID } = require("./lib");
const ROOM = path.join(__dirname, "..", "room.jpg");
const CLOSET = process.env.CLOSET_PHOTO || "/tmp/claude-0/s/753895193591/scratchpad/closet.jpg";
const PORT = 8830;
const GOOD_ROOM = [[.25, .69], [.75, .69], [1.0, 1.0], [0, 1.0]];
const GOOD_CLOSET = [[.12, .62], [.88, .62], [1.0, 1.0], [0, 1.0]]; // plausible, not verified: the real floor corners are unknown
const ARGS = ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
fs.mkdirSync(EVID, { recursive: true });

const FLOWS = [
  { id: "A-closet-default", persona: "A shop owner (first time)", dev: "iphone", photo: CLOSET, mode: "default", shots: ["sign-in", "photo", "floor", "design", "result"] },
  { id: "A-closet-guided", persona: "A shop owner (first time)", dev: "iphone", photo: CLOSET, mode: "guided", pts: GOOD_CLOSET, W: "3", D: "2", shots: ["floor", "design", "result"] },
  { id: "A-room-default", persona: "A shop owner (first time)", dev: "iphone", photo: ROOM, mode: "default", shots: ["floor", "design"] },
  { id: "A-room-guided", persona: "A shop owner (first time)", dev: "iphone", photo: ROOM, mode: "guided", pts: GOOD_ROOM, W: "3.5", D: "2.5", shots: ["design", "result"] },
  { id: "B-demo", persona: "B Bloq.it salesperson", dev: "desktop", mode: "demo", extras: true, shots: ["sign-in", "photo", "floor", "design", "result"] },
  { id: "C-demo", persona: "C ops reviewer", dev: "desktop", mode: "demo", review: true, shots: [] },
  { id: "D-closet-desktop", persona: "(extra) closet on laptop", dev: "desktop", photo: CLOSET, mode: "default", shots: ["design"] }
];

async function waitFor(t, page, fn, arg, ms) { try { await page.waitForFunction(fn, arg, { timeout: ms || 30000, polling: "raf" }); } catch (e) { return -1; } await raf2(page); return Date.now() - t; }

async function runFlow(browser, f, cpu) {
  const base = f.dev === "iphone" ? { ...devices["iPhone 14"], deviceScaleFactor: 1 } : { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 };
  const ctx = await browser.newContext({ ...base, acceptDownloads: true });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page); if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  const errs = []; page.on("pageerror", e => errs.push(e.message)); page.on("console", m => { if (m.type() === "error") errs.push("console: " + m.text().slice(0, 120)); });
  const u404 = new Set(); page.on("response", r => { if (r.status() === 404) u404.add(r.url().replace(/^https?:\/\/[^/]+/, "")); });
  const touch = f.dev === "iphone";
  const act = { taps: 0, drags: 0, typed: 0, files: 0 };
  const tap = async s => { act.taps++; touch ? await page.tap(s) : await page.click(s); };
  const shotOK = cpu === 1;
  const R = { flow: f.id, persona: f.persona, device: f.dev, cpu, screens: [], timings: {}, actions: act, notes: [] };
  const seen = [];
  const snap = async (name, measureToo) => {
    const s = await screenOf(page); if (!seen.includes(s) && !/\?/.test(s)) seen.push(s);
    if (shotOK && f.shots.includes(name) && name === "result") { // the page scrolls inside a container, so make the window tall enough
      const vp = page.viewportSize(); const h = Math.min(3600, await page.evaluate(() => document.getElementById("sReport").scrollHeight + 70)); await page.setViewportSize({ width: vp.width, height: Math.max(vp.height, h) }); await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(EVID, (f.dev === "iphone" ? "iphone" : "desk") + "-" + f.id + "-" + name + ".jpg"), type: "jpeg", quality: 55 }); await page.setViewportSize(vp); await page.waitForTimeout(200);
    } else if (shotOK && f.shots.includes(name)) await page.screenshot({ path: path.join(EVID, (f.dev === "iphone" ? "iphone" : "desk") + "-" + f.id + "-" + name + ".jpg"), type: "jpeg", quality: 55, fullPage: true });
    if (measureToo && shotOK) { const m = await measure(page); m.screen = name; R.screens.push(m); }
  };
  await page.goto("http://localhost:" + PORT + "/index.html"); await page.waitForTimeout(1200);
  await snap("sign-in", true);
  R.firstPaintToSignIn = true;
  // sign in
  let t = Date.now(); await tap("#signIn"); R.timings.signIn_to_photo = await waitFor(t, page, () => document.getElementById("sWelcome").classList.contains("on"));
  await snap("photo", true);
  // photo -> floor
  t = Date.now();
  if (f.mode === "demo") { await tap("#wDemo"); }
  else { act.files++; await page.setInputFiles("#fPhoto", f.photo); }
  R.timings.photo_to_floor = await waitFor(t, page, () => !!document.getElementById("fNext") && window.__sv && window.__sv.P().photo, null, 40000);
  await page.waitForTimeout(500);
  R.floorDefault = await page.evaluate(() => ({ camOK: window.__sv.camOK(), nextDisabled: document.getElementById("fNext").disabled, W: document.getElementById("fW").value, D: document.getElementById("fD").value }));
  await snap("floor", true);
  if (f.mode === "guided") {
    await dragDots(page, f.pts); act.drags += 4;
    await page.fill("#fW", f.W); await page.fill("#fD", f.D); act.typed += 2; await page.waitForTimeout(400);
  }
  R.floorFinal = await page.evaluate(() => ({ camOK: window.__sv.camOK(), nextDisabled: document.getElementById("fNext").disabled }));
  // floor -> design  (first value: shelves visible on the photo)
  t = Date.now(); await tap("#fNext");
  R.timings.floor_to_design = await waitFor(t, page, () => !!document.getElementById("dNext") && window.__sv.P().items.length > 0, null, 40000);
  await page.waitForTimeout(500);
  R.actionsToFirstValue = { ...act, total: act.taps + act.drags + act.typed + act.files }; R.screensToFirstValue = seen.length + 1;
  R.layout = await page.evaluate(() => { const P = window.__sv.P(); const m = P.items.filter(i => !/ENTR|COUNTER|PILLAR/.test(i.type)); return { shelves: m.length, items: P.items.length, conflicts: Object.keys(window.__sv.flags()).length, option: P.option }; });
  await snap("design", true);
  if (f.mode !== "demo" || f.extras) { // 3D walk-around exists on design
    R.notes.push("design buttons: " + await page.evaluate(() => [...document.querySelectorAll("#stage ~ * button, #views button, #m3, #ba")].filter(b => b.offsetParent).map(b => b.innerText.trim()).join(" / ").slice(0, 200)));
  }
  // design -> result
  t = Date.now(); await tap("#dNext");
  R.timings.design_to_result = await waitFor(t, page, () => { const t = document.querySelector("#rep .tiles"); return !!t && t.offsetParent !== null && /parcels on the shelves/.test(t.innerText) && !/Building your result/.test(document.getElementById("rep").innerText); }, null, 60000);
  R.actionsToResult = { ...act, total: act.taps + act.drags + act.typed + act.files }; R.screensToResult = seen.length + 1;
  await page.waitForTimeout(600);
  await snap("result", true);
  R.result = await page.evaluate(() => ({ text: document.getElementById("rep").innerText.replace(/\n+/g, " | "), tiles: document.querySelector("#rep .tiles").innerText.replace(/\n+/g, " | "), marked: (document.getElementById("rep").innerText.match(/estimate|demo value|indicative|illustrative|to measure|placeholder/gi) || []).length }));
  R.stepsTotal = { taps: act.taps, files: act.files, drags: act.drags, typed: act.typed, total: act.taps + act.drags + act.typed + act.files, screensIncludingSignIn: seen.length };

  if (f.extras) { // persona B: PDF, quote button, story
    t = Date.now(); const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }).catch(() => null), tap("#rPdf")]);
    R.pdf = { downloaded: !!dl, ms: Date.now() - t };
    t = Date.now(); await tap("#rQuote"); await page.waitForTimeout(200); R.orderOnlineMsg = await page.textContent("#rMsg");
    R.timings.result_to_story = -1; t = Date.now(); await tap("#rStory");
    R.timings.result_to_story = await waitFor(t, page, () => !!window.__sv.story(), null, 20000);
    await page.evaluate(() => window.__sv.setT(14)); await page.waitForTimeout(700);
    if (shotOK) await page.screenshot({ path: path.join(EVID, "desk-" + f.id + "-story.jpg"), type: "jpeg", quality: 55 });
    R.actionsB = { totalWithPdfQuoteStory: act.taps + act.drags + act.typed + act.files };
  }
  if (f.review) { // persona C: numbers, PDF text, consistency
    const q = R.result.text;
    const num = re => { const m = q.match(re); return m ? +m[1] : null; };
    const c = { capacityTile: num(/CAPACITY \| (\d+)/i), slotsQuote: num(/\bSlots\s+(\d+)/), shelves: num(/\bShelves\s+(\d+)/), dividers: num(/divider with guide light\s*\|?\s*(\d+)/i), essential: num(/Essential \| (\d+)/), balanced: num(/Balanced \| (\d+)/), maximum: num(/Maximum \| (\d+)/) };
    c.slotsEqualsDividersPlusShelves = c.dividers != null && c.shelves != null ? (c.slotsQuote === c.dividers + c.shelves) : null;
    c.tileEqualsQuote = c.capacityTile === c.slotsQuote;
    R.consistency = c;
    R.shownPrice = (q.match(/Price per bundle[^|]*\|?\s*[^|]*/i) || [""])[0] + " ; " + (q.match(/Total indicative[^|]*\|?\s*[^|]*/i) || [""])[0];
    await page.evaluate(() => { document.querySelectorAll("details").forEach(d => d.open = true); });
    R.howWeGot = await page.evaluate(() => { const d = [...document.querySelectorAll("#rep details")].map(x => x.innerText.replace(/\n+/g, " | ")).join(" || "); return d.slice(0, 1500); });
    const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 20000 }).catch(() => null), tap("#rPdf")]);
    if (dl) { const p = path.join(require("os").tmpdir(), "ux-" + Date.now() + ".pdf"); await dl.saveAs(p); R.pdf = { bytes: fs.statSync(p).size, name: dl.suggestedFilename() };
      try { R.pdf.text = require("child_process").execFileSync("pdftotext", ["-layout", p, "-"], { encoding: "utf8" }).replace(/\s+/g, " ").slice(0, 3500); R.pdf.pages = +(require("child_process").execFileSync("pdfinfo", [p], { encoding: "utf8" }).match(/Pages:\s+(\d+)/) || [0, 0])[1]; } catch (e) { R.pdf.note = "pdftotext not available"; }
      fs.unlinkSync(p); } else R.pdf = { downloaded: false };
  }
  R.errors = errs.filter(e => !/404/.test(e)).slice(0, 5); R.http404 = [...u404];
  await ctx.close(); return R;
}

// Stuck-point probes (iPhone, unthrottled). Each returns what a first-time user would see.
async function probes(browser) {
  const out = {};
  const mk = async () => { const ctx = await browser.newContext({ ...devices["iPhone 14"], deviceScaleFactor: 1 }); const p = await ctx.newPage(); await p.goto("http://localhost:" + PORT + "/index.html"); await p.waitForTimeout(1000); return { ctx, p }; };
  const txt = p => p.evaluate(() => document.body.innerText.replace(/\n+/g, " | "));
  // 1. header steps before sign-in
  { const { ctx, p } = await mk(); await p.evaluate(() => document.querySelector('#steps [data-go="report"]').click()); await p.waitForTimeout(300);
    out.stepsBeforeSignIn = { screenAfterClickingResult: await screenOf(p), stepButtonsVisible: await p.evaluate(() => !!document.querySelector("#steps").offsetParent), explanation: "none shown" };
    // 2. invalid file
    await p.tap("#signIn"); await p.waitForTimeout(300);
    fs.writeFileSync(path.join(require("os").tmpdir(), "x.txt"), "hello");
    await p.setInputFiles("#fPhoto", path.join(require("os").tmpdir(), "x.txt")); await p.waitForTimeout(1200);
    out.wrongFile = { screen: await screenOf(p), message: await p.evaluate(() => { const e = document.getElementById("wMsg"); return e && e.style.display !== "none" ? e.innerText : "(no message)"; }) };
    // 3. nav to later steps with no photo
    await p.evaluate(() => document.querySelector('#steps [data-go="design"]').click()); await p.waitForTimeout(300);
    out.designBeforePhoto = { screen: await screenOf(p) };
    await ctx.close(); }
  // 4. floor: bad width, crossed dots, then design with conflicts, reload, back button
  { const { ctx, p } = await mk(); await p.tap("#signIn"); await p.setInputFiles("#fPhoto", ROOM); await p.waitForTimeout(1500);
    const before = await txt(p);
    await p.fill("#fW", "0"); await p.waitForTimeout(400);
    out.floorWidth0 = { nextDisabled: await p.evaluate(() => document.getElementById("fNext").disabled), newTextVsBefore: (await txt(p)) === before ? "no new text" : "text changed" };
    await p.fill("#fW", "40"); await p.waitForTimeout(400);
    out.floorWidth40 = { nextDisabled: await p.evaluate(() => document.getElementById("fNext").disabled), camOK: await p.evaluate(() => window.__sv.camOK()), warning: "see text sample" };
    await p.fill("#fW", "3.5");
    // cross the dots: drag dot 1 onto dot 3
    const g = await p.evaluate(() => { const r = n => { const c = document.querySelector('[data-h="' + n + '"] circle').getBoundingClientRect(); return [c.left + c.width / 2, c.top + c.height / 2]; }; return [r(0), r(2)]; });
    await p.mouse.move(g[0][0], g[0][1]); await p.mouse.down(); await p.mouse.move(g[1][0], g[1][1], { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(500);
    const t2 = await txt(p);
    out.floorCrossedDots = { nextDisabled: await p.evaluate(() => document.getElementById("fNext").disabled), camOK: await p.evaluate(() => window.__sv.camOK()), textHasProblemHint: /try|cannot|can't|check|wrong|problem|not/i.test(t2.replace(before, "")), screenshotKey: "iphone-probe-floor-crossed" };
    await p.screenshot({ path: path.join(EVID, "iphone-probe-floor-crossed.jpg"), type: "jpeg", quality: 55, fullPage: true });
    // reset dots by re-upload
    await p.setInputFiles("#fPhoto", ROOM).catch(() => {}); await p.waitForTimeout(800);
    await ctx.close(); }
  { const { ctx, p } = await mk(); await p.tap("#signIn"); await p.setInputFiles("#fPhoto", ROOM); await p.waitForTimeout(1500);
    await dragDots(p, GOOD_ROOM); await p.fill("#fW", "3.5"); await p.fill("#fD", "2.5"); await p.tap("#fNext"); await p.waitForTimeout(1200);
    // conflict: copy a shelf (duplicates on top)
    const id0 = await p.evaluate(() => window.__sv.P().items.filter(i => !/ENTR|COUNTER|PILLAR/.test(i.type))[0].id);
    await p.evaluate(i => window.__sv.select(i), id0); await p.waitForTimeout(200); await p.tap("#bDup"); await p.waitForTimeout(400);
    const t3 = await txt(p);
    out.designConflict = { conflicts: await p.evaluate(() => Object.keys(window.__sv.flags()).length), approveDisabled: await p.evaluate(() => document.getElementById("dNext").disabled), messageSeen: (t3.match(/[^|]*(overlap|blocks|no room|outside|entrance)[^|]*/i) || ["(none)"])[0].trim() };
    await p.screenshot({ path: path.join(EVID, "iphone-probe-design-conflict.jpg"), type: "jpeg", quality: 55, fullPage: true });
    // approve with conflict
    await p.tap("#dNext"); await p.waitForTimeout(2500); out.designConflict.screenAfterApprove = await screenOf(p);
    // reload and back button
    out.historyLength = await p.evaluate(() => history.length);
    await p.reload(); await p.waitForTimeout(1200);
    out.afterReload = { screen: await screenOf(p), resumeButtonVisible: await p.evaluate(() => { const b = document.getElementById("wResume"); return !!(b && b.offsetParent); }) };
    await ctx.close(); }
  // 5. sign-in screen weight, install
  return out;
}

async function arPage(browser) {
  const R = {};
  for (const dev of ["iphone", "desktop"]) {
    const base = dev === "iphone" ? { ...devices["iPhone 14"], deviceScaleFactor: 1 } : { viewport: { width: 1440, height: 860 }, deviceScaleFactor: 1 };
    const ctx = await browser.newContext(base); const p = await ctx.newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message));
    const t = Date.now(); await p.goto("http://localhost:" + PORT + "/ar/index.html"); await p.waitForTimeout(3500);
    await p.screenshot({ path: path.join(EVID, (dev === "iphone" ? "iphone" : "desk") + "-ar.jpg"), type: "jpeg", quality: 55 });
    const m = await measure(p); m.canvas = await p.evaluate(() => !!document.querySelector("canvas")); m.errors = errs.slice(0, 3); R[dev] = m; await ctx.close();
  }
  return R;
}

(async () => {
  const srv = await serve(PORT);
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ARGS });
  const out = { generated: new Date().toISOString(), runs: [], probes: null, ar: null };
  for (const cpu of [1, 4]) for (const f of FLOWS) {
    if (f.photo && !fs.existsSync(f.photo)) { console.log("skip " + f.id + " (photo missing)"); continue; }
    process.stdout.write(f.id + " cpu x" + cpu + " ... ");
    try { const r = await runFlow(browser, f, cpu); out.runs.push(r); console.log("ok " + JSON.stringify(r.timings)); } catch (e) { console.log("ERR " + e.message.slice(0, 120)); out.runs.push({ flow: f.id, cpu, error: e.message }); }
  }
  try { out.probes = await probes(browser); } catch (e) { out.probes = { error: e.message }; }
  try { out.ar = await arPage(browser); } catch (e) { out.ar = { error: e.message }; }
  fs.writeFileSync(path.join(__dirname, "results.json"), JSON.stringify(out, null, 1));
  await browser.close(); srv.close();
  console.log("Wrote tests/ux/results.json and screenshots in docs/ux-evidence/");
})().catch(e => { console.error("FAIL", e); process.exit(1); });
