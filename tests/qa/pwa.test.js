// (g) service worker / offline
const L = require("./lib"); const A = "pwa";
module.exports = async (b, url, t) => {
  await t.guard("PW-01", A, "SW + offline", async () => {
    const p = await L.open(b, L.VIEWPORTS["iPhone 14"](), url); await p.waitForFunction(() => navigator.serviceWorker.ready.then(() => true), null, { timeout: 10000 }); await p.reload(); await p.waitForTimeout(2000);
    const ctl = await p.evaluate(() => !!navigator.serviceWorker.controller); t.check("PW-01", A, "Service worker installs and controls the page after one reload", ctl, "controller=" + ctl);
    const cached = await p.evaluate(async () => { const ks = await caches.keys(); const c = await caches.open(ks[0]); return (await c.keys()).map(r => new URL(r.url).pathname); });
    t.check("PW-02", A, "Shell files (index, ar, vendor libs, manifest) are cached", ["/index.html", "/ar/index.html", "/vendor/three.min.js", "/vendor/jspdf.umd.min.js", "/manifest.webmanifest"].every(f => cached.includes(f) || (f === "/index.html" && cached.includes("/"))), cached.length + " cached");
    await p.ctx.setOffline(true); await p.reload(); await p.waitForTimeout(1500);
    t.check("PW-03", A, "Offline reload shows the app (sign-in screen)", await p.evaluate(() => !!document.getElementById("signIn")), "");
    await L.signIn(p); await L.toDesign(p);
    t.check("PW-04", A, "Offline: the full flow photo -> floor -> design works", await p.evaluate(() => document.querySelector("#panel h2").textContent) === "Place your shelves", "");
    await p.evaluate(() => document.getElementById("dNext").click()); await p.waitForFunction(() => document.querySelector("#rep .tiles"), null, { timeout: 20000 }).catch(() => {});
    const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 15000 }).catch(() => null), p.evaluate(() => document.getElementById("rPdf").click())]);
    t.check("PW-05", A, "Offline: result and PDF work", !!dl, "");
    const q = await p.goto(url + "ar/index.html").then(r => r && r.status(), e => "ERR " + e.message.slice(0, 60)); await p.waitForTimeout(1200);
    t.check("PW-06", A, "Offline: the AR page loads from cache", q === 200 && await p.evaluate(() => !!document.getElementById("goPrev")), "status=" + q);
    const e = p.errs.filter(x => !L.noise(x) && !/ERR_INTERNET|Failed to load resource/.test(x)); t.check("PW-07", A, "No page errors offline", !e.length, e.join("|"));
    await p.ctx.setOffline(false); await p.ctx.close();
  });
};
if (require.main === module) L.runMain("pwa", module.exports);
