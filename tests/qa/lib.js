// Shared helpers for the QA suite. Not a test by itself.
const { chromium, devices } = require("playwright");
const fs = require("fs"), http = require("http"), path = require("path"), os = require("os");
const APP = process.env.QA_APP || path.join(__dirname, "..", "..", "app"); // QA_APP=<dir> tests a fixed copy of the app
const EVID = path.join(__dirname, "..", "..", "docs", "qa-evidence");
const TMP = path.join(os.tmpdir(), "bloqx-qa"); fs.mkdirSync(TMP, { recursive: true });
const ROOM = path.join(__dirname, "..", "room.jpg"), VIDEO = path.join(__dirname, "..", "room.webm");
const CLOSET = process.env.CLOSET_JPG || "/tmp/claude-0/s/753895193591/scratchpad/closet.jpg";
const MIME = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".glb": "model/gltf-binary", ".woff2": "font/woff2", ".css": "text/css" };
const ARGS = ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"];
const VIEWPORTS = {
  "iPhone 14": () => ({ ...devices["iPhone 14"] }),
  "Pixel 7": () => ({ ...devices["Pixel 7"] }),
  "Desktop 1440x860": () => ({ viewport: { width: 1440, height: 860 } }),
  "Small phone 320x568": () => ({ viewport: { width: 320, height: 568 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }),
  "iPhone 14 landscape": () => ({ ...devices["iPhone 14 landscape"] }),
};
let nextPort = 9200 + Math.floor(Math.random() * 500);
function serve() {
  const port = nextPort++;
  const srv = http.createServer((q, r) => {
    let f = path.join(APP, decodeURIComponent(q.url.split("?")[0])); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html");
    fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end("nf"); } else { r.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" }); r.end(d); } });
  });
  return new Promise(ok => srv.listen(port, () => ok({ srv, url: "http://localhost:" + port + "/", port })));
}
const launch = () => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ARGS });
// Suite context: collects checks. A check is { id, area, title, pass, detail }.
function suite(name) {
  const checks = [];
  return {
    name, checks,
    check(id, area, title, pass, detail) { checks.push({ id, area, title, pass: !!pass, detail: detail === undefined ? "" : String(detail).slice(0, 400) }); (pass ? console.log : console.log)("  " + (pass ? "PASS" : "FAIL") + " " + id + " " + title + (pass ? "" : "  -> " + String(detail).slice(0, 200))); },
    async guard(id, area, title, fn) { try { await fn(); } catch (e) { this.check(id, area, title + " (test threw)", false, "THREW: " + (e.message || e).split("\n")[0]); } },
  };
}
// A page that records console errors, page errors and failed requests.
async function open(b, ctxOpts, url, opts = {}) {
  const c = await b.newContext({ acceptDownloads: true, ...ctxOpts, ...(opts.ctx || {}) });
  const p = await c.newPage(); p.errs = []; p.fails = [];
  p.on("pageerror", e => p.errs.push("pageerror: " + e.message));
  p.on("console", m => { if (m.type() === "error") p.errs.push("console: " + m.text().slice(0, 200)); });
  p.on("requestfailed", r => p.fails.push(r.url().replace(/^https?:\/\/[^/]+/, "") + " " + (r.failure() || {}).errorText));
  p.on("response", r => { if (r.status() >= 400) p.fails.push(r.status() + " " + r.url().replace(/^https?:\/\/[^/]+/, "")); });
  if (!opts.noGoto) { await p.goto(url + (opts.path || "index.html")); await p.waitForTimeout(opts.wait || 1000); }
  p.ctx = c; return p;
}
const click = (p, sel) => p.evaluate(s => document.querySelector(s).click(), sel);
async function signIn(p) { await p.evaluate(() => document.getElementById("signIn").click()); await p.waitForTimeout(200); }
// Put the four floor dots by writing P.pts (fast, deterministic) then re-calibrate through a W input event.
const TGT = [[.25, .69], [.75, .69], [1.0, 1.0], [0, 1.0]];
async function dragDots(p, tgt = TGT) {
  for (let i = 0; i < 4; i++) {
    const g = await p.evaluate(i => { const c = document.querySelector('[data-h="' + i + '"] circle').getBoundingClientRect(), s = document.getElementById("shot").getBoundingClientRect(); return { cx: c.x + c.width / 2, cy: c.y + c.height / 2, l: s.x, t: s.y, w: s.width, h: s.height }; }, i);
    await p.mouse.move(g.cx, g.cy); await p.mouse.down(); await p.mouse.move(g.l + tgt[i][0] * g.w, g.t + tgt[i][1] * g.h, { steps: 5 }); await p.mouse.up();
  }
}
// Photo -> floor screen using room.jpg
async function toFloor(p, file = ROOM) { await p.setInputFiles("#fPhoto", file); await p.waitForFunction(() => document.getElementById("sWork").classList.contains("on"), null, { timeout: 15000 }); await p.waitForTimeout(500); }
async function toDesign(p, W = "3.5", D = "2.5") {
  await toFloor(p); await dragDots(p); await p.fill("#fW", W); await p.fill("#fD", D); await p.waitForTimeout(400);
  await p.evaluate(() => document.getElementById("fNext").click()); await p.waitForTimeout(900);
}
const items = p => p.evaluate(() => window.__sv.P().items.map(i => ({ id: i.id, type: i.type, x: i.x, z: i.z, y: i.y || 0, rot: i.rot, ok: !!i.ok, dv: i.dv })));
const mods = p => p.evaluate(() => window.__sv.P().items.filter(i => /^M\d/.test(i.type)).map(i => ({ id: i.id, type: i.type, x: i.x, z: i.z, y: i.y || 0, rot: i.rot, ok: !!i.ok })));
const screenId = p => p.evaluate(() => (document.querySelector(".screen.on") || {}).id);
async function shot(p, name, opt) { if (process.env.QA_EVIDENCE === "0") return; const f = path.join(EVID, name + ".png"); try { await p.screenshot({ path: f, scale: "css", ...(opt || {}) }); } catch (e) {} return f; }
// a small file for evidence: re-encode screenshot at low scale is not available w/o deps, so we use scale css + jpeg-like small viewport
// Make an image file of w x h using a page canvas.
async function makeImage(b, w, h, mime, name, q) {
  const pg = await b.newPage(); const data = await pg.evaluate(([w, h, mime, q]) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, "#789"); g.addColorStop(1, "#eda"); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = "#554"; x.fillRect(0, h * .6, w, h * .4); for (let i = 0; i < 200; i++) { x.fillStyle = "rgba(" + (i * 7 % 255) + "," + (i * 13 % 255) + "," + (i * 29 % 255) + ",.5)"; x.fillRect(Math.random() * w, Math.random() * h, w / 20, h / 20); } return c.toDataURL(mime, q || .8).split(",")[1]; }, [w, h, mime, q]);
  await pg.close(); const f = path.join(TMP, name); fs.writeFileSync(f, Buffer.from(data, "base64")); return f;
}
// Layout audit: horizontal overflow, small touch targets, missing names, overlapping controls, clipped controls.
async function audit(p) {
  return p.evaluate(() => {
    const vw = document.documentElement.clientWidth, out = { overflowX: 0, small: [], noname: [], clipped: [], overlaps: [] };
    out.overflowX = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - vw;
    const vis = e => { const s = getComputedStyle(e); if (s.display === "none" || s.visibility === "hidden" || +s.opacity === 0) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[aria-hidden="true"]') && !e.closest(".vh") && !(e.closest("details:not([open])") && !e.matches("summary")); };
    const lab = e => (e.labels && e.labels.length && [...e.labels].map(l => l.textContent).join("").trim()) || (e.getAttribute("aria-label") || e.getAttribute("title") || e.innerText || e.textContent || "").trim() || (e.id && document.querySelector('label[for="' + e.id + '"]') ? "x" : "") || (e.closest("label") ? (e.closest("label").innerText || "").trim() : "");
    const els = [...document.querySelectorAll("button,a[href],input:not([type=file]),select,textarea,[role=button],label.btn,label.drop,summary")].filter(vis);
    const desc = e => e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + ((e.innerText || e.getAttribute("aria-label") || "").trim().slice(0, 24) ? "[" + (e.innerText || e.getAttribute("aria-label")).trim().slice(0, 24).replace(/\n/g, " ") + "]" : "");
    const rs = els.map(e => ({ e, r: e.getBoundingClientRect() }));
    for (const { e, r } of rs) {
      if (r.width < 44 || r.height < 44) out.small.push(desc(e) + " " + Math.round(r.width) + "x" + Math.round(r.height));
      if (!lab(e)) out.noname.push(desc(e) || e.outerHTML.slice(0, 60));
      if (r.right > vw + 1 || r.left < -1) out.clipped.push(desc(e) + " x:" + Math.round(r.left) + ".." + Math.round(r.right) + " vw=" + vw);
    }
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i], b = rs[j]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue; if (/^(fNext|dNext|rQuote)$/.test(a.e.id + "|" + b.e.id) || [a.e.id, b.e.id].some(x => /^(fNext|dNext|rQuote)$/.test(x))) continue;
      const ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (ox > 4 && oy > 4) { const cx = (Math.max(a.r.left, b.r.left) + Math.min(a.r.right, b.r.right)) / 2, cy = (Math.max(a.r.top, b.r.top) + Math.min(a.r.bottom, b.r.bottom)) / 2; const top = document.elementFromPoint(cx, cy); out.overlaps.push(desc(a.e) + " X " + desc(b.e) + " " + Math.round(ox) + "x" + Math.round(oy)); }
    }
    return out;
  });
}
// Run a suite module standalone: node tests/qa/xxx.test.js  -> writes tests/qa/out/<name>.json
const OUT = path.join(__dirname, "out"); fs.mkdirSync(OUT, { recursive: true });
async function runMain(name, fn) {
  const s = await serve(), b = await launch(), t = suite(name); const t0 = Date.now();
  try { await fn(b, s.url, t); } catch (e) { t.check(name + "-CRASH", name, "suite crashed", false, e.stack ? e.stack.split("\n").slice(0, 3).join(" | ") : e); }
  await b.close().catch(() => {}); s.srv.close();
  fs.writeFileSync(path.join(OUT, name + (process.env.QA_PASS ? "." + process.env.QA_PASS : "") + ".json"), JSON.stringify({ name, ms: Date.now() - t0, checks: t.checks, notes: t.notes || [] }, null, 1));
  const f = t.checks.filter(c => !c.pass).length; console.log(name + ": " + (t.checks.length - f) + " pass, " + f + " fail, " + (Date.now() - t0) + " ms"); process.exit(0);
}
// Known, documented noise: the five .glb models are not shipped (app/models/README.md), the app falls back to drawn shelves.
const noise = s => /models\/.*\.glb|status of 404/.test(s);
module.exports = { runMain, noise, chromium, devices, fs, path, os, http, APP, EVID, TMP, ROOM, VIDEO, CLOSET, VIEWPORTS, serve, launch, suite, open, click, signIn, dragDots, toFloor, toDesign, items, mods, screenId, shot, makeImage, audit, TGT };
