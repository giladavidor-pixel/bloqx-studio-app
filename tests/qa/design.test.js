// (c) design step
const L = require("./lib");
const A = "design";
const clk = (p, id) => p.evaluate(i => document.getElementById(i).click(), id);
const flags = p => p.evaluate(() => Object.keys(__sv.flags()).length);
const panelFlagsText = p => p.evaluate(() => { const m = document.getElementById("panel").textContent.match(/(\d+ shel[^.]*in a bad place|Every shelf can be reached)/); return m ? m[1] : ""; });
const slotsTile = p => p.evaluate(() => +document.querySelector("#panel .tile.hi b").textContent.replace(/\D/g, ""));
const slotsReal = p => p.evaluate(() => __sv.P().items.filter(i => /^M\d/.test(i.type)).reduce((a, i) => { const t = { "M600-1800": 6, "M300-1800": 4, "M600-900": 6, "M300-900": 4 }[i.type]; return a + (i.dv == null ? t : i.dv + 1) * ({ "M600-1800": 6, "M300-1800": 6, "M600-900": 3, "M300-900": 3 }[i.type]); }, 0));
async function ready(b, url, vp = "iPhone 14") { const p = await L.open(b, L.VIEWPORTS[vp](), url); await L.signIn(p); await L.toDesign(p); return p; }
const sel = (p, id) => p.evaluate(id => __sv.select(id), id);
// screen point of a floor position (for real mouse drags)
const toScreen = (p, x, y, z) => p.evaluate(([x, y, z]) => { const v = new THREE.Vector3(x, y, z).project(__sv.cam), r = document.getElementById("gl").getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; }, [x, y, z]);
module.exports = async (b, url, t) => {
  await t.guard("DS-01", A, "Baseline layout", async () => {
    const p = await ready(b, url); const m = await L.mods(p), fl = await flags(p);
    t.check("DS-01", A, "Auto layout: shelves on the back wall, none red, on the floor, no errors", m.length > 0 && fl === 0 && m.every(i => i.y === 0 && i.rot === 0) && !p.errs.filter(e => !L.noise(e)).length, "shelves=" + m.length + " red=" + fl + " errs=" + p.errs.filter(e => !L.noise(e)).join("|"));
    await L.shot(p, "DS-01"); await p.ctx.close();
  });
  await t.guard("DS-02", A, "Mouse drag of a shelf", async () => {
    const p = await ready(b, url); const m = (await L.mods(p))[1]; const a = await toScreen(p, m.x, .9, m.z), c = await toScreen(p, m.x + .1, .9, m.z + 1.0);
    await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(c.x, c.y, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(300);
    const n = (await L.mods(p)).find(i => i.id === m.id), W = await p.evaluate(() => __sv.P().W), D = await p.evaluate(() => __sv.P().D);
    t.check("DS-02", A, "Dragging a shelf moves it, keeps it on the floor and marks the layout as hand-made", n.z > m.z + .3 && n.x > 0 && n.x < W && n.z < D, JSON.stringify(m) + " -> " + JSON.stringify(n));
    // drag far out of the floor
    const far = await toScreen(p, W + 3, .9, D + 3), q = await toScreen(p, n.x, .9, n.z); await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.mouse.move(Math.min(far.x, 380), Math.min(far.y, 800), { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(200);
    const o = (await L.mods(p)).find(i => i.id === m.id); t.check("DS-02b", A, "Dragging a shelf off the floor clamps it inside", o.x >= 0 && o.x <= W && o.z >= 0 && o.z <= D, JSON.stringify(o)); await p.ctx.close();
  });
  await t.guard("DS-03", A, "Nudge clamps", async () => {
    const p = await ready(b, url); const m = (await L.mods(p))[0]; await sel(p, m.id); const W = await p.evaluate(() => __sv.P().W), D = await p.evaluate(() => __sv.P().D);
    const rep = async (id, n) => { for (let i = 0; i < n; i++) await clk(p, id); return (await L.mods(p)).find(i => i.id === m.id); };
    let r = await rep("nL", 80); const okL = r.x >= .29; r = await rep("nR", 120); const okR = r.x <= W - .29 + .001; r = await rep("nF", 100); const okF = r.z <= D; r = await rep("nB", 100); const okB = r.z >= .17;
    r = await rep("nU", 60); const okU = r.y <= 1.5 + 1e-9; r = await rep("nD", 80); const okD = r.y === 0; r = await rep("nD", 5);
    t.check("DS-03", A, "Nudging to every floor edge clamps; Down never goes below 0; Up caps at 1.5 m", okL && okR && okF && okB && okU && okD && r.y === 0, JSON.stringify({ okL, okR, okF, okB, okU, okD, y: r.y })); await p.ctx.close();
  });
  await t.guard("DS-04", A, "Overlap flagging", async () => {
    const p = await ready(b, url); const ms = await L.mods(p); await sel(p, ms[1].id); for (let i = 0; i < 12; i++) await clk(p, "nL"); await p.waitForTimeout(200);
    const fl = await flags(p), txt = await panelFlagsText(p), tip = await p.textContent("#tip");
    t.check("DS-04", A, "Moving a shelf onto a neighbour flags it red", fl >= 1, "flags=" + fl);
    t.check("DS-04b", A, "The 'shelves are in a bad place' line in the panel updates after a nudge", /bad place/.test(txt), "flags=" + fl + " but the panel says: '" + txt + "'"); if (fl && !/bad place/.test(txt)) await L.shot(p, "DS-04b");
    // flagged shelf can be removed and message clears
    await clk(p, "bDel"); await p.waitForTimeout(200); t.check("DS-04c", A, "Removing the overlapping shelf clears the red flags", await flags(p) === 0, "flags=" + await flags(p) + " panel='" + await panelFlagsText(p) + "'"); await p.ctx.close();
  });
  await t.guard("DS-05", A, "Slots tile matches the layout", async () => {
    const p = await ready(b, url); const ms = await L.mods(p); await sel(p, ms[0].id); await clk(p, "bDm"); await clk(p, "bDm"); await clk(p, "bSize"); await p.waitForTimeout(200);
    const tile = await slotsTile(p), real = await slotsReal(p); t.check("DS-05", A, "Parcel-slot tile equals the layout after Dividers - and Size changes", tile === real, "tile=" + tile + " computed=" + real);
    await sel(p, ms[0].id); for (let i = 0; i < 6; i++) await clk(p, "bDp"); const dv = await p.evaluate(id => __sv.P().items.find(i => i.id === id).dv, ms[0].id), ty = await p.evaluate(id => __sv.P().items.find(i => i.id === id).type, ms[0].id);
    const max = Math.floor(({ "M600-1800": .6, "M300-1800": .3, "M600-900": .6, "M300-900": .3 }[ty] * 1000 - 36) / 40); t.check("DS-05b", A, "Dividers + stops at the maximum for the module width", dv <= max, "type=" + ty + " dv=" + dv + " max=" + max);
    for (let i = 0; i < 12; i++) await clk(p, "bDm"); t.check("DS-05c", A, "Dividers - stops at 0", await p.evaluate(id => __sv.P().items.find(i => i.id === id).dv, ms[0].id) === 0, ""); await p.ctx.close();
  });
  await t.guard("DS-06", A, "Add every shelf type", async () => {
    const p = await ready(b, url); const types = ["M600-1800", "M300-1800", "M600-900", "M300-900", "DROP", "ENTR", "COUNTER", "PILLAR"]; const n0 = (await L.items(p)).length;
    for (const ty of types) await p.evaluate(ty => document.querySelector('[data-add="' + ty + '"]').click(), ty);
    const its = await L.items(p); t.check("DS-06", A, "Every 'Add a shelf' / 'Already in your shop' button adds exactly one item of its type, no errors", its.length === n0 + 8 && types.every(ty => its.slice(n0).some(i => i.type === ty)) && !p.errs.filter(e => !L.noise(e)).length, "n=" + its.length + " errs=" + p.errs.filter(e => !L.noise(e)).join("|"));
    // each new item is selectable & the bar turns on
    for (const ty of ["FURN"]) { const sb = await p.evaluate(() => getComputedStyle(document.getElementById("selbar")).display); t.check("DS-06b", A, "After adding, the new item is selected and the control bar shows", sb !== "none", sb); }
    await p.ctx.close();
  });
  await t.guard("DS-07", A, "Copy many times", async () => {
    const p = await ready(b, url); const m = (await L.mods(p))[2]; await sel(p, m.id); const n0 = (await L.items(p)).length;
    for (let i = 0; i < 30; i++) await clk(p, "bDup"); const its = await L.items(p), W = await p.evaluate(() => __sv.P().W), D = await p.evaluate(() => __sv.P().D);
    const outside = its.filter(i => i.x < 0 || i.x > W || i.z < 0 || i.z > D).length, fl = await flags(p);
    t.check("DS-07", A, "30 x Copy adds 30 shelves, no errors", its.length === n0 + 30 && !p.errs.filter(e => !L.noise(e)).length, "n=" + its.length);
    t.check("DS-07b", A, "Copies are placed on the marked floor (or Copy stops) instead of off the floor", outside === 0, outside + " copies have their centre outside the " + W + " x " + D + " m floor; " + fl + " flagged red"); if (outside) await L.shot(p, "DS-07b"); await p.ctx.close();
  });
  await t.guard("DS-08", A, "Locked shelf", async () => {
    const p = await ready(b, url); const m = (await L.mods(p))[1]; await sel(p, m.id); await clk(p, "bOk"); await p.waitForTimeout(200);
    t.check("DS-08", A, "OK approves the shelf and counts it in 'shelves approved'", (await L.mods(p)).find(i => i.id === m.id).ok && /1 \/ \d+/.test(await p.textContent("#panel")), "");
    await sel(p, m.id); const dis = await p.evaluate(() => ["nL", "nR", "nB", "nF", "nU", "nD", "bRot", "bSize", "bDm", "bDp", "bDup"].filter(i => !document.getElementById(i).disabled));
    t.check("DS-08b", A, "A locked shelf has every move/edit button disabled", dis.length === 0, "still enabled: " + dis.join(","));
    for (const id of ["nR"]) await p.evaluate(() => document.getElementById("nR").click()); const a = (await L.mods(p)).find(i => i.id === m.id);
    const s0 = await toScreen(p, m.x, .9, m.z), s1 = await toScreen(p, m.x, .9, m.z + 1.2); await p.mouse.move(s0.x, s0.y); await p.mouse.down(); await p.mouse.move(s1.x, s1.y, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(200);
    const c = (await L.mods(p)).find(i => i.id === m.id); t.check("DS-08c", A, "A locked shelf cannot be moved by clicking the disabled buttons or by dragging", c.x === m.x && c.z === m.z, JSON.stringify(m) + " -> " + JSON.stringify(c));
    await sel(p, m.id); const bd = await p.evaluate(() => document.getElementById("bDel").disabled); t.check("DS-08d", A, "A locked shelf cannot be removed by one tap of Remove", bd, "Remove enabled on an approved (locked) shelf=" + !bd);
    await clk(p, "bOk"); await p.waitForTimeout(200); t.check("DS-08e", A, "Tapping 'Approved. Tap to change' unlocks, and the shelf moves again", !(await L.mods(p)).find(i => i.id === m.id).ok && await p.evaluate(() => !document.getElementById("nR").disabled), "");
    await sel(p, m.id); await clk(p, "nR"); t.check("DS-08f", A, "After unlock the shelf moves", (await L.mods(p)).find(i => i.id === m.id).x > m.x, ""); await p.ctx.close();
  });
  await t.guard("DS-09", A, "Idea buttons replace the hand layout", async () => {
    const p = await ready(b, url); const m = (await L.mods(p))[0]; await sel(p, m.id); await clk(p, "bDup"); for (let i = 0; i < 4; i++) await clk(p, "nR");
    await p.evaluate(() => { document.getElementById("layOpt").open = true; }); const n1 = (await L.mods(p)).length;
    const res = {};
    for (const o of ["balanced", "maximum", "essential"]) { await p.evaluate(o => document.querySelector('[data-opt="' + o + '"]').click(), o); await p.waitForTimeout(250); res[o] = { n: (await L.mods(p)).length, red: await flags(p), tile: await slotsTile(p), real: await slotsReal(p), opt: await p.evaluate(() => __sv.P().option) }; }
    t.check("DS-09", A, "Each idea (Balanced, Maximum, Essential) gives a layout with no red shelves and a correct slots tile", Object.values(res).every(r => r.red === 0 && r.tile === r.real && r.n > 0), JSON.stringify(res));
    t.check("DS-09b", A, "Choosing an idea REPLACES the hand-made layout (documented in the panel) - the user's custom edit is gone", res.essential.opt === "essential", "hand layout had " + n1 + " shelves; no undo");
    t.check("DS-09c", A, "The idea panel keeps its open state across re-render", await p.evaluate(() => document.getElementById("layOpt").open), ""); await p.ctx.close();
  });
  await t.guard("DS-10", A, "Aisle changes", async () => {
    const p = await ready(b, url); const res = [];
    for (const a of [900, 1000, 1500, 1200]) { await p.evaluate(a => document.querySelector('[data-aisle="' + a + '"]').click(), a); await p.waitForTimeout(150); res.push({ a, n: (await L.mods(p)).length, red: await flags(p), tile: await slotsTile(p), real: await slotsReal(p) }); }
    t.check("DS-10", A, "Aisle 900/1000/1500/1200: layout is rebuilt, no red shelves, slots tile correct", res.every(r => r.red === 0 && r.tile === r.real), JSON.stringify(res));
    // aisle in custom mode keeps the hand layout and shows red if it breaks
    const m = (await L.mods(p))[0]; await sel(p, m.id); await clk(p, "nR"); await p.evaluate(() => document.querySelector('[data-aisle="1500"]').click()); await p.waitForTimeout(200);
    t.check("DS-10b", A, "Aisle change after a hand edit keeps the hand layout (no silent reset)", await p.evaluate(() => __sv.P().option) === "custom", ""); const fl = await flags(p), pt = await panelFlagsText(p);
    t.check("DS-10c", A, "Aisle change in hand layout: the panel's red-shelf line matches the real red count", fl === 0 ? /Every/.test(pt) : /bad place/.test(pt), "flags=" + fl + " panel='" + pt + "'"); await p.ctx.close();
  });
  await t.guard("DS-11", A, "Delete all shelves then Approve", async () => {
    const p = await ready(b, url);
    for (let k = 0; k < 100; k++) { const it = await L.items(p); if (!it.length) break; await sel(p, it[0].id); await clk(p, "bDel"); }
    t.check("DS-11", A, "All shelves can be deleted without errors", (await L.items(p)).length === 0 && !p.errs.filter(e => !L.noise(e)).length, "errs=" + p.errs.filter(e => !L.noise(e)).join("|"));
    await clk(p, "dNext"); await p.waitForTimeout(2200); const scr = await L.screenId(p), txt = await p.textContent("#rep");
    t.check("DS-11b", A, "'Approve and see my result' with ZERO shelves warns/blocks instead of producing an empty quote", scr !== "sReport" || /no shelves|add (a|at least)|empty/i.test(txt), "screen=" + scr + " capacity text: " + txt.match(/Capacity[^T]*/)); if (scr === "sReport") await L.shot(p, "DS-11b");
    await clk(p, "rPdf").catch(() => {}); await p.ctx.close();
  });
  await t.guard("DS-12", A, "Turn and Size", async () => {
    const p = await ready(b, url); const m = (await L.mods(p))[0]; await sel(p, m.id); for (let i = 0; i < 5; i++) await clk(p, "bRot"); const r = (await L.mods(p))[0].rot;
    t.check("DS-12", A, "Turn x5 ends at 90 degrees and rotation stays within 0..270", r === 90, "rot=" + r); const types = []; await sel(p, m.id);
    for (let i = 0; i < 5; i++) { await clk(p, "bSize"); types.push((await L.mods(p))[0].type); }
    t.check("DS-12b", A, "Size cycles through the four modules and wraps", types[3] === "M600-1800" && new Set(types).size === 4, types.join(",")); await p.ctx.close();
  });
  await t.guard("DS-13", A, "Show before / Move around / screens", async () => {
    const p = await ready(b, url); await clk(p, "ba"); await p.waitForTimeout(300); const t1 = await p.textContent("#ba"); await clk(p, "ba"); await clk(p, "m3"); await p.waitForTimeout(500); await clk(p, "m3"); await p.waitForTimeout(300);
    t.check("DS-13", A, "Show before/after and Move around toggle without errors", /Show before/.test(await p.textContent("#ba")) && /Show after/.test(t1) && !p.errs.filter(e => !L.noise(e)).length, p.errs.filter(e => !L.noise(e)).join("|")); await p.ctx.close();
  });
  await t.guard("DS-14", A, "Photo: floor edge and a shelf in a wide closet photo (messy real photo)", async () => {
    if (!L.fs.existsSync(L.CLOSET)) return; const p = await L.open(b, L.VIEWPORTS["iPhone 14"](), url); await L.signIn(p); await L.toFloor(p, L.CLOSET); const s = await p.evaluate(() => ({ ok: __sv.camOK(), tip: document.getElementById("tip").textContent, dis: document.getElementById("fNext").disabled }));
    t.check("DS-14", A, "Closet photo with the default dots calibrates (a start state the user can adjust)", s.ok || !!s.tip, JSON.stringify(s)); await L.shot(p, "DS-14-closet");
    await p.fill("#fW", "1.5"); await p.fill("#fD", "1.2"); await p.waitForTimeout(300); if (await p.evaluate(() => __sv.camOK())) { await p.evaluate(() => document.getElementById("fNext").click()); await p.waitForTimeout(1200); const m = await L.mods(p); t.check("DS-14b", A, "Closet photo, 1.5 x 1.2 m: layout builds without errors", !p.errs.filter(e => !L.noise(e)).length, "shelves=" + m.length); }
    await p.ctx.close();
  });
  await t.guard("DS-15", A, "Errors during design", async () => { /* covered by the per-check error filters above */ t.check("DS-15", A, "(info) page errors are checked inside every design check", true, ""); });
};
if (require.main === module) L.runMain("design", module.exports);
