// Klicktests gegen die Live-Demo (lokal, ohne Server/Datenbank).
// Start: npm run e2e   (nutzt das installierte Chrome; optional CHROME_PATH setzen)
// Prüft je Rolle jeden Bereich und jeden Reiter auf Programmfehler und Fehlermeldungen
// und spielt einige Kernabläufe durch.
import { chromium } from "playwright-core";
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const ONLY = process.argv[2]; // optional: nur ein Testname

// --- kleiner statischer Server ---
const server = http.createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !(await stat(f)).isFile()) throw 0;
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
    res.end(await readFile(f));
  } catch { res.writeHead(404); res.end("nicht gefunden"); }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const BASE = `http://127.0.0.1:${server.address().port}`;

const CHROME = process.env.CHROME_PATH || ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => existsSync(p));
if (!CHROME) { console.error("Kein Chrome/Edge gefunden – CHROME_PATH setzen."); process.exit(1); }
const browser = await chromium.launch({ executablePath: CHROME, headless: true });

const results = [];
const ERR_TEXT = /Nicht gefunden|Fehler beim|Unbekannte Route|failed to fetch|\bundefined\b|\bNaN\b|Cannot read|is not a function|Nicht berechtigt/;
// bekannte, gewollte Hinweise
const ALLOWED = [/In der Live-Demo nicht verfügbar/];

async function openDemo(role, lang = "de") {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: lang, acceptDownloads: true });
  const page = await ctx.newPage();
  const problems = [];
  page.on("pageerror", (e) => problems.push("Programmfehler: " + e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) problems.push("Konsole: " + m.text().slice(0, 200)); });
  await page.goto(`${BASE}/index.html?demo=1&role=${role}`);
  await page.locator(".topnav-btn").first().waitFor({ timeout: 20000 });
  // Einführungstour schließen, falls offen
  await page.waitForTimeout(800); // Einführungstour erscheint verzögert
  const end = page.getByRole("button", { name: "Beenden", exact: true });
  if (await end.isVisible().catch(() => false)) await end.click();
  return { ctx, page, problems };
}

// Menü oben (seit 11c40db): Bereich anklicken öffnet ein Klappmenü mit den Reitern
async function openWs(page, ws) {
  await page.locator(".topnav-btn:visible").filter({ hasText: ws }).first().click();
  await page.locator(".topnav-link:visible").first().waitFor({ timeout: 10000 });
}
async function goTo(page, ws, tab) {
  await openWs(page, ws);
  const link = page.locator(".topnav-link").filter({ hasText: new RegExp("^" + tab + "$") }).first();
  if (await link.count()) await link.click(); else await page.locator(".topnav-link").first().click();
  const t = page.locator("main [role=tab]").filter({ hasText: new RegExp("^" + tab + "$") }).first();
  await t.waitFor({ timeout: 10000 });
  if ((await t.getAttribute("aria-selected")) !== "true") await t.click();
  await page.waitForTimeout(500);
}

async function test(name, fn) {
  if (ONLY && !name.includes(ONLY)) return;
  const t0 = Date.now();
  try { await fn(); results.push({ name, ok: true, ms: Date.now() - t0 }); console.log(`✔ ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s)`); }
  catch (e) { results.push({ name, ok: false, err: e.message }); console.log(`✘ ${name}\n   ${e.message.split("\n").join("\n   ")}`); }
}

async function crawl(role, minTabs) {
  const { ctx, page, problems } = await openDemo(role);
  const found = []; let tabs = 0;
  const wsNames = await page.locator(".topnav-btn:visible").allTextContents();
  for (const ws of wsNames.map((s) => s.trim())) {
    await openWs(page, ws);
    await page.locator(".topnav-link:visible").first().click();
    await page.waitForTimeout(300);
    const tabNames = (await page.locator("main [role=tab]").allTextContents()).map((s) => s.trim());
    for (const tn of tabNames) {
      const before = problems.length;
      const tab = page.locator("main [role=tab]").filter({ hasText: tn }).first();
      if (!(await tab.count())) continue;
      tabs++;
      await tab.click();
      await page.waitForTimeout(450);
      const lines = (await page.locator("main").innerText()).split("\n").filter((l) => ERR_TEXT.test(l) && !ALLOWED.some((a) => a.test(l)));
      const errs = problems.slice(before);
      if (lines.length || errs.length) found.push(`${ws} › ${tn}: ${[...errs, ...lines.slice(0, 2)].join(" | ")}`);
    }
  }
  await ctx.close();
  if (tabs < minTabs) found.push(`nur ${tabs} Reiter gefunden (erwartet mindestens ${minTabs})`);
  if (found.length) throw new Error(found.join("\n"));
}

// --- Rundgänge über alle Reiter ---
await test("Rundgang Admin", () => crawl("admin", 80));
await test("Rundgang Abteilungsleitung", () => crawl("manager", 80));
await test("Rundgang Mitarbeitende", () => crawl("member", 30));

// --- Kernabläufe ---
await test("Aufgabe anlegen", async () => {
  const { ctx, page, problems } = await openDemo("admin");
  await goTo(page, "Eröffnung", "Aufgaben");
  const title = "E2E-Testaufgabe " + Date.now();
  await page.getByRole("button", { name: "+ Aufgabe" }).first().click();
  await page.getByPlaceholder("Titel").first().fill(title);
  await page.locator("main button.btn-primary", { hasText: /^Speichern$/ }).first().click();
  await page.getByText(title).first().waitFor({ timeout: 5000 });
  await ctx.close();
  if (problems.length) throw new Error(problems.join("\n"));
});

await test("Kassenabschluss anlegen", async () => {
  const { ctx, page, problems } = await openDemo("admin");
  await goTo(page, "Finanzen & Einkauf", "Kassenabschluss");
  const rowsBefore = await page.locator("main table tbody tr").count();
  await page.getByRole("button", { name: /Abschluss erfassen/ }).click();
  await page.getByLabel("Wechselgeld zu Beginn").fill("0");
  await page.getByLabel("Barumsatz laut Kasse").fill("0");
  await page.getByRole("button", { name: "Abschluss speichern" }).click();
  await page.waitForTimeout(500);
  const rowsAfter = await page.locator("main table tbody tr").count();
  await ctx.close();
  if (rowsAfter <= rowsBefore) throw new Error(`keine neue Zeile (vorher ${rowsBefore}, nachher ${rowsAfter})`);
  if (problems.length) throw new Error(problems.join("\n"));
});

await test("Dienstplan als Excel herunterladen", async () => {
  const { ctx, page, problems } = await openDemo("admin");
  await goTo(page, "Team", "Dienstplan");
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), page.getByRole("button", { name: /^Excel$/ }).first().click()]);
  const name = dl.suggestedFilename();
  await ctx.close();
  if (!/\.xlsx$/.test(name)) throw new Error("Download ist keine Excel-Datei: " + name);
  if (problems.length) throw new Error(problems.join("\n"));
});

await test("Sprache Englisch und Arabisch laden", async () => {
  const expect = { en: "Today", ar: "اليوم" };
  for (const lang of ["en", "ar"]) {
    const { ctx, page, problems } = await openDemo("admin");
    await page.evaluate((l) => localStorage.setItem("hpoos_ui_lang_choice", l), lang);
    await page.reload();
    await page.locator(".topnav-btn").first().waitFor({ timeout: 20000 });
    await page.waitForTimeout(800);
    const first = (await page.locator(".topnav-btn").first().innerText()).trim();
    const dir = await page.evaluate(() => document.documentElement.dir);
    await ctx.close();
    if (!first.includes(expect[lang])) throw new Error(`${lang}: erster Bereich heißt „${first}“, erwartet „${expect[lang]}“`);
    if (lang === "ar" && dir !== "rtl") throw new Error("ar: Seite nicht von rechts nach links");
    if (problems.length) throw new Error(lang + ": " + problems.join("\n"));
  }
});

await browser.close();
server.close();
const bad = results.filter((r) => !r.ok);
console.log(`\n${results.length - bad.length} von ${results.length} Klicktests bestanden.`);
process.exit(bad.length ? 1 : 0);
