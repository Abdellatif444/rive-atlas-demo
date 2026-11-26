// Portfolio Rive Atlas : vidéo de démonstration du site en ligne et 4 captures nettes.
// Usage (sur GitHub Actions) : node record.js <url> <dossier de sortie>
// Deux formats : ordinateur 1280 x 720 et téléphone 390 x 844. Aucune donnée personnelle, aucun compte.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");

const pause = (p, ms) => p.waitForTimeout(ms);

async function smoothScroll(page, from, to, ms) {
  const steps = Math.round(ms / 50);
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, e = t * t * (3 - 2 * t);
    await page.evaluate(y => scrollTo(0, y), from + (to - from) * e);
    await pause(page, 50);
  }
}

async function run(name, viewport, mobile, url, out) {
  const browser = await chromium.launch();
  const dir = path.join(out, "brut_" + name);
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile, recordVideo: { dir, size: viewport } });
  const page = await ctx.newPage();
  const t0 = Date.now();
  await page.goto(url, { waitUntil: "load" });
  await pause(page, 2500);
  const loadedAt = (Date.now() - t0) / 1000;
  const shot = n => page.screenshot({ path: path.join(out, `${name}_${n}.png`) });
  await shot("1_accueil");
  const story = await page.evaluate(() => { const s = document.getElementById("story"); return { top: s.offsetTop, len: s.offsetHeight - innerHeight }; });
  // survol : du ciel au toit, puis à la coupe
  await smoothScroll(page, 0, story.top + story.len * 0.97, 18000);
  await pause(page, 2000);
  await shot("2_coupe");
  // logement 403
  const spot = page.locator(".hs", { hasText: "403" });
  if (!mobile) { await spot.hover(); await pause(page, 1500); }
  await spot.click(); await pause(page, 2500);
  await shot("3_fiche_403");
  const thumbs = page.locator("#pThumbs button");
  if (await thumbs.count() > 1) { await thumbs.nth(1).click(); await pause(page, 1800); await thumbs.nth(0).click(); await pause(page, 800); }
  await page.locator("#pClose").click(); await page.mouse.move(5, 5); await pause(page, 800);
  // côté rue, puis la liste des logements
  const rue = await page.evaluate(() => document.getElementById("rue").offsetTop);
  await smoothScroll(page, await page.evaluate(() => scrollY), rue, 2500);
  await pause(page, 3000);
  const liste = await page.evaluate(() => document.getElementById("liste").offsetTop);
  await smoothScroll(page, rue, liste, 1500);
  await page.evaluate(() => { document.querySelector("#liste details").open = true; });
  await pause(page, 1200);
  await shot("4_liste");
  await smoothScroll(page, liste, liste + (mobile ? 500 : 350), 1500);
  await pause(page, 1500);
  const total = (Date.now() - t0) / 1000;
  await ctx.close();
  const webm = fs.readdirSync(dir).find(f => f.endsWith(".webm"));
  fs.renameSync(path.join(dir, webm), path.join(out, `${name}.webm`));
  fs.appendFileSync(path.join(out, "timing.txt"), `${name} debut_utile=${loadedAt.toFixed(1)} total=${total.toFixed(1)}\n`);
  await browser.close();
}

(async () => {
  const [url, out] = process.argv.slice(2);
  fs.mkdirSync(out, { recursive: true });
  await run("ordinateur", { width: 1280, height: 720 }, false, url, out);
  await run("telephone", { width: 390, height: 844 }, true, url, out);
  console.log(fs.readFileSync(path.join(out, "timing.txt"), "utf8"));
})().catch(e => { console.error(e); process.exit(1); });
