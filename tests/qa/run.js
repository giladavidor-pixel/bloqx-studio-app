// Runs every QA suite twice and prints a table. A failure counts as CONFIRMED only if it fails in both passes.
// Usage: CHROMIUM_PATH=/opt/pw-browsers/chromium npm run test:qa     (PASSES=1 for a quick single pass)
const { spawnSync } = require("child_process"), fs = require("fs"), path = require("path");
const SUITES = ["photo", "floor", "design", "persist", "result", "pwa", "responsive", "ar.qa", "perf"];
const PASSES = +process.env.PASSES || 2, OUT = path.join(__dirname, "out"); fs.mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2).length ? process.argv.slice(2) : SUITES;
for (let pass = 1; pass <= PASSES; pass++) for (const s of only) {
  process.stdout.write("pass " + pass + " " + s + " ... ");
  const r = spawnSync("node", [path.join(__dirname, s + ".test.js")], { env: { ...process.env, QA_PASS: String(pass), QA_EVIDENCE: pass === 1 ? "1" : "0" }, encoding: "utf8", timeout: 900000 });
  console.log((r.stdout || "").trim().split("\n").pop());
}
const rows = [], confirmed = [];
for (const s of only) {
  const rd = n => { try { return JSON.parse(fs.readFileSync(path.join(OUT, (s === "ar.qa" ? "ar" : s) + "." + n + ".json"))); } catch (e) { return null; } };
  const runs = Array.from({ length: PASSES }, (_, i) => rd(i + 1)).filter(Boolean); if (!runs.length) { rows.push([s, "-", "-", "-", "-"]); continue; }
  const ids = [...new Set(runs.flatMap(r => r.checks.map(c => c.id)))]; let pass = 0, conf = 0, flaky = 0;
  for (const id of ids) { const res = runs.map(r => r.checks.filter(c => c.id === id)).map(a => a.length ? a.every(c => c.pass) : null); const fails = res.filter(x => x === false).length;
    if (!fails) pass++; else if (fails === runs.length) { conf++; confirmed.push({ suite: s, id, detail: (runs[0].checks.find(c => c.id === id && !c.pass) || {}).detail, title: (runs[0].checks.find(c => c.id === id && !c.pass) || {}).title }); } else flaky++; }
  rows.push([s, ids.length, pass, conf, flaky]);
}
console.log("\nSuite        checks  pass  CONFIRMED-FAIL  flaky");
for (const r of rows) console.log(String(r[0]).padEnd(12), String(r[1]).padStart(6), String(r[2]).padStart(5), String(r[3]).padStart(15), String(r[4]).padStart(6));
fs.writeFileSync(path.join(OUT, "confirmed.json"), JSON.stringify(confirmed, null, 1));
console.log("\nConfirmed failures (failed in all " + PASSES + " passes):"); for (const c of confirmed) console.log(" - " + c.id + " " + c.title + "\n     " + String(c.detail).slice(0, 200));
console.log("\nDetails: tests/qa/out/*.json, evidence: docs/qa-evidence/");
