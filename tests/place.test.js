// Placement: shelves stand on the floor, nudge in x/y/z, approve locks, story lives at the end of the result.
const { chromium, devices } = require("playwright"); const fs = require("fs"); const http = require("http"); const path = require("path");
const APP = path.join(__dirname, "..", "app");
const srv = http.createServer((q, r) => { const f = path.join(APP, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, f.endsWith(".js") ? { "Content-Type": "text/javascript" } : {}); r.end(d); } }); });
const need = (ok, what) => { if (!ok) throw new Error(what); };
(async () => {
  await new Promise(ok => srv.listen(8794, ok));
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await (await b.newContext({ ...devices["iPhone 14"] })).newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("http://localhost:8794/index.html"); await p.waitForTimeout(1200); await p.tap("#signIn");
  await p.setInputFiles("#fPhoto", path.join(__dirname, "room.jpg")); await p.waitForTimeout(1500);
  const tgt = [[.25, .69], [.75, .69], [1.0, 1.0], [0, 1.0]];
  for (let i = 0; i < 4; i++) {
    const g = await p.evaluate(i => { const c = document.querySelector('[data-h="' + i + '"] circle').getBoundingClientRect(), s = document.getElementById("shot").getBoundingClientRect(); return { cx: c.left + c.width / 2, cy: c.top + c.height / 2, l: s.left, t: s.top, w: s.width, h: s.height }; }, i);
    await p.mouse.move(g.cx, g.cy); await p.mouse.down(); await p.mouse.move(g.l + tgt[i][0] * g.w, g.t + tgt[i][1] * g.h, { steps: 5 }); await p.mouse.up();
  }
  await p.fill("#fW", "3.5"); await p.fill("#fD", "2.5"); await p.tap("#fNext"); await p.waitForTimeout(1200);
  const items = () => p.evaluate(() => window.__sv.P().items.filter(i => !i.type.match(/ENTR|COUNTER|PILLAR/)).map(i => ({ x: i.x, z: i.z, y: i.y || 0, rot: i.rot, ok: !!i.ok })));
  const a = await items(); need(a.length > 0 && a.every(i => i.rot === 0), "default layout should be back wall only, facing the camera");
  need(a.every(i => i.y === 0), "every shelf must start on the floor (y = 0)");
  need(await p.evaluate(() => getComputedStyle(document.getElementById("st")).display === "none"), "story button must not show while designing");
  await p.evaluate(() => { const s = window.__sv.P(); window.__sv.select(s.items.filter(i => !/ENTR|COUNTER|PILLAR/.test(i.type))[0].id); });
  await p.waitForTimeout(300);
  need(await p.evaluate(() => getComputedStyle(document.getElementById("selbar")).display !== "none"), "selecting a shelf must show the move controls");
  await p.tap("#nR"); await p.tap("#nF"); await p.tap("#nU");
  const m = (await items())[0]; need(m.x > a[0].x && m.z > a[0].z && m.y > 0, "nudge right/closer/up did not move the shelf");
  await p.tap("#nD"); need((await items())[0].y === 0, "Down should return the shelf to the floor");
  await p.tap("#nD"); need((await items())[0].y === 0, "a shelf must never go below the floor");
  await p.tap("#bOk"); need((await items())[0].ok, "OK should approve the shelf");
  const before = (await items())[0]; await p.evaluate(() => { const s = window.__sv.P(); window.__sv.select(s.items.filter(i => !/ENTR|COUNTER|PILLAR/.test(i.type))[0].id); });
  need(await p.evaluate(() => document.getElementById("nR").disabled), "an approved shelf must be locked");
  await p.evaluate(() => { document.getElementById("panel").scrollTop = 99999; });
  await p.tap("#dNext"); await p.waitForTimeout(400);
  if (await p.evaluate(() => !!document.getElementById("dAny"))) await p.tap("#dAny");
  await p.waitForTimeout(3000);
  need((await items()).every(i => i.ok), "Approve and see result should approve every shelf");
  need(await p.evaluate(() => !!document.getElementById("rStory")), "Play the story must be at the end of the result page");
  await p.tap("#rStory"); await p.waitForTimeout(1200);
  need(await p.evaluate(() => !!window.__sv.story()), "story did not start from the result page");
  await p.tap("#stBack"); await p.waitForTimeout(2500);
  need(await p.evaluate(() => document.getElementById("sReport").classList.contains("on")), "Back to result did not return");
  await b.close(); srv.close();
  if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
  console.log("OK: floor-standing shelves, nudge x/y/z, approve, story at the end");
})().catch(e => { console.error("FAIL", e.message); process.exit(1); });
