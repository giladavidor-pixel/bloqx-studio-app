// Checks the AR page in 3D preview mode (WebXR cannot run headless). Run: npm run test:ar
const { chromium, devices } = require("playwright"); const { spawn } = require("child_process"); const path = require("path");
const SHOTS = process.env.SHOTS || "";
(async () => {
  const srv = spawn("node", [path.join(__dirname, "..", "tools", "serve.js")], { env: { ...process.env, PORT: "8099" }, stdio: "ignore" });
  await new Promise(r => setTimeout(r, 800));
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const errs = []; let fail = null;
  try {
    const c = await b.newContext({ ...devices["iPhone 14"] }); const p = await c.newPage();
    // Slow the CPU like a GPU-less CI runner. The animation must follow real time, not frame count.
    const cdp = await c.newCDPSession(p); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 12 });
    p.on("pageerror", e => errs.push(String(e))); p.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
    await p.goto("http://localhost:8099/ar/index.html"); await p.waitForTimeout(1200);
    const shot = n => SHOTS && p.screenshot({ path: path.join(SHOTS, n + ".png") });
    await shot("0-start");
    await p.click("#goPrev"); await p.waitForTimeout(600); await shot("1-aim");
    await p.click("#main"); await p.waitForTimeout(400);
    let st = await p.evaluate(() => __ar.S.mode); if (st !== "placed") throw new Error("not placed: " + st);
    await p.click("#more"); await p.click("#more"); await p.click("#rotR"); await p.waitForTimeout(500); await shot("2-placed");
    const n = await p.evaluate(() => __ar.plist()); if (n < 70) throw new Error("too few parcels " + n);
    await p.click("#main"); await p.waitForTimeout(1500); await shot("3-moving");
    await p.waitForFunction(() => __ar.S.mode === "filled", null, { timeout: 15000 }); await shot("4-filled");
    await p.click("#main"); await p.waitForTimeout(1200); await shot("5-lit");
    await p.waitForFunction(() => !document.getElementById("main").disabled, null, { timeout: 8000 });
    await p.click("#main"); await p.waitForTimeout(300); await shot("6-quote");
    const q = await p.textContent("#qv"); if (!/3 .* 600/.test(q) || !/108/.test(q)) throw new Error("quote wrong: " + q);
    await p.click("#qBack");
  } catch (e) { fail = e; }
  await b.close(); srv.kill();
  if (fail || errs.length) { console.error("FAIL", fail ? fail.message : "", errs.join("\n")); process.exit(1); }
  console.log("OK: start, preview, place, modules, move parcels, Bloq.X it, quote");
})();
