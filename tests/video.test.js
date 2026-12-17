// Upload a short video, pick a frame, check it becomes the photo. Run: npm run test:video
const { chromium, devices } = require("playwright"); const fs = require("fs"); const http = require("http"); const path = require("path");
const APP = path.join(__dirname, "..", "app"), SHOTS = process.env.SHOTS || "";
const srv = http.createServer((q, r) => { const f = path.join(APP, decodeURIComponent(q.url.split("?")[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, f.endsWith(".js") ? { "Content-Type": "text/javascript" } : {}); r.end(d); } }); });
(async () => {
  await new Promise(ok => srv.listen(8792, ok));
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await (await b.newContext({ ...devices["iPhone 14"] })).newPage(); const errs = []; p.on("pageerror", e => errs.push(e.message)); let fail = null;
  try {
    await p.goto("http://localhost:8792/index.html"); await p.waitForTimeout(1200); await p.tap("#signIn");
    await p.setInputFiles("#fPhoto", path.join(__dirname, "room.webm"));
    await p.waitForSelector("#vid", { state: "visible" }); await p.waitForFunction(() => document.getElementById("vidEl").videoWidth > 0, null, { timeout: 8000 });
    await p.fill("#vidSeek", "500"); await p.waitForTimeout(500); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "video-picker.png") });
    await p.click("#vidUse"); await p.waitForTimeout(1500);
    const ok = await p.evaluate(() => document.getElementById("vid").style.display === "none" && document.querySelector(".screen.on").id === "sWork");
    if (!ok) throw new Error("frame was not used: " + await p.evaluate(() => document.querySelector(".screen.on").id));
  } catch (e) { fail = e; }
  await b.close(); srv.close();
  if (fail || errs.length) { console.error("FAIL", fail ? fail.message : "", errs.join("\n")); process.exit(1); }
  console.log("OK: video upload, frame pick, floor screen");
})();
