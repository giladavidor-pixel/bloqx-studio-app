// (k) performance
const L = require("./lib"); const A = "perf";
module.exports = async (b, url, t) => {
  await t.guard("PF-01", A, "Load", async () => {
    const p = await L.open(b, L.VIEWPORTS["iPhone 14"](), url, { noGoto: true }); const t0 = Date.now(); await p.goto(url + "index.html"); await p.waitForFunction(() => window.__sv && document.getElementById("signIn"), null, { timeout: 20000 });
    const nav = await p.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; return { dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) }; }); const ms = Date.now() - t0;
    t.check("PF-01", A, "Time to interactive (sign-in tappable) under 3 s, unthrottled", ms < 3000, ms + " ms; DCL " + nav.dcl + " ms, load " + nav.load + " ms"); t.notes = (t.notes || []).concat("TTI unthrottled " + ms + " ms");
    const c = await p.ctx.newCDPSession(p); await c.send("Emulation.setCPUThrottlingRate", { rate: 4 }); const t1 = Date.now(); await p.reload(); await p.waitForFunction(() => window.__sv && document.getElementById("signIn"), null, { timeout: 30000 }); const ms4 = Date.now() - t1;
    t.check("PF-02", A, "Time to interactive under 6 s with 4x CPU throttle", ms4 < 6000, ms4 + " ms"); t.notes.push("TTI 4x throttle " + ms4 + " ms");
    await L.signIn(p); await L.toDesign(p); await c.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await p.evaluate(() => { const P = __sv.P(); P.items.forEach(i => i.ok = true); }); await p.evaluate(() => __sv.go("report")); await p.waitForFunction(() => document.querySelector("#rep .tiles"), null, { timeout: 20000 }); await p.evaluate(() => document.getElementById("rStory").click()); await p.waitForTimeout(400);
    await c.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    const fr = await p.evaluate(() => new Promise(r => { const d = []; let last = performance.now(), end = last + 6000; const f = n => { d.push(n - last); last = n; n < end ? requestAnimationFrame(f) : r(d); }; requestAnimationFrame(f); }));
    fr.sort((a, b) => a - b); const med = fr[fr.length >> 1], p95 = fr[Math.floor(fr.length * .95)], fps = Math.round(fr.length / 6);
    t.check("PF-03", A, "Story frame time under 4x CPU throttle: median <= 50 ms, p95 <= 100 ms (software GL, so a pessimistic number)", med <= 50 && p95 <= 100, "frames=" + fr.length + " median=" + Math.round(med) + " ms p95=" + Math.round(p95) + " ms (~" + fps + " fps)"); t.notes.push("story frames median " + Math.round(med) + " p95 " + Math.round(p95));
    await p.ctx.close();
  });
  await t.guard("PF-04", A, "Tap to first 3D frame (AR preview)", async () => {
    const p = await L.open(b, L.VIEWPORTS["iPhone 14"](), url, { path: "ar/index.html", wait: 1000 }); const t0 = Date.now(); await p.click("#goPrev");
    await p.waitForFunction(() => window.__ar && __ar.S.mode && __ar.S.mode !== "start", null, { timeout: 15000 }).catch(() => {}); const ms = Date.now() - t0;
    t.check("PF-04", A, "AR preview: tap to first 3D mode under 2 s", ms < 2000, ms + " ms (includes my click latency)"); t.notes = (t.notes || []).concat("AR tap->mode " + ms + " ms");
    const q = await L.open(b, L.VIEWPORTS["iPhone 14"](), url); await L.signIn(q); await L.toFloor(q); await L.dragDots(q); const t1 = Date.now(); await q.evaluate(() => document.getElementById("fNext").click()); await q.waitForFunction(() => document.querySelector("#panel h2") && /Place/.test(document.querySelector("#panel h2").textContent), null, { timeout: 15000 });
    t.check("PF-05", A, "Floor to first design frame under 2 s", Date.now() - t1 < 2000, (Date.now() - t1) + " ms"); await p.ctx.close(); await q.ctx.close();
  });
};
if (require.main === module) L.runMain("perf", module.exports);
