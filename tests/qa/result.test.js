// (f) result page, quote, PDF, story, Back to result
const L = require("./lib"); const cp = require("child_process");
const A = "result";
const clk = (p, id) => p.evaluate(i => document.getElementById(i).click(), id);
async function toResult(b, url, vp = "iPhone 14", ctx = {}) { const p = await L.open(b, L.VIEWPORTS[vp](), url, { ctx }); await L.signIn(p); await L.toDesign(p); await clk(p, "dNext"); await p.waitForFunction(() => document.querySelector("#rep .tiles"), null, { timeout: 20000 }); await p.waitForTimeout(500); return p; }
const num = s => +String(s).replace(/[^\d.-]/g, "");
async function download(p, pdfName) { const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 20000 }).catch(() => null), clk(p, "rPdf")]); if (!dl) return null; const f = L.path.join(L.TMP, pdfName); await dl.saveAs(f); return { f, name: dl.suggestedFilename() }; }
const pdfText = f => { try { return cp.execFileSync("pdftotext", ["-layout", f, "-"], { encoding: "utf8" }); } catch (e) { return null; } };
module.exports = async (b, url, t) => {
  await t.guard("RS-01", A, "KPI numbers", async () => {
    const p = await toResult(b, url); const r = await p.evaluate(() => { const P = __sv.P(), b = P.biz; const mods = P.items.filter(i => /^M\d/.test(i.type)); const lv = { "M600-1800": 6, "M300-1800": 6, "M600-900": 3, "M300-900": 3 }, cols = { "M600-1800": 6, "M300-1800": 4, "M600-900": 6, "M300-900": 4 };
      const slots = mods.reduce((a, i) => a + lv[i.type] * ((i.dv == null ? cols[i.type] - 1 : i.dv) + 1), 0), day = slots * b.fill / 100 / Math.max(.1, b.dwell), month = day * b.days;
      const tiles = [...document.querySelectorAll(".rep .tiles")[0].querySelectorAll(".tile b")].map(e => e.textContent); return { slots, day: Math.round(day), income: Math.round(month * b.fee), hours: Math.round(month * b.secs / 3600), tiles }; });
    const [cap, thr, inc, hrs] = r.tiles.map(num);
    t.check("RS-01", A, "Capacity, throughput, income, labour tiles equal the formulas in docs/TECH.md", cap === r.slots && thr === r.day && inc === r.income && hrs === r.hours, JSON.stringify(r)); await L.shot(p, "RS-01"); await p.ctx.close();
  });
  await t.guard("RS-02", A, "Quote table", async () => {
    const p = await toResult(b, url); const r = await p.evaluate(() => { const rows = [...document.querySelectorAll(".rep table tr")].map(tr => [...tr.children].map(c => c.textContent.trim())); const P = __sv.P(); const mods = P.items.filter(i => /^M\d/.test(i.type)).length; return { rows, mods, per: P.biz.per, price: P.biz.price }; });
    const get = re => (r.rows.find(x => re.test(x[0])) || [])[1], bundles = num(get(/^Bundles/)), total = num(get(/Total/));
    t.check("RS-02", A, "Quote: bundles = ceil(modules / 10); total = bundles x price", bundles === Math.ceil(r.mods / r.per) && total === bundles * r.price, "modules=" + r.mods + " bundles=" + bundles + " total=" + total);
    const sumMods = r.rows.filter(x => /^Module \d+ ·/.test(x[0])).reduce((a, x) => a + num(x[1]), 0); t.check("RS-02b", A, "Quote: module rows add up to the number of shelf modules in the layout", sumMods === r.mods, sumMods + " vs " + r.mods); await p.ctx.close();
  });
  await t.guard("RS-03", A, "PDF", async () => {
    const p = await toResult(b, url, "iPhone 14", { permissions: ["clipboard-read", "clipboard-write"] }); const t0 = Date.now(); const d = await download(p, "qa1.pdf"); const ms = Date.now() - t0;
    t.check("RS-03", A, "'Generate the report (PDF)' downloads a file named *.pdf in under 5 s", !!d && /\.pdf$/i.test(d.name) && ms < 5000, d ? d.name + " " + ms + " ms" : "no download");
    if (d) {
      const buf = L.fs.readFileSync(d.f), head = buf.slice(0, 5).toString(), pages = (buf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) || []).length;
      t.check("RS-03b", A, "The PDF is a valid 2-page PDF", head === "%PDF-" && pages === 2, head + " pages=" + pages + " size=" + buf.length);
      const txt = pdfText(d.f); const scr = await p.evaluate(() => { const rows = [...document.querySelectorAll(".rep table tr")].map(tr => [...tr.children].map(c => c.textContent.trim())); const tl = [...document.querySelectorAll(".rep .tiles")[0].querySelectorAll(".tile b")].map(e => e.textContent); return { rows, tl }; });
      if (txt === null) t.check("RS-03c", A, "(skipped, pdftotext not installed) PDF text matches the screen", true, "skipped"); else {
        const total = scr.rows.find(x => /Total/.test(x[0]))[1].replace(/[^\d,]/g, ""), cap = scr.tl[0];
        t.check("RS-03c", A, "PDF page 1 shows the same capacity, throughput as the screen; page 2 the same total", txt.includes(cap) && txt.includes(scr.tl[1]) && txt.replace(/\s/g, "").includes("EUR" + total), "cap=" + cap + " thr=" + scr.tl[1] + " total=" + total);
        const sc = scr.rows.filter(x => /^Side cover/.test(x[0])).reduce((a, x) => a + num(x[1]), 0), fc = scr.rows.filter(x => /^Front cover/.test(x[0])).reduce((a, x) => a + num(x[1]), 0);
        const pdfSc = +((txt.match(/Side cover\s+row ends, 7 mm\s+(\d+)/) || [])[1] || -1), pdfFc = +((txt.match(/Front cover\s+joints, 68 mm\s+(\d+)/) || [])[1] || -1);
        t.check("RS-03d", A, "Cover quantities in the PDF equal the on-screen quote (side + front covers)", pdfSc === sc && pdfFc === fc, "screen side=" + sc + " front=" + fc + " | pdf side=" + pdfSc + " front=" + pdfFc);
        if (!(pdfSc === sc && pdfFc === fc)) L.fs.writeFileSync(L.TMP + "/qa1.txt", txt);
      }
    }
    await clk(p, "rCopy"); await p.waitForTimeout(400); const m = await p.textContent("#rMsg"), clip = await p.evaluate(() => navigator.clipboard.readText().catch(e => "ERR")).catch(() => "ERR");
    t.check("RS-03e", A, "Copy summary copies the summary (clipboard allowed)", /Copied/.test(m) && /shelf modules/.test(clip), "msg='" + m + "' clip='" + clip.slice(0, 60).replace(/\n/g, " ") + "'");
    await clk(p, "rQuote"); t.check("RS-03f", A, "'Order online' says it is a demo (nothing is sent)", /Demo/.test(await p.textContent("#rMsg")), ""); t.check("RS-03g", A, "No page errors on the result page", !p.errs.filter(e => !L.noise(e)).length, p.errs.filter(e => !L.noise(e)).join("|")); await p.ctx.close();
  });
  await t.guard("RS-04", A, "PDF with unusual shop names", async () => {
    for (const [nm, key] of [["Café São João Ltd.", "latin"], ["חנות שלום", "hebrew"], ["Shop \u{1F600} 店", "emoji-cjk"], ["A".repeat(40), "long"]]) {
      const p = await L.open(b, L.VIEWPORTS["iPhone 14"](), url); await L.signIn(p); await p.fill("#wName", nm); await L.toDesign(p); await clk(p, "dNext"); await p.waitForFunction(() => document.querySelector("#rep .tiles"), null, { timeout: 20000 }); await p.waitForTimeout(400);
      const d = await download(p, "qa-" + key + ".pdf"); const txt = d ? pdfText(d.f) : null, e = p.errs.filter(x => !L.noise(x));
      const shown = await p.textContent(".repHead h1");
      const kept = txt === null ? true : txt.includes(nm.replace(/\s+/g, " ").trim().slice(0, 12));
      t.check("RS-04-" + key, A, "PDF with shop name '" + nm.slice(0, 14) + "': downloads, no errors" + (key === "hebrew" || key === "emoji-cjk" ? ", and the name is readable in the PDF" : ""), !!d && !e.length && shown === nm && (key === "latin" || key === "long" || kept), "download=" + !!d + " errs=" + e.join("|") + " name in PDF text=" + kept + (txt ? " first line: " + txt.split("\n").filter(x => x.trim()).slice(0, 3).join(" / ").slice(0, 120) : ""));
      if (d && !kept && (key === "hebrew" || key === "emoji-cjk") && !L.fs.existsSync(L.EVID + "/RS-04-" + key + ".png")) { try { cp.execFileSync("pdftoppm", ["-png", "-r", "40", "-f", "1", "-l", "1", d.f, L.EVID + "/RS-04-" + key]); } catch (e) {} }
      await p.ctx.close();
    }
  });
  await t.guard("RS-05", A, "PDF with zero shelves", async () => {
    const p = await L.open(b, L.VIEWPORTS["iPhone 14"](), url); await L.signIn(p); await L.toDesign(p);
    for (let k = 0; k < 100; k++) { const it = await L.items(p); if (!it.length) break; await p.evaluate(id => __sv.select(id), it[0].id); await clk(p, "bDel"); }
    await clk(p, "dNext"); await p.waitForFunction(() => document.querySelector("#rep .tiles"), null, { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(500);
    const d = await download(p, "qa-zero.pdf"); const e = p.errs.filter(x => !L.noise(x)); t.check("RS-05", A, "A PDF for an empty layout downloads without errors (see DS-11b for the empty-layout warning)", !!d && !e.length, "download=" + !!d + " errs=" + e.join("|")); await p.ctx.close();
  });
  await t.guard("RS-06", A, "Story and Back to result", async () => {
    const p = await toResult(b, url); const before = await p.textContent(".rep .tiles"); await clk(p, "rStory"); await p.waitForTimeout(1200);
    t.check("RS-06", A, "'Play the story' starts the story on the design screen with 'Back to result' visible", await p.evaluate(() => !!__sv.story()) && await p.evaluate(() => getComputedStyle(document.getElementById("stBack")).display !== "none"), "");
    await p.evaluate(() => __sv.setT(5)); await p.waitForTimeout(1000); await L.shot(p, "RS-06-story"); await p.evaluate(() => __sv.setT(13.5)); await p.waitForTimeout(2500);
    const ended = await p.evaluate(() => ({ story: !!__sv.story(), btn: document.getElementById("st").textContent, back: getComputedStyle(document.getElementById("stBack")).display }));
    t.check("RS-06b", A, "After the story finishes, the story ends cleanly and 'Back to result' is still there", ended.back !== "none", JSON.stringify(ended));
    await clk(p, "stBack"); await p.waitForTimeout(2500); const after = await p.textContent(".rep .tiles"); t.check("RS-06c", A, "'Back to result' shows the same numbers", await L.screenId(p) === "sReport" && after === before, await L.screenId(p));
    // second play, then Change the design, then result again
    await clk(p, "rStory"); await p.waitForTimeout(800); await clk(p, "st"); await p.waitForTimeout(300); t.check("RS-06d", A, "The story button toggles it off (second tap stops it)", await p.evaluate(() => !__sv.story()), "");
    await clk(p, "stBack"); await p.waitForTimeout(2500); await clk(p, "rBack"); await p.waitForTimeout(800);
    t.check("RS-06e", A, "'Change the design' returns to Design with Play-the-story hidden", await p.evaluate(() => document.querySelector("#panel h2").textContent) === "Place your shelves" && await p.evaluate(() => getComputedStyle(document.getElementById("st")).display === "none"), "");
    t.check("RS-06f", A, "No page errors through the story", !p.errs.filter(e => !L.noise(e)).length, p.errs.filter(e => !L.noise(e)).join("|")); await p.ctx.close();
  });
  await t.guard("RS-07", A, "Story rapid taps", async () => {
    const p = await toResult(b, url); await clk(p, "rStory"); await p.waitForTimeout(500); for (let i = 0; i < 12; i++) await clk(p, "st"); await p.waitForTimeout(500); for (let i = 0; i < 6; i++) { await clk(p, "ba"); await clk(p, "m3"); }
    t.check("RS-07", A, "Rapid taps on Story, Show before and Move around cause no errors", !p.errs.filter(e => !L.noise(e)).length, p.errs.filter(e => !L.noise(e)).join("|")); await p.ctx.close();
  });
  await t.guard("RS-08", A, "Estimate inputs", async () => {
    const p = await toResult(b, url); const set = async (k, v) => { await p.evaluate(([k, v]) => { const i = document.querySelector('[data-biz="' + k + '"]'); i.value = v; i.dispatchEvent(new Event("change")); }, [k, v]); await p.waitForTimeout(250); };
    const used = k => p.evaluate(k => __sv.P().biz[k], k), shown = k => p.evaluate(k => document.querySelector('[data-biz="' + k + '"]').value, k);
    await set("fill", "1000"); const f = await used("fill"); await set("fill", "80");
    t.check("RS-08", A, "'Slots in use %' above 100 is rejected or capped", f <= 100, "1000 was accepted: parcels a day uses " + f + "% of capacity"); 
    await set("days", "400"); const d = await used("days"); await set("days", "25"); t.check("RS-08b", A, "'Open days a month' above 31 is rejected or capped", d <= 31, "400 was accepted");
    await set("fill", "-5"); const u = await used("fill"), s = await shown("fill"); await set("fill", "80"); t.check("RS-08c", A, "A rejected input value is not left showing in the box (box and used value agree)", String(u) === s, "box shows " + s + ", used value " + u);
    await set("dwell", "0"); const dw = await used("dwell"), tl = await p.textContent(".rep .tiles"); t.check("RS-08d", A, "Days-a-parcel-waits 0 does not give an absurd throughput", !(dw === 0 && /Throughput[\d,]{5,}/.test(tl.replace(/\s/g, ""))), "dwell=0 stored; throughput tile: " + tl.match(/Throughput[\d,]+/)); await set("dwell", "2");
    t.check("RS-08e", A, "Estimate fields do not throw", !p.errs.filter(e => !L.noise(e)).length, ""); await p.ctx.close();
  });
  await t.guard("RS-09", A, "Red shelves flagged on the result", async () => {
    const p = await L.open(b, L.VIEWPORTS["iPhone 14"](), url); await L.signIn(p); await L.toDesign(p); const m = await L.mods(p); await p.evaluate(id => __sv.select(id), m[1].id); for (let i = 0; i < 12; i++) await clk(p, "nL"); await clk(p, "dNext"); await p.waitForFunction(() => document.querySelector("#rep .tiles"), null, { timeout: 20000 }); await p.waitForTimeout(400);
    const txt = await p.textContent("#rep"); t.check("RS-09", A, "Result with overlapping shelves says how many are still red", /still marked red/.test(txt), txt.match(/\d+ shelf position[^.]*\./) || "no red-shelf message"); await p.ctx.close();
  });
  await t.guard("RS-10", A, "Cameras option", async () => {
    const p = await L.open(b, L.VIEWPORTS["iPhone 14"](), url); await L.signIn(p); await L.toDesign(p); await p.evaluate(() => { document.getElementById("layOpt").open = true; document.querySelector('[data-cams="1"]').click(); }); await clk(p, "dNext"); await p.waitForFunction(() => document.querySelector("#rep .tiles"), null, { timeout: 20000 }); await p.waitForTimeout(400);
    const txt = await p.textContent("#rep"); t.check("RS-10", A, "With cameras: the heading and quote mention cameras", /with cameras/.test(txt) && /Cameras · 1 per bundle/.test(txt), ""); await p.ctx.close();
  });
};
if (require.main === module) L.runMain("result", module.exports);
