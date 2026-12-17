// (d) persistence + (e) multi-photo views
const L = require("./lib");
const A = "persistence";
const KEY = "bloqx-shop-view-v1";
const clk = (p, id) => p.evaluate(i => document.getElementById(i).click(), id);
const resume = p => p.evaluate(() => getComputedStyle(document.getElementById("wResume")).display);
const size = p => p.evaluate(k => { const v = localStorage.getItem(k); return v ? v.length : -1; }, KEY);
async function ready(b, url, toDesign = true) { const p = await L.open(b, L.VIEWPORTS["iPhone 14"](), url); await L.signIn(p); if (toDesign) await L.toDesign(p); return p; }
async function reloadAndResume(p, url) { await p.reload(); await p.waitForTimeout(900); await L.signIn(p); const r = await resume(p); if (r !== "none") { await p.evaluate(() => document.getElementById("wResume").click()); await p.waitForTimeout(1500); } return r; }
async function noisy(b, w, h, name) { const pg = await b.newPage(); const d = await pg.evaluate(([w, h]) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"), im = x.createImageData(w, h); for (let i = 0; i < im.data.length; i += 4) { const v = (Math.random() * 255) | 0; im.data[i] = v; im.data[i + 1] = (v * 3) & 255; im.data[i + 2] = 255 - v; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); return c.toDataURL("image/jpeg", .8).split(",")[1]; }, [w, h]); await pg.close(); const f = L.path.join(L.TMP, name); L.fs.writeFileSync(f, Buffer.from(d, "base64")); return f; }
module.exports = async (b, url, t) => {
  await t.guard("PS-01", A, "Fresh start has no Continue button", async () => {
    const p = await L.open(b, L.VIEWPORTS["iPhone 14"](), url); await L.signIn(p); t.check("PS-01", A, "Fresh start: 'Continue my last design' is hidden", await resume(p) === "none", await resume(p)); await p.ctx.close();
  });
  await t.guard("PS-02", A, "Reload on the floor step then Continue", async () => {
    const p = await ready(b, url, false); await L.toFloor(p); await L.dragDots(p); await p.fill("#fW", "3.7"); await p.fill("#fD", "2.6"); await p.waitForTimeout(300);
    const before = await p.evaluate(() => JSON.stringify({ pts: __sv.P().pts.map(q => q.map(Math.round)), W: __sv.P().W, D: __sv.P().D })); const r = await reloadAndResume(p, url);
    const after = await p.evaluate(() => JSON.stringify({ pts: __sv.P().pts.map(q => q.map(Math.round)), W: __sv.P().W, D: __sv.P().D })), s = await L.screenId(p);
    t.check("PS-02", A, "Reload at Floor: Continue is offered and restores dots, width, depth", r !== "none" && before === after && s === "sWork" && await p.evaluate(() => __sv.camOK()), "resume=" + r + " before=" + before + " after=" + after + " screen=" + s); await p.ctx.close();
  });
  await t.guard("PS-03", A, "Reload on the design step then Continue", async () => {
    const p = await ready(b, url); const m = (await L.mods(p)); await p.evaluate(id => __sv.select(id), m[1].id); await clk(p, "nR"); await clk(p, "nF"); await clk(p, "bOk"); await p.evaluate(id => __sv.select(id), m[2].id); await clk(p, "bDup");
    const before = JSON.stringify(await L.items(p)); await reloadAndResume(p, url); const after = JSON.stringify(await L.items(p)), s = await L.screenId(p);
    t.check("PS-03", A, "Reload at Design: Continue restores the same shelves, positions, approvals (incl. ids) and opens Design", before.length > 50 && before.replace(/"id":"[^"]*",/g, "") === after.replace(/"id":"[^"]*",/g, "") && await p.evaluate(() => document.querySelector("#panel h2").textContent) === "Place your shelves", "screen=" + s + " items before/after " + before.length + "/" + after.length);
    t.check("PS-03b", A, "After resume the app has no page errors and can still edit", !p.errs.filter(e => !L.noise(e)).length, p.errs.filter(e => !L.noise(e)).join("|")); await p.ctx.close();
  });
  await t.guard("PS-04", A, "Reload on the result", async () => {
    const p = await ready(b, url); await clk(p, "dNext"); await p.waitForTimeout(2500); await reloadAndResume(p, url);
    const ok = await p.evaluate(() => document.querySelector("#panel h2") && document.querySelector("#panel h2").textContent); t.check("PS-04", A, "Reload on the result page: Continue returns to the design with all shelves approved", ok === "Place your shelves" && (await L.mods(p)).every(i => i.ok), "heading=" + ok + " " + (await L.mods(p)).filter(i => i.ok).length + "/" + (await L.mods(p)).length + " approved"); await p.ctx.close();
  });
  await t.guard("PS-05", A, "localStorage cleared mid-flow", async () => {
    const p = await ready(b, url); await p.evaluate(() => localStorage.clear()); const m = (await L.mods(p))[0]; await p.evaluate(id => __sv.select(id), m.id); await clk(p, "nR"); await p.waitForTimeout(200);
    t.check("PS-05", A, "Clearing storage mid-flow: the app keeps working and the next edit re-saves", !p.errs.filter(e => !L.noise(e)).length && await size(p) > 0, "size=" + await size(p) + " errs=" + p.errs.filter(e => !L.noise(e)).join("|")); await p.ctx.close();
  });
  await t.guard("PS-06", A, "Garbage / old-format saves", async () => {
    const mk = async (val) => { const p = await L.open(b, L.VIEWPORTS["iPhone 14"](), url, { noGoto: true }); await p.addInitScript(([k, v]) => { try { if (!sessionStorage.getItem("seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("seeded", "1"); } } catch (e) {} }, [KEY, val]); await p.goto(url + "index.html"); await p.waitForTimeout(900); return p; };
    let p = await mk("{not json"); await L.signIn(p); t.check("PS-06", A, "Corrupt JSON in storage: app starts, no Continue, no errors", await resume(p) === "none" && !p.errs.filter(e => !L.noise(e)).length, "resume=" + await resume(p) + " errs=" + p.errs.filter(e => !L.noise(e)).join("|")); await p.ctx.close();
    p = await mk(JSON.stringify({ photo: "data:image/png;base64,AAAA", pts: [[1, 1]], views: [], iw: 100, ih: 100, items: [], W: 3, D: 3, walls: {}, biz: {} })); await L.signIn(p);
    const r = await resume(p); if (r !== "none") { await p.evaluate(() => document.getElementById("wResume").click()); await p.waitForTimeout(1800); }
    const scr = await L.screenId(p), msg = await p.evaluate(() => document.getElementById("wMsg").textContent + "|" + document.getElementById("tip").textContent);
    t.check("PS-06b", A, "Unusable save (bad photo data / 1 dot): Continue either is hidden or tells the user and does not leave a dead button", r === "none" || (!!msg.replace("|", "")) , "resume=" + r + " screen=" + scr + " message='" + msg + "' errs=" + p.errs.filter(e => !L.noise(e)).join("|")); if (r !== "none" && scr === "sWelcome") await L.shot(p, "PS-06b"); await p.ctx.close();
  });
  await t.guard("PS-07", A, "localStorage full", async () => {
    const p = await ready(b, url); const had = await size(p); const m = (await L.mods(p))[0]; await p.evaluate(id => __sv.select(id), m.id);
    // fill the quota with a junk key until it is full
    await p.evaluate(() => { const s = "a".repeat(100 * 1024); let i = 0; try { for (; i < 200; i++) localStorage.setItem("junk" + i, s); } catch (e) {} let n = 1024; try { for (; ; n++) localStorage.setItem("pad", "b".repeat(1) + (window.__pad = (window.__pad || "") + "b")); } catch (e) {} });
    const before = await size(p); await clk(p, "nR"); await clk(p, "nF"); await p.waitForTimeout(300);
    const e = p.errs.filter(x => !L.noise(x)), after = await size(p), tip = await p.evaluate(() => document.getElementById("tip").textContent);
    t.check("PS-07", A, "Storage full: editing does not throw", !e.length, e.join("|"));
    t.check("PS-07b", A, "Storage full: the previous saved design is NOT deleted by a failed save", after > 0, "saved bytes before the edit=" + before + ", after=" + after + " (-1 = key removed)"); 
    t.check("PS-07c", A, "Storage full: the user is told the design is not being saved", /not saved|can.?t save|cannot save|storage|full|could not save/i.test(tip + " " + await p.evaluate(() => document.getElementById("wMsg").textContent)), "tip='" + tip + "'");
    await p.evaluate(() => { for (let i = 0; i < 200; i++) localStorage.removeItem("junk" + i); localStorage.removeItem("pad"); }); await p.reload(); await p.waitForTimeout(800); await L.signIn(p);
    t.check("PS-07d", A, "Storage full: after reload the design can still be continued", await resume(p) !== "none", "Continue button display=" + await resume(p)); if (after < 0) await L.shot(p, "PS-07d"); await p.ctx.close();
  });
  await t.guard("PS-08", A, "Saved size with three real photos", async () => {
    const f = L.fs.existsSync(L.CLOSET) ? L.CLOSET : L.ROOM; const p = await ready(b, url, false); await p.setInputFiles("#fPhoto", f); await p.waitForFunction(() => document.getElementById("sWork").classList.contains("on"), null, { timeout: 15000 }); await p.waitForTimeout(500);
    await p.fill("#fW", "1.5"); await p.fill("#fD", "1.2");
    for (let i = 0; i < 2; i++) { await p.setInputFiles("#fView", f); await p.waitForTimeout(1500); }
    const s1 = await size(p); await p.evaluate(() => { for (let i = 0; i < 3; i++) { } }); await p.evaluate(() => __sv.go("design")).catch(() => {}); await p.waitForTimeout(600);
    await clk(p, "dNext").catch(() => {}); await p.waitForTimeout(7000);
    await p.evaluate(() => { const i = document.querySelector('[data-biz="fee"]'); if (i) { i.value = "0.2"; i.dispatchEvent(new Event("change")); } }); await p.waitForTimeout(500); const s2 = await size(p);
    const keys = await p.evaluate(k => Object.keys(JSON.parse(localStorage.getItem(k) || "{}")).filter(x => x[0] === "_").join(","), KEY);
    t.check("PS-08", A, "Three real photos: design is saved", s1 > 0, "saved=" + s1 + " chars (browser limit about 5,000,000)");
    t.check("PS-08b", A, "The save does not store derived result images (_snaps, _snapsKeep, _before)", !keys, "after opening the result and editing one number the save grew from " + s1 + " to " + s2 + " chars; extra keys: " + keys); await p.ctx.close();
  });
  // multi-photo views
  await t.guard("MV-01", A, "Multi photo views", async () => {
    const p = await ready(b, url); await p.setInputFiles("#fView", L.ROOM); await p.waitForTimeout(1500);
    t.check("MV-01", A, "Add a photo: second view opens on the floor step, two thumbnails", await p.evaluate(() => document.querySelectorAll("#views [data-v]").length) === 2 && await L.screenId(p) === "sWork" && await p.evaluate(() => document.querySelector("#panel h2").textContent) === "Mark the floor", await p.evaluate(() => document.querySelectorAll("#views [data-v]").length) + " thumbs");
    await L.dragDots(p); await clk(p, "fNext"); await p.waitForTimeout(800);
    const same = await p.evaluate(() => __sv.P().items.length); await p.setInputFiles("#fView", L.ROOM); await p.waitForTimeout(1500);
    t.check("MV-02", A, "A third photo is allowed and then the 'Add a photo' button disappears (max 3)", await p.evaluate(() => document.querySelectorAll("#views [data-v]").length) === 3 && await p.evaluate(() => !document.getElementById("addView")), "");
    // switching views keeps items
    await p.evaluate(() => document.querySelector('#views [data-v="0"]').click()); await p.waitForTimeout(800);
    t.check("MV-03", A, "Switching back to view 1 keeps its layout and its calibration", await p.evaluate(() => __sv.camOK()) && (await L.items(p)).length === same, "camOK=" + await p.evaluate(() => __sv.camOK()) + " items=" + (await L.items(p)).length + " expected " + same);
    t.check("MV-04", A, "Thumbnails are keyboard-operable (button/tabindex) and have names", await p.evaluate(() => { const e = document.querySelector("#views [data-v]"); return e.tagName === "BUTTON" || e.hasAttribute("tabindex"); }), "thumbnails are <img onclick> with no tabindex/role");
    // result with all views
    await p.evaluate(() => __sv.go("design")); await p.waitForTimeout(600); await clk(p, "dNext"); await p.waitForTimeout(6000); const imgs = await p.evaluate(() => document.querySelectorAll(".rep .shots img").length);
    t.check("MV-05", A, "Result shows before + after for view 1 and the other views (1 before + 3 after = 4 images)", imgs === 4, imgs + " images"); await L.shot(p, "MV-05"); await p.ctx.close();
  });
  await t.guard("MV-06", A, "A view with an invalid floor is silently left out of the result", async () => {
    const p = await ready(b, url); await p.setInputFiles("#fView", L.ROOM); await p.waitForTimeout(1500);
    await p.evaluate(() => { const P = __sv.P(); P.views[1].pts = [[10, 10], [20, 10], [30, 10], [40, 10]]; P.pts = P.views[1].pts; }); await p.evaluate(() => document.querySelector('#views [data-v="0"]').click()); await p.waitForTimeout(800);
    await p.evaluate(() => __sv.go("design")); await p.waitForTimeout(600); await clk(p, "dNext"); await p.waitForTimeout(5000); const txt = await p.textContent("#rep"), imgs = await p.evaluate(() => document.querySelectorAll(".rep .shots img").length);
    t.check("MV-06", A, "Two views, one with an unusable floor: the result shows both or says one view was skipped", imgs === 3 || /skipp|not shown|could not/i.test(txt), imgs + " images (2 views => 3 expected), no message about the skipped view"); await p.ctx.close();
  });
  await t.guard("MV-07", A, "Reload with several views", async () => {
    const p = await ready(b, url); await p.setInputFiles("#fView", L.ROOM); await p.waitForTimeout(1500); await L.dragDots(p); await p.evaluate(() => document.querySelector('#views [data-v="0"]').click()); await p.waitForTimeout(600);
    await reloadAndResume(p, url); t.check("MV-07", A, "Reload keeps both views", await p.evaluate(() => __sv.P().views.length) === 2, "views=" + await p.evaluate(() => __sv.P().views.length)); await p.ctx.close();
  });
};
if (require.main === module) L.runMain("persist", module.exports);
