// Helpers for the UX walk-through. Measures only. Never changes app code.
const fs = require("fs"), http = require("http"), path = require("path");
const APP = path.join(__dirname, "..", "..", "app");
const EVID = path.join(__dirname, "..", "..", "docs", "ux-evidence");

function serve(port) {
  const srv = http.createServer((q, r) => {
    const f = path.join(APP, decodeURIComponent(q.url.split("?")[0]));
    fs.readFile(f, (e, d) => {
      if (e) { r.writeHead(404); r.end(); return; }
      const t = f.endsWith(".js") ? "text/javascript" : f.endsWith(".html") ? "text/html" : f.endsWith(".webmanifest") ? "application/manifest+json" : f.endsWith(".glb") ? "model/gltf-binary" : "application/octet-stream";
      r.writeHead(200, { "Content-Type": t }); r.end(d);
    });
  });
  return new Promise(ok => srv.listen(port, () => ok(srv)));
}

// Runs inside the page. Returns controls, words, contrast, tap targets, overlaps for what is visible now.
function inPageMeasure() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 1; const cx = cv.getContext("2d", { willReadFrequently: true });
  const parse = s => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = "#000"; cx.fillStyle = s; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (top, base) => { const a = top[3]; return [top[0] * a + base[0] * (1 - a), top[1] * a + base[1] * (1 - a), top[2] * a + base[2] * (1 - a), 1]; };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const vis = e => { try { return e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }); } catch (_) { return e.offsetParent !== null; } };
  const sel = e => e.id ? "#" + e.id : (e.tagName.toLowerCase() + (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/)[0] : ""));
  const tokRe = /(rgba?\([^)]*\)|#[0-9a-fA-F]{3,8}\b|color\([^)]*\)|oklch\([^)]*\)|\btransparent\b)/g;
  function bgCandidates(el) {
    const layers = []; let n = el, approx = false;
    while (n && n.nodeType === 1) {
      const cs = getComputedStyle(n); const c = parse(cs.backgroundColor); const img = cs.backgroundImage;
      const stops = img && img !== "none" ? (img.match(tokRe) || []).map(parse) : null;
      layers.push({ c, stops }); if (stops) approx = true;
      if (c[3] >= 1 && !stops) break; n = n.parentElement;
    }
    let cands = [[8, 9, 12, 1]]; // page is dark; fallback only
    for (let i = layers.length - 1; i >= 0; i--) {
      const L = layers[i]; let next = cands.map(b => over(L.c, b));
      if (L.stops && L.stops.length) { const out = []; next.forEach(b => L.stops.forEach(s => out.push(over(s, b)))); next = out; }
      cands = next;
    }
    return { cands, approx };
  }
  const out = { controls: [], text: [], contrast: [], small: [], overlaps: [] };
  const ctl = document.querySelectorAll("button,input,select,textarea,a[href],summary,label.drop,label.btn,[role=button]");
  ctl.forEach(e => { if (!vis(e)) return; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return; if (e.type === "file") return;
    const label = (e.innerText || e.value || e.getAttribute("aria-label") || e.placeholder || "").trim().replace(/\s+/g, " ").slice(0, 40);
    out.controls.push({ sel: sel(e), label, w: Math.round(r.width), h: Math.round(r.height), x: r.left, y: r.top + scrollY, r: r.right, b: r.bottom + scrollY, disabled: !!e.disabled, ariaDisabled: e.getAttribute("aria-disabled") });
  });
  for (let i = 0; i < out.controls.length; i++) for (let j = i + 1; j < out.controls.length; j++) {
    const a = out.controls[i], b = out.controls[j]; if (a.label === "" && b.label === "") continue;
    const w = Math.min(a.r, b.r) - Math.max(a.x, b.x), h = Math.min(a.b, b.b) - Math.max(a.y, b.y);
    if (w > 6 && h > 6) out.overlaps.push(a.label + " / " + b.label);
  }
  out.small = out.controls.filter(c => Math.min(c.w, c.h) < 44).map(c => c.label + " " + c.w + "x" + c.h);
  out.words = (document.body.innerText.trim().match(/\S+/g) || []).length;
  out.textSample = document.body.innerText.replace(/\n+/g, " | ").slice(0, 1800);
  const seen = new Set();
  document.querySelectorAll("body *").forEach(e => {
    if (["SCRIPT", "STYLE", "SVG", "CANVAS", "svg"].includes(e.tagName) || e.closest("svg")) return;
    let own = ""; e.childNodes.forEach(n => { if (n.nodeType === 3) own += n.textContent; }); own = own.trim(); if (!own) return;
    if (!vis(e)) return; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return;
    const cs = getComputedStyle(e); let op = 1; for (let n = e; n && n.nodeType === 1; n = n.parentElement) op *= parseFloat(getComputedStyle(n).opacity);
    const fg = parse(cs.color); fg[3] *= op;
    const { cands, approx } = bgCandidates(e); let worst = 99;
    cands.forEach(b => { const f = over(fg, b); worst = Math.min(worst, ratio(f, b)); });
    const px = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight) >= 700, large = px >= 24 || (px >= 18.66 && bold);
    const need = large ? 3 : 4.5; const key = sel(e) + own.slice(0, 20);
    if (seen.has(key)) return; seen.add(key);
    out.contrast.push({ sel: sel(e), text: own.slice(0, 40), ratio: Math.round(worst * 100) / 100, need, px: Math.round(px), approx, inStage: !!e.closest("#stage"), pass: worst >= need });
  });
  return out;
}

async function measure(page) {
  const m = await page.evaluate(inPageMeasure);
  const fails = m.contrast.filter(c => !c.pass);
  return {
    controls: m.controls.length, words: m.words, small: m.small.length, smallList: m.small.slice(0, 8), overlaps: m.overlaps.slice(0, 6),
    contrastChecked: m.contrast.length, contrastFails: fails.length,
    contrastMin: m.contrast.reduce((a, c) => Math.min(a, c.ratio), 99),
    contrastFailList: fails.sort((a, b) => a.ratio - b.ratio).slice(0, 6).map(c => c.sel + ' "' + c.text + '" ' + c.ratio + " (<" + c.need + ", " + c.px + "px" + (c.approx ? ", gradient bg, approx" : "") + ")"),
    controlLabels: m.controls.map(c => c.label).filter(Boolean).slice(0, 30), textSample: m.textSample
  };
}

const screenOf = page => page.evaluate(() => {
  const on = id => document.getElementById(id) && document.getElementById(id).classList.contains("on");
  if (on("sSign")) return "sign-in"; if (on("sWelcome")) return "photo"; if (on("sReport")) return "result";
  if (on("sWork")) return document.getElementById("dNext") ? "design" : document.getElementById("fNext") ? "floor" : "work?";
  return "?";
});

async function raf2(page) { await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); }

async function dragDots(page, tgt) {
  for (let i = 0; i < 4; i++) {
    const g = await page.evaluate(i => { const c = document.querySelector('[data-h="' + i + '"] circle').getBoundingClientRect(), s = document.getElementById("shot").getBoundingClientRect(); return { cx: c.left + c.width / 2, cy: c.top + c.height / 2, l: s.left, t: s.top, w: s.width, h: s.height }; }, i);
    await page.mouse.move(g.cx, g.cy); await page.mouse.down(); await page.mouse.move(g.l + tgt[i][0] * g.w, g.t + tgt[i][1] * g.h, { steps: 5 }); await page.mouse.up();
  }
}

module.exports = { serve, measure, screenOf, raf2, dragDots, EVID, APP };
