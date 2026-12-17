// iPhone AR: the layout exports to a valid USDZ file for Apple Quick Look.
const { chromium, devices } = require("playwright"); const fs = require("fs"); const http = require("http"); const path = require("path");
const APP = path.join(__dirname, "..", "app");
const srv = http.createServer((q, r) => { const f = path.join(APP, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, f.endsWith(".js") ? { "Content-Type": "text/javascript" } : {}); r.end(d); } }); });
const need = (ok, what) => { if (!ok) throw new Error(what); };
(async () => {
  await new Promise(ok => srv.listen(8799, ok));
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await (await b.newContext({ ...devices["iPhone 14"] })).newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("http://localhost:8799/index.html"); await p.waitForTimeout(1200); await p.tap("#signIn");
  await p.setInputFiles("#fPhoto", path.join(__dirname, "room.jpg")); await p.waitForTimeout(1500);
  const tgt = [[.25, .69], [.75, .69], [1.0, 1.0], [0, 1.0]];
  for (let i = 0; i < 4; i++) {
    const g = await p.evaluate(i => { const c = document.querySelector('[data-h="' + i + '"] circle').getBoundingClientRect(), s = document.getElementById("shot").getBoundingClientRect(); return { cx: c.left + c.width / 2, cy: c.top + c.height / 2, l: s.left, t: s.top, w: s.width, h: s.height }; }, i);
    await p.mouse.move(g.cx, g.cy); await p.mouse.down(); await p.mouse.move(g.l + tgt[i][0] * g.w, g.t + tgt[i][1] * g.h, { steps: 5 }); await p.mouse.up();
  }
  await p.fill("#fW", "3.5"); await p.fill("#fD", "2.5"); await p.tap("#fNext"); await p.waitForTimeout(1200);

  const r = await p.evaluate(async () => {
    const blob = await window.__sv.usdz(), u8 = new Uint8Array(await blob.arrayBuffer());
    const files = window.fflate.unzipSync(u8), names = Object.keys(files), usda = new TextDecoder().decode(files["model.usda"] || new Uint8Array());
    return { size: u8.length, pk: u8[0] === 0x50 && u8[1] === 0x4b, first: names[0], names: names.length, geo: names.filter(n => n.startsWith("geometries/")).length, tex: names.filter(n => n.startsWith("textures/")).length, xforms: (usda.match(/def Xform/g) || []).length, anchor: /preliminary:anchoring:type = "plane"/.test(usda) };
  });
  need(r.pk && r.first === "model.usda", "USDZ must be a zip with model.usda first: " + JSON.stringify(r));
  need(r.geo > 0 && r.tex > 0 && r.xforms > 50, "USDZ should hold shelves, parcels and textures: " + JSON.stringify(r));
  need(r.anchor, "USDZ should anchor on a horizontal plane (the floor)");
  need(r.size < 25e6, "USDZ too big for a phone: " + r.size);
  await p.goto("http://localhost:8799/ar/index.html"); await p.waitForTimeout(1500);
  const ar = await p.evaluate(async () => { const u8 = new Uint8Array(await (await window.__ar.usdz()).arrayBuffer()); return { size: u8.length, pk: u8[0] === 0x50, n: Object.keys(window.fflate.unzipSync(u8)).length }; });
  need(ar.pk && ar.n > 2 && ar.size > 5000, "AR page USDZ broken: " + JSON.stringify(ar));
  await b.close(); srv.close();
  if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
  console.log("OK: USDZ for iPhone AR, planner and AR page (" + Math.round(r.size / 1024) + " KB, " + r.xforms + " parts, " + r.tex + " textures)");
})().catch(e => { console.error("FAIL", e.message); process.exit(1); });
