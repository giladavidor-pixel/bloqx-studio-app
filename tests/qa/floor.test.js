// (b) floor step: dots, width/depth values, walls, ceiling height, step navigation
const L = require("./lib");
const A = "floor";
const st = p => p.evaluate(() => ({ W: __sv.P().W, D: __sv.P().D, H: __sv.P().H, ok: __sv.camOK(), dis: document.getElementById("fNext") && document.getElementById("fNext").disabled, tip: document.getElementById("tip").textContent, wIn: (document.getElementById("fW") || {}).value, dIn: (document.getElementById("fD") || {}).value, inv: document.getElementById("fW") && document.getElementById("fW").getAttribute("aria-invalid") }));
const setIn = (p, id, v) => p.evaluate(([id, v]) => { const i = document.getElementById(id); i.value = v; i.dispatchEvent(new Event("input", { bubbles: true })); i.dispatchEvent(new Event("change", { bubbles: true })); }, [id, v]);
const setPts = (p, pts) => p.evaluate(pts => { const P = __sv.P(); P.pts = pts.map(q => [q[0] * P.iw, q[1] * P.ih]); const i = document.getElementById("fW"); i.value = (+i.value || 3.5) + 0.1; i.dispatchEvent(new Event("input", { bubbles: true })); }, pts);
async function ready(b, url, vp = "iPhone 14") { const p = await L.open(b, L.VIEWPORTS[vp](), url); await L.signIn(p); await L.toFloor(p); await L.dragDots(p); await setIn(p, "fW", "3.5"); await setIn(p, "fD", "2.5"); await p.waitForTimeout(300); return p; }
module.exports = async (b, url, t) => {
  await t.guard("FL-00", A, "Baseline: four dots on the floor corners calibrate", async () => {
    const p = await ready(b, url); const s = await st(p); t.check("FL-00", A, "Baseline: 4 dots + 3.5 x 2.5 m calibrate and Build is enabled", s.ok && !s.dis, JSON.stringify(s)); await L.shot(p, "FL-00"); await p.ctx.close();
  });
  // width / depth values. Expectation: the number the user sees in the box is the number the app uses, or the app says why not.
  for (const [id, label] of [["fW", "Width"], ["fD", "Depth"]]) {
    for (const [v, n] of [["", "empty"], ["0", "0"], ["-3", "negative"], ["0.5", "0.5"], ["abc", "text"]]) {
      await t.guard("FL-01", A, label + " " + n, async () => {
        const p = await ready(b, url); const before = await st(p); await setIn(p, id, v); await p.waitForTimeout(250); const s = await st(p);
        const used = id === "fW" ? s.W : s.D, shown = id === "fW" ? s.wIn : s.dIn, feedback = !!s.tip || s.dis || s.inv === "true" || (await p.evaluate(id => !!document.getElementById(id).validationMessage && document.getElementById(id).matches(":invalid") && false, id));
        const consistent = String(used) === String(shown);
        t.check("FL-01-" + id + "-" + n, A, label + " set to " + n + ": box and used value agree, or the user is told", consistent || feedback, "box shows '" + shown + "', app uses " + used + ", disabled=" + s.dis + ", tip='" + s.tip + "'");
        await p.ctx.close();
      });
    }
  }
  for (const [v, n] of [["50", "50 m"], ["35", "35 (typed instead of 3.5)"], ["350", "350 (cm typed as m)"]]) await t.guard("FL-02", A, "Width " + n, async () => {
    const p = await ready(b, url); await setIn(p, "fW", v); await setIn(p, "fD", v === "350" ? "250" : "2.5"); await p.waitForTimeout(500); const t0 = Date.now();
    await p.evaluate(() => document.getElementById("fNext").click()).catch(() => {}); const done = await p.waitForFunction(() => document.getElementById("selbar") && document.querySelector("#panel h2") && /Place your shelves/.test(document.querySelector("#panel h2").textContent), null, { timeout: 12000 }).then(() => true, () => false);
    const ms = Date.now() - t0, count = await p.evaluate(() => __sv.P().items.length).catch(() => -1);
    t.check("FL-02-" + v, A, "Floor width " + n + ": 'Build my layout' finishes in under 3 s", done && ms < 3000, "finished=" + done + " in " + ms + " ms, " + count + " items"); if (ms >= 3000) await L.shot(p, "FL-02-" + v); await p.ctx.close();
  });
  await t.guard("FL-03", A, "Absurd width 1e9 does not hang or crash the tab", async () => {
    const p = await ready(b, url); let crashed = false; p.on("crash", () => crashed = true); const t0 = Date.now();
    const r = await Promise.race([setIn(p, "fW", "1e9").then(() => "done"), new Promise(r => setTimeout(() => r("timeout"), 8000))]).catch(e => "error:" + e.message.slice(0, 40));
    t.check("FL-03", A, "Typing 1e9 into Width does not freeze (>8 s) or crash the tab", r === "done" && !crashed, r + " crashed=" + crashed + " after " + (Date.now() - t0) + " ms"); await p.ctx.close().catch(() => {});
  });
  // dots
  const bad = { "swapped left/right": [[.75, .69], [.25, .69], [0, 1], [1, 1]], "collinear": [[.1, .5], [.3, .5], [.6, .5], [.9, .5]], "all same point": [[.5, .5], [.5, .5], [.5, .5], [.5, .5]], "far outside the photo": [[-5, -5], [6, -5], [6, 6], [-5, 6]], "upside down (near row on top)": [[0, 1], [1, 1], [.75, .69], [.25, .69]] };
  for (const k in bad) await t.guard("FL-04", A, "Dots " + k, async () => {
    const p = await ready(b, url); await setPts(p, bad[k]); await p.waitForTimeout(400); const s = await st(p), e = p.errs.filter(x => !L.noise(x));
    t.check("FL-04-" + k, A, "Dots " + k + ": no error thrown and Build blocked with a message (or a valid layout)", !e.length && (s.dis ? !!s.tip : s.ok), "camOK=" + s.ok + " buildDisabled=" + s.dis + " tip='" + s.tip + "' errs=" + e.join("|"));
    if (e.length || (!s.dis && !s.ok)) await L.shot(p, "FL-04-" + k.replace(/\W+/g, "-"));
    // recover
    await setPts(p, [[.25, .69], [.75, .69], [1, 1], [0, 1]]); await p.waitForTimeout(300); const r = await st(p); t.check("FL-04r-" + k, A, "After '" + k + "' the user can recover by moving the dots back", r.ok && !r.dis, JSON.stringify(r)); await p.ctx.close();
  });
  await t.guard("FL-05", A, "Drag a dot far outside the photo, then drag it back", async () => {
    const p = await ready(b, url); const g = await p.evaluate(() => { const c = document.querySelector('[data-h="0"] circle').getBoundingClientRect(); return { x: c.x + c.width / 2, y: c.y + c.height / 2 }; });
    await p.mouse.move(g.x, g.y); await p.mouse.down(); await p.mouse.move(g.x - 2000, g.y - 2000, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(300);
    const pts = await p.evaluate(() => __sv.P().pts[0]), s = await st(p);
    t.check("FL-05", A, "Dot dragged off-screen stays recoverable (finite, bounded coordinates)", pts.every(Number.isFinite) && Math.abs(pts[0]) < 5000 && Math.abs(pts[1]) < 5000, "pt0=" + pts.map(Math.round) + " camOK=" + s.ok);
    await p.ctx.close();
  });
  await t.guard("FL-06", A, "Walls all off then Build my layout", async () => {
    const p = await ready(b, url);
    for (const w of ["l", "b", "r"]) await p.evaluate(w => document.querySelector('[data-wall="' + w + '"]').click(), w);
    const wl = await p.evaluate(() => JSON.stringify(__sv.P().walls)); await p.evaluate(() => document.getElementById("fNext").click()); await p.waitForTimeout(900);
    const n = await L.mods(p), e = p.errs.filter(x => !L.noise(x)), fl = await p.evaluate(() => Object.keys(__sv.flags()).length);
    t.check("FL-06", A, "No walls: Build works, no errors, layout has shelves and no red flags", !e.length && n.length > 0 && fl === 0, wl + " shelves=" + n.length + " red=" + fl + " errs=" + e.join("|")); if (!n.length || fl) await L.shot(p, "FL-06");
    // wall buttons expose state to assistive tech?
    await p.ctx.close();
  });
  await t.guard("FL-07", A, "Wall buttons expose on/off state (aria-pressed)", async () => {
    const p = await ready(b, url); const a = await p.evaluate(() => document.querySelector('[data-wall="l"]').getAttribute("aria-pressed"));
    t.check("FL-07", A, "Wall toggle buttons expose their on/off state to screen readers", a !== null, "aria-pressed=" + a + " (state only shown by colour class 'on')"); await p.ctx.close();
  });
  await t.guard("FL-08", A, "Ceiling height values", async () => {
    const p = await ready(b, url); const res = [];
    for (const v of ["", "1", "100", "2.8"]) { await setIn(p, "fH", v); const r = await p.evaluate(() => ({ H: __sv.P().H, box: document.getElementById("fH").value })); res.push(v + "->" + r.H + "/" + r.box); }
    const ok = await p.evaluate(() => (__sv.P().H || 2.8) >= 2 && (__sv.P().H || 2.8) <= 20);
    t.check("FL-08", A, "Ceiling height ends up in a sane range", ok, res.join(" ")); await p.ctx.close();
  });
  await t.guard("FL-09", A, "Floor dots are keyboard reachable", async () => {
    const p = await ready(b, url); const f = await p.evaluate(() => { const g = document.querySelector('[data-h="0"]'); return { tab: g.getAttribute("tabindex"), role: g.getAttribute("role"), label: g.getAttribute("aria-label") }; });
    t.check("FL-09", A, "Floor dots have tabindex/role/label so keyboard and screen-reader users can place them", f.tab !== null && !!f.label, JSON.stringify(f)); await p.ctx.close();
  });
  await t.guard("FL-10", A, "Step buttons: Design/Result before the floor is valid return to Floor; Photo works", async () => {
    const p = await L.open(b, L.VIEWPORTS["iPhone 14"](), url); await L.signIn(p); await p.evaluate(() => document.querySelector('#steps [data-go="design"]').click()); await p.waitForTimeout(300);
    t.check("FL-10", A, "Clicking 'Design' with no photo stays on Photo", await L.screenId(p) === "sWelcome", await L.screenId(p));
    await L.toFloor(p); await p.evaluate(() => { const P = __sv.P(); P.pts = [[0, 0], [0, 0], [0, 0], [0, 0]]; document.getElementById("fW").dispatchEvent(new Event("input")); });
    await p.evaluate(() => document.querySelector('#steps [data-go="report"]').click()); await p.waitForTimeout(500);
    t.check("FL-10b", A, "Clicking 'Result' with an invalid floor goes back to Floor", await L.screenId(p) === "sWork", await L.screenId(p)); await p.ctx.close();
  });
  await t.guard("FL-11", A, "Console errors on the floor screen", async () => {
    const p = await ready(b, url); const e = p.errs.filter(x => !L.noise(x)); t.check("FL-11", A, "No console/page errors on the floor screen", !e.length, e.join("|")); await p.ctx.close();
  });
};
if (require.main === module) L.runMain("floor", module.exports);
