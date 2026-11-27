// Captures d'écran du jeu construit : node tools/shot.mjs <dossier> [échelle] [salles...]
// Débloque tout, ouvre chaque salle demandée et la capture au milieu de la démonstration du bot.
import { chromium, devices } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const out = process.argv[2] ?? '/tmp/shots';
const scale = Number(process.argv[3] ?? 1);
const rooms = process.argv.slice(4).length ? process.argv.slice(4) : ['1-3', '3-6', '5-9', '6-6', '7-10', '8-10'];
mkdirSync(out, { recursive: true });
const srv = spawn('npx', ['vite', 'preview', '--port', '4318', '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2500));
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM ?? '/opt/pw-browsers/chromium' });

const unlockAll = (page) =>
  page.evaluate(() => {
    const b = window.__bascule;
    const s = b.save();
    for (let w = 1; w <= 8; w++) for (let i = 1; i <= 10; i++) s.rooms[`${w}-${i}`] = { best: 900, bestDeaths: 3, gear: i % 3 !== 0, clean: true };
    s.introsSeen = [1, 2, 3, 4, 5, 6, 7, 8];
  });

async function shootRoom(page, id, file, delay) {
  await page.evaluate((r) => window.__bascule.goto(r), id);
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__bascule.autoplay(true));
  await page.waitForTimeout(delay);
  await page.screenshot({ path: file });
}

const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: scale });
page.on('pageerror', (e) => console.log('ERREUR PAGE', e.message));
await page.goto('http://localhost:4318/');
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/01_titre.png` });
await unlockAll(page);
await page.getByTestId('mondes').click();
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}/02_mondes.png` });
await page.getByTestId('monde-6').click();
await page.waitForTimeout(900);
await page.screenshot({ path: `${out}/03_salles.png` });
for (const [i, id] of rooms.entries()) await shootRoom(page, id, `${out}/1${i}_salle-${id}.png`, 1400);

const phone = await browser.newPage({ ...devices['Pixel 7'], deviceScaleFactor: scale === 1 ? 1 : devices['Pixel 7'].deviceScaleFactor });
await phone.goto('http://localhost:4318/');
await phone.waitForTimeout(1200);
await unlockAll(phone);
await phone.screenshot({ path: `${out}/20_mobile_titre.png` });
await shootRoom(phone, '2-4', `${out}/21_mobile_jeu.png`, 1500);
await phone.setViewportSize({ width: 915, height: 412 });
await shootRoom(phone, '7-6', `${out}/22_mobile_paysage.png`, 1500);
await browser.close();
srv.kill();
console.log('captures dans', out);
