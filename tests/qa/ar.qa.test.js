// (j) AR page preview flow, rapid taps, button states
const L = require("./lib"); const A = "ar";
module.exports = async (b, url, t) => {
  await t.guard("AR-01", A, "AR flow", async () => {
    const p = await L.open(b, L.VIEWPORTS["iPhone 14"](), url, { path: "ar/index.html", wait: 1200 }); const st = () => p.evaluate(() => ({ mode: __ar.S.mode, main: document.getElementById("main").textContent, dis: document.getElementById("main").disabled }));
    t.check("AR-01", A, "AR page loads with no errors/failed requests", !p.errs.length && !p.fails.length, p.errs.concat(p.fails).join("|")); const a0 = await L.audit(p); await L.shot(p, "AR-01");
    t.check("AR-02", A, "AR start screen: no overflow, all controls named", a0.overflowX <= 1 && !a0.noname.length, "overflow=" + a0.overflowX + " noname=" + a0.noname.join(","));
    t.check("AR-02b", A, "AR start screen: touch targets >= 44 px", !a0.small.length, a0.small.join(" ; "));
    await p.click("#goPrev"); await p.waitForTimeout(700); const s1 = await st();
    for (let i = 0; i < 10; i++) await p.evaluate(() => document.getElementById("main").click()); await p.waitForTimeout(800); const s2 = await st();
    t.check("AR-03", A, "Ten rapid taps on the main button leave a valid mode and no errors", !!s2.mode && !p.errs.length, JSON.stringify(s1) + " -> " + JSON.stringify(s2) + " errs=" + p.errs.join("|"));
    for (let i = 0; i < 8; i++) { await p.evaluate(() => { for (const id of ["more", "rotR", "main"]) { const e = document.getElementById(id); if (e && !e.disabled) e.click(); } }); }
    await p.waitForTimeout(1500); const s3 = await st(); t.check("AR-04", A, "Rapid more/rotate/main taps: still no errors", !p.errs.length, JSON.stringify(s3) + p.errs.join("|"));
    const a1 = await L.audit(p); t.check("AR-05", A, "AR 3D screen: controls named, no overlaps, no overflow", !a1.noname.length && !a1.overlaps.length && a1.overflowX <= 1, "noname=" + a1.noname + " overlaps=" + a1.overlaps.join(";") + " ovf=" + a1.overflowX);
    t.check("AR-05b", A, "AR 3D screen: touch targets >= 44 px", !a1.small.length, a1.small.join(" ; ")); await L.shot(p, "AR-05");
    await p.ctx.close();
    for (const vp of ["Small phone 320x568", "iPhone 14 landscape", "Desktop 1440x860"]) { const q = await L.open(b, L.VIEWPORTS[vp](), url, { path: "ar/index.html", wait: 1000 }); const a = await L.audit(q); t.check("AR-06-" + vp.replace(/\W+/g, ""), A, "AR start screen at " + vp + ": no overflow/clipping", a.overflowX <= 1 && !a.clipped.length, "ovf=" + a.overflowX + " clipped=" + a.clipped.join(";")); await q.ctx.close(); }
  });
};
if (require.main === module) L.runMain("ar", module.exports);
