// (a) photo edge cases + (i) errors on the first screens
const L = require("./lib");
const fresh = async (b, url, vp = "iPhone 14") => { const p = await L.open(b, L.VIEWPORTS[vp](), url); await L.signIn(p); return p; };
const state = p => p.evaluate(() => ({ scr: (document.querySelector(".screen.on") || {}).id, msg: document.getElementById("wMsg").textContent, iw: window.__sv.P() && window.__sv.P().iw, ih: window.__sv.P() && window.__sv.P().ih, len: window.__sv.P() && window.__sv.P().photo.length }));
async function jpegWithExif(b, orientation) { // 300x200 image with EXIF orientation tag
  const f = await L.makeImage(b, 300, 200, "image/jpeg", "exif-src.jpg", .9), buf = L.fs.readFileSync(f);
  const tiff = Buffer.from([0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0]);
  const app1 = Buffer.concat([Buffer.from("Exif\0\0"), tiff]), len = Buffer.alloc(2); len.writeUInt16BE(app1.length + 2);
  const out = Buffer.concat([buf.slice(0, 2), Buffer.from([0xff, 0xe1]), len, app1, buf.slice(2)]); const o = L.path.join(L.TMP, "exif" + orientation + ".jpg"); L.fs.writeFileSync(o, out); return o;
}
module.exports = async (b, url, t) => {
  const A = "photo";
  const files = {};
  L.fs.writeFileSync(L.TMP + "/notimg.txt", "hello"); L.fs.writeFileSync(L.TMP + "/corrupt.jpg", Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from("garbage")]));
  L.fs.writeFileSync(L.TMP + "/fake.heic", "not really heic"); L.fs.writeFileSync(L.TMP + "/doc.pdf", "%PDF-1.4 fake");
  L.fs.writeFileSync(L.TMP + "/corrupt.webm", Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.from("garbage garbage")]));

  await t.guard("PH-01", A, "Huge 8000x6000 JPEG opens, is downscaled to <=1600 px and reaches the floor step", async () => {
    const f = await L.makeImage(b, 8000, 6000, "image/jpeg", "huge.jpg"); const p = await fresh(b, url); const t0 = Date.now();
    await p.setInputFiles("#fPhoto", f);
    const ok = await p.waitForFunction(() => document.getElementById("sWork").classList.contains("on"), null, { timeout: 30000 }).then(() => true, () => false);
    const s = await state(p), ms = Date.now() - t0;
    t.check("PH-01", A, "Huge 8000x6000 JPEG opens, is downscaled to <=1600 px and reaches the floor step", ok && Math.max(s.iw, s.ih) <= 1600, JSON.stringify(s) + " " + ms + "ms");
    t.check("PH-01b", A, "Huge photo is processed in under 10 s (headless, software)", ms < 10000, ms + " ms");
    t.check("PH-01c", A, "No page errors with a huge photo", !p.errs.filter(e => !L.noise(e)).length, p.errs.filter(e => !L.noise(e)).join("|")); await p.ctx.close();
  });
  await t.guard("PH-02", A, "Tiny 10x10 PNG is rejected or warned about", async () => {
    const f = await L.makeImage(b, 10, 10, "image/png", "tiny.png"); const p = await fresh(b, url); await p.setInputFiles("#fPhoto", f); await p.waitForTimeout(1500);
    const s = await state(p), warn = await p.evaluate(() => document.getElementById("tip").textContent + "|" + document.getElementById("wMsg").textContent);
    t.check("PH-02", A, "Tiny 10x10 PNG is rejected or warned about", !(s.scr === "sWork" && !/small|low|resolution|tiny/i.test(warn)), "went on to " + s.scr + " with a " + s.iw + "x" + s.ih + " photo, warning='" + warn + "'");
    if (s.scr === "sWork") await L.shot(p, "PH-02"); await p.ctx.close();
  });
  await t.guard("PH-03", A, "Non-image file gives a clear error and stays on the welcome screen", async () => {
    const p = await fresh(b, url); await p.setInputFiles("#fPhoto", L.TMP + "/notimg.txt"); await p.waitForTimeout(1200); const s = await state(p);
    t.check("PH-03", A, "Non-image .txt gives a clear error and stays on the welcome screen", s.scr === "sWelcome" && /Could not open/.test(s.msg), JSON.stringify(s)); await p.ctx.close();
  });
  await t.guard("PH-04", A, "Corrupt JPEG gives an error and recovery with a good photo works", async () => {
    const p = await fresh(b, url); await p.setInputFiles("#fPhoto", L.TMP + "/corrupt.jpg"); await p.waitForTimeout(1200); const s = await state(p);
    t.check("PH-04", A, "Corrupt JPEG gives a clear error and stays on the welcome screen", s.scr === "sWelcome" && /Could not open/.test(s.msg), JSON.stringify(s));
    await p.setInputFiles("#fPhoto", L.ROOM); await p.waitForTimeout(1500); const s2 = await state(p);
    t.check("PH-04b", A, "After an error, a good photo still works", s2.scr === "sWork", JSON.stringify(s2));
    await p.ctx.close();
  });
  await t.guard("PH-05", A, "HEIC-named file shows the HEIC help text", async () => {
    const p = await fresh(b, url); await p.setInputFiles("#fPhoto", { name: "IMG_1.HEIC", mimeType: "image/heic", buffer: Buffer.from("x") }); await p.waitForTimeout(1200); const s = await state(p);
    t.check("PH-05", A, "HEIC-named file shows the HEIC help text", /HEIC/.test(s.msg) && s.scr === "sWelcome", JSON.stringify(s)); await p.ctx.close();
  });
  await t.guard("PH-06", A, "Video: frame picker opens, a frame is used, floor screen shows", async () => {
    const p = await fresh(b, url); await p.setInputFiles("#fPhoto", L.VIDEO);
    await p.waitForSelector("#vid", { state: "visible" }); await p.waitForFunction(() => document.getElementById("vidEl").videoWidth > 0, null, { timeout: 8000 });
    await p.fill("#vidSeek", "500"); await p.waitForTimeout(400); await p.evaluate(() => document.getElementById("vidUse").click()); await p.waitForTimeout(1500);
    const s = await state(p); t.check("PH-06", A, "Video: frame picker opens, a frame is used, floor screen shows", s.scr === "sWork" && s.iw > 0, JSON.stringify(s)); await p.ctx.close();
  });
  await t.guard("PH-07", A, "Video: Cancel closes the picker and keeps the welcome screen", async () => {
    const p = await fresh(b, url); await p.setInputFiles("#fPhoto", L.VIDEO); await p.waitForSelector("#vid", { state: "visible" }); await p.waitForTimeout(500);
    await p.evaluate(() => document.getElementById("vidNo").click()); await p.waitForTimeout(300);
    const s = await state(p), vis = await p.evaluate(() => getComputedStyle(document.getElementById("vid")).display);
    t.check("PH-07", A, "Video Cancel closes the picker, stays on welcome", vis === "none" && s.scr === "sWelcome", vis + " " + s.scr);
    await p.setInputFiles("#fPhoto", L.VIDEO); await p.waitForTimeout(800);
    t.check("PH-07b", A, "The same video can be picked again after Cancel", await p.evaluate(() => getComputedStyle(document.getElementById("vid")).display) === "block", ""); await p.ctx.close();
  });
  await t.guard("PH-08", A, "Corrupt video shows a message and the picker can be closed", async () => {
    const p = await fresh(b, url); await p.setInputFiles("#fPhoto", { name: "bad.webm", mimeType: "video/webm", buffer: L.fs.readFileSync(L.TMP + "/corrupt.webm") }); await p.waitForTimeout(1500);
    const msg = await p.textContent("#vidMsg"); t.check("PH-08", A, "Corrupt video shows a message", /cannot open|Could not|not ready/i.test(msg), "msg='" + msg + "'");
    await p.evaluate(() => document.getElementById("vidUse").click()); await p.waitForTimeout(300); const s = await state(p);
    t.check("PH-08b", A, "'Use this frame' on a broken video does not move on to the floor step", s.scr === "sWelcome", JSON.stringify(s));
    await p.evaluate(() => document.getElementById("vidNo").click()); await p.ctx.close();
  });
  await t.guard("PH-09", A, "Real closet photo (portrait, messy) opens and reaches the floor step", async () => {
    if (!L.fs.existsSync(L.CLOSET)) { t.check("PH-09", A, "closet photo present (skipped: file missing)", true, "skipped"); return; }
    const p = await fresh(b, url, "iPhone 14"); await p.setInputFiles("#fPhoto", L.CLOSET); await p.waitForTimeout(1800); const s = await state(p);
    t.check("PH-09", A, "Real closet photo opens and reaches the floor step", s.scr === "sWork" && s.ih > s.iw, JSON.stringify(s)); await p.ctx.close();
  });
  await t.guard("PH-10", A, "EXIF-rotated JPEG (orientation 6) is shown upright (portrait)", async () => {
    const f = await jpegWithExif(b, 6); const p = await fresh(b, url); await p.setInputFiles("#fPhoto", f); await p.waitForTimeout(1500); const s = await state(p);
    t.check("PH-10", A, "EXIF orientation 6 (300x200 stored) becomes portrait 200x300", s.iw === 200 && s.ih === 300, JSON.stringify(s)); await p.ctx.close();
  });
  await t.guard("PH-11", A, "Dropping a non-image/video file on the drop zone gives feedback", async () => {
    const p = await fresh(b, url);
    await p.evaluate(() => { const dt = new DataTransfer(); dt.items.add(new File(["%PDF"], "plan.pdf", { type: "application/pdf" })); const z = document.getElementById("wPhoto"); z.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true })); });
    await p.waitForTimeout(500); const s = await state(p);
    t.check("PH-11", A, "Dropping a PDF on the drop zone gives a message (not a silent no-op)", !!s.msg, "message='" + s.msg + "'"); if (!s.msg) await L.shot(p, "PH-11"); await p.ctx.close();
  });
  await t.guard("PH-12", A, "Transparent PNG is not turned black", async () => {
    const pg = await b.newPage(); const d = await pg.evaluate(() => { const c = document.createElement("canvas"); c.width = 800; c.height = 600; const x = c.getContext("2d"); x.fillStyle = "#c33"; x.fillRect(100, 100, 100, 100); return c.toDataURL("image/png").split(",")[1]; }); await pg.close();
    L.fs.writeFileSync(L.TMP + "/alpha.png", Buffer.from(d, "base64"));
    const p = await fresh(b, url); await p.setInputFiles("#fPhoto", L.TMP + "/alpha.png"); await p.waitForTimeout(1500);
    const px = await p.evaluate(() => new Promise(r => { const i = new Image(); i.onload = () => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d"); x.drawImage(i, 0, 0); r(Array.from(x.getImageData(700, 500, 1, 1).data)); }; i.src = window.__sv.P().photo; }));
    t.check("PH-12", A, "Transparent PNG background becomes white/neutral, not black", px[0] + px[1] + px[2] > 100, "pixel(700,500)=" + px.join(",")); await p.ctx.close();
  });
  await t.guard("PH-13", A, "Same photo selected twice in a row works (input is reset)", async () => {
    const p = await fresh(b, url); await p.setInputFiles("#fPhoto", L.ROOM); await p.waitForTimeout(1200); await p.evaluate(() => document.querySelector('#steps [data-go="photo"]').click()); await p.waitForTimeout(300);
    await p.setInputFiles("#fPhoto", L.ROOM); await p.waitForTimeout(1200); t.check("PH-13", A, "Same photo twice works", await L.screenId(p) === "sWork", await L.screenId(p)); await p.ctx.close();
  });
  await t.guard("PH-14", A, "Logo: non-image logo gives a message, valid logo shows", async () => {
    const p = await fresh(b, url); await p.setInputFiles("#fLogo", L.TMP + "/notimg.txt"); await p.waitForTimeout(800); const m = await p.textContent("#wMsg");
    t.check("PH-14", A, "Non-image logo gives a message", /Could not open/.test(m), "msg='" + m + "'");
    await p.setInputFiles("#fLogo", L.ROOM); await p.waitForTimeout(800); t.check("PH-14b", A, "Valid logo is shown", await p.evaluate(() => getComputedStyle(document.getElementById("wLogoImg")).display) === "block", ""); await p.ctx.close();
  });
  await t.guard("PH-15", A, "Console / page errors and failed requests on welcome and sign screens", async () => {
    const p = await L.open(b, L.VIEWPORTS["iPhone 14"](), url); await p.waitForTimeout(500); await L.signIn(p); await p.waitForTimeout(800);
    const e = p.errs.filter(x => !L.noise(x)), f = p.fails.filter(x => !/\.glb/.test(x));
    t.check("PH-15", A, "No console/page errors on the sign-in and welcome screens", !e.length, e.join("|")); t.check("PH-15b", A, "No failed requests other than the known missing .glb models", !f.length, f.join("|"));
    t.check("PH-15c", A, "Known: 5 missing .glb models give 404 on every load", !p.fails.some(x => /\.glb/.test(x)), p.fails.filter(x => /\.glb/.test(x)).length + " x 404 for models (documented in app/models/README.md)");
    await p.ctx.close();
  });
};
if (require.main === module) L.runMain("photo", module.exports);
