// Bundle app/index.html + vendor libraries into ONE html file (for a Claude artifact or any single-file host).
// Usage: node tools/build-artifact.js [out.html]   (default dist/bloqx-shop-view.html)
const fs = require("fs"), path = require("path");
const APP = path.join(__dirname, "..", "app"), out = process.argv[2] || path.join(__dirname, "..", "dist", "bloqx-shop-view.html");
let h = fs.readFileSync(path.join(APP, "index.html"), "utf8");
h = h.replace(/<script src="(vendor\/[^"]+)"><\/script>/g, (m, f) => "<script>" + fs.readFileSync(path.join(APP, f), "utf8").replace(/<\/script/gi, "<\\/script") + "</script>");
h = h.replace(/<link rel="(manifest|apple-touch-icon|icon)"[^>]*>\n?/g, "");
h = h.replace(/if\("serviceWorker" in navigator[^\n]*\n?/, "");
h = h.replace(/<button id="wAR"[^>]*>[^<]*<\/button>/, ""); // AR page is a separate file
h = h.replace(/<title>([^<]*)<\/title>/, '<title>$1</title>\n<meta name="claude:search" content="Bloq.X Shop View: a phone-friendly planner. Upload a photo or short video of a shop, mark the floor, and see smart shelves placed in the picture. Drag shelves, watch parcels move to the shelves, and get a result page with capacity, estimates and a parts list. Also known as a shelf planner or room visualiser.">');
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, h);
console.log("Wrote " + out + " (" + Math.round(h.length / 1024) + " KB)");
