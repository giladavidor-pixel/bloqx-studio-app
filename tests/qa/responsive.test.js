// (h) viewports: overflow, touch targets, names, overlaps, focus; (i) errors per screen
const L = require("./lib"); const A = "responsive";
const clk = (p, id) => p.evaluate(i => document.getElementById(i).click(), id);
module.exports = async (b, url, t) => {
  for (const vp of Object.keys(L.VIEWPORTS)) await t.guard("RV", A, vp, async () => {
    const k = vp.replace(/\W+/g, "");
    const p = await L.open(b, L.VIEWPORTS[vp](), url); const screens = {};
    const grab = async n => { screens[n] = await L.audit(p); };
    await grab("sign"); await L.signIn(p); await p.waitForTimeout(300); await grab("welcome"); await L.shot(p, "RV-" + k + "-welcome");
    await L.toFloor(p); await L.dragDots(p); await p.fill("#fW", "3.5"); await p.fill("#fD", "2.5"); await p.waitForTimeout(300); await grab("floor"); await L.shot(p, "RV-" + k + "-floor");
    await clk(p, "fNext"); await p.waitForTimeout(900); await grab("design");
    const m = await L.mods(p); await p.evaluate(id => __sv.select(id), m[0].id); await p.waitForTimeout(300); await grab("design-selected"); await L.shot(p, "RV-" + k + "-design");
    const touch = await p.evaluate(() => ({ shot: getComputedStyle(document.getElementById("shot")).touchAction }));
    await clk(p, "dNext"); await p.waitForFunction(() => document.querySelector("#rep .tiles"), null, { timeout: 20000 }); await p.waitForTimeout(500); await grab("result"); await L.shot(p, "RV-" + k + "-result");
    const eps = Object.keys(screens);
    const ox = eps.filter(s => screens[s].overflowX > 1).map(s => s + "(+" + screens[s].overflowX + "px)");
    t.check("RV-" + k + "-overflow", A, vp + ": no horizontal overflow on any screen", !ox.length, ox.join(", "));
    const cl = eps.flatMap(s => screens[s].clipped.map(c => s + ": " + c)); t.check("RV-" + k + "-clipped", A, vp + ": no control is cut off at the screen edge", !cl.length, cl.slice(0, 5).join(" ; "));
    const nn = eps.flatMap(s => screens[s].noname.map(c => s + ": " + c)); t.check("RV-" + k + "-names", A, vp + ": every visible control has an accessible name", !nn.length, nn.slice(0, 5).join(" ; "));
    const ov = eps.flatMap(s => screens[s].overlaps.map(c => s + ": " + c)); t.check("RV-" + k + "-overlap", A, vp + ": no two controls overlap", !ov.length, ov.slice(0, 6).join(" ; "));
    const sm = eps.flatMap(s => screens[s].small.map(c => s + ": " + c)); const uniq = [...new Set(sm.map(x => x.split(": ")[1].replace(/ \d+x\d+$/, "")))];
    t.check("RV-" + k + "-touch", A, vp + ": touch targets are at least 44x44 css px", !sm.length, sm.length + " small targets (" + uniq.length + " distinct), e.g. " + sm.slice(0, 6).join(" ; "));
    t.check("RV-" + k + "-touchaction", A, vp + ": canvas/overlay use touch-action none so dragging does not scroll the page", touch.shot === "none", JSON.stringify(touch));
    const e = p.errs.filter(x => !L.noise(x)), f = p.fails.filter(x => !/\.glb/.test(x)); t.check("RV-" + k + "-errors", A, vp + ": no console/page errors and no failed requests on any screen (except the known .glb 404s)", !e.length && !f.length, e.concat(f).join("|"));
    await p.ctx.close();
  });
  await t.guard("RV-KB", A, "Keyboard", async () => {
    const p = await L.open(b, L.VIEWPORTS["Desktop 1440x860"](), url); await L.signIn(p); const seq = [];
    for (let i = 0; i < 12; i++) { await p.keyboard.press("Tab"); seq.push(await p.evaluate(() => { const e = document.activeElement; const r = e.getBoundingClientRect(), s = getComputedStyle(e); return (e.id || e.tagName) + (r.width ? "" : "(zero-size)") + ((s.outlineStyle === "none" && s.boxShadow === "none") ? "(no-focus-ring)" : ""); })); }
    const noring = seq.filter(x => /no-focus-ring|zero-size/.test(x));
    t.check("RV-KB1", A, "Tabbing through the welcome screen always shows a visible focus indicator", !noring.length, seq.join(" > "));
    await p.ctx.close();
  });
};
if (require.main === module) L.runMain("responsive", module.exports);
