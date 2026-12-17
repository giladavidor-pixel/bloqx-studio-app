// UX fixes: no invented price, guided floor step, validation, result order, no sign-in gate, touch size, shelf list.
const { chromium, devices } = require("playwright"); const fs = require("fs"); const http = require("http"); const path = require("path");
const APP = path.join(__dirname, "..", "app");
const srv = http.createServer((q, r) => { const f = path.join(APP, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, f.endsWith(".js") ? { "Content-Type": "text/javascript" } : f.endsWith(".html") ? { "Content-Type": "text/html" } : {}); r.end(d); } }); });
const need = (ok, what) => { if (!ok) throw new Error(what); };
(async () => {
  await new Promise(ok => srv.listen(8795, ok));
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await (await b.newContext({ ...devices["iPhone 14"] })).newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto("http://localhost:8795/index.html"); await p.waitForTimeout(1200);
  // no sign-in gate; header steps locked until they make sense
  need(await p.evaluate(() => document.getElementById("sWelcome").classList.contains("on")), "first screen should be the photo screen, not sign-in");
  need(await p.evaluate(() => document.querySelector('[data-go="design"]').disabled && document.querySelector('[data-go="report"]').disabled), "Design and Result should be locked before a photo");
  await p.setInputFiles("#fPhoto", path.join(__dirname, "room.jpg")); await p.waitForTimeout(1500);
  // guided floor
  const nb = () => p.evaluate(() => { const b = document.getElementById("fNext"); return { dis: b.disabled, t: b.textContent }; });
  let n = await nb(); need(n.dis && /Mark the floor first/.test(n.t), "Build my layout must wait until the floor is touched: " + JSON.stringify(n));
  await p.fill("#fW", "0"); await p.waitForTimeout(200);
  need(/0\.5 and 15/.test(await p.textContent("#fMsg")), "width 0 should show the size message");
  need((await nb()).dis, "button must stay off for width 0");
  await p.fill("#fW", "40"); await p.waitForTimeout(200);
  need(/0\.5 and 15/.test(await p.textContent("#fMsg")), "width 40 should show the size message");
  await p.fill("#fW", "3.5"); await p.fill("#fD", "2.5"); await p.waitForTimeout(500);
  n = await nb(); need(!n.dis && /Build my layout/.test(n.t), "button should open after a valid size: " + JSON.stringify(n));
  // touch size on the floor screen (phone)
  const small = await p.evaluate(() => [...document.querySelectorAll("#panel button, #steps button")].filter(b => b.offsetParent && !b.disabled && b.getBoundingClientRect().height < 43.5).map(b => b.textContent.trim().slice(0, 20)));
  need(small.length === 0, "buttons under 44 px on Floor: " + small.join(", "));
  await p.tap("#fNext"); await p.waitForTimeout(1200);
  need(await p.evaluate(() => window.__sv.P().items.length > 0), "no shelves after Build my layout");
  const small2 = await p.evaluate(() => [...document.querySelectorAll("#panel button, #steps button, #ba, #m3")].filter(b => b.offsetParent && !b.disabled && b.getBoundingClientRect().height < 43.5).map(b => b.textContent.trim().slice(0, 20)));
  need(small2.length === 0, "buttons under 44 px on Design: " + small2.join(", "));
  // shelf list works and has names for screen readers
  need(await p.evaluate(() => !!document.querySelector("#gl").getAttribute("aria-label") && document.querySelectorAll("[data-pick]").length > 0), "shelf list or canvas label missing");
  await p.tap("[data-pick]"); await p.waitForTimeout(300);
  need(await p.evaluate(() => document.getElementById("selbar").style.display !== "none"), "shelf list button should select a shelf");
  // overlap asks before approving
  await p.evaluate(() => { const P = window.__sv.P(), m = P.items.filter(i => !/ENTR|COUNTER|PILLAR|DROP/.test(i.type)); m[1].x = m[0].x; m[1].z = m[0].z; });
  await p.evaluate(() => { document.getElementById("panel").scrollTop = 99999; });
  await p.tap("#dNext"); await p.waitForTimeout(400);
  need(await p.evaluate(() => !!document.getElementById("dAny")), "overlap should ask before approving");
  need(await p.evaluate(() => document.getElementById("sReport").classList.contains("on") === false), "overlap approval should not skip the question");
  await p.evaluate(() => { const P = window.__sv.P(), m = P.items.filter(i => !/ENTR|COUNTER|PILLAR|DROP/.test(i.type)); m[1].x = m[0].x + 3; }); // not asserted again, approve anyway
  await p.tap("#dAny"); await p.waitForTimeout(3000);
  // result: story, share and PDF come first; no invented price
  const top = await p.evaluate(() => { const r = document.getElementById("rep"), id = i => { const e = document.getElementById(i); return e ? e.getBoundingClientRect().top : 1e9; }; return { st: id("rStory"), cp: id("rCopy"), pdf: id("rPdf"), tile: r.querySelector(".tile").getBoundingClientRect().top }; });
  need(top.st < top.tile && top.cp < top.tile && top.pdf < top.tile, "story, share and PDF should be above the numbers: " + JSON.stringify(top));
  const txt = await p.evaluate(() => document.getElementById("rep").innerText + document.getElementById("rep").innerHTML);
  need(!/125/.test(txt.replace(/\d{3,}/g, m => m === "125" ? "125" : "")) || !/€\s?125|EUR 125|Total/.test(txt), "invented price still on the result page");
  need(/Bloq\.it will confirm/.test(txt), "result should say Bloq.it will confirm the price");
  need(await p.evaluate(() => { const d = [...document.querySelectorAll("#rep details")].find(x => /Parts list/.test(x.textContent)); return !!d && !d.open; }), "Parts list should be a closed section");
  await b.close(); srv.close();
  if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
  console.log("OK: no price invented, guided floor, size checks, big buttons, shelf list, overlap question, result order, no sign-in gate");
})().catch(e => { console.error("FAIL", e.message); process.exit(1); });
