// End-to-end check: two devices on one account, sync both ways, offline use, re-import safety.
// Needs: Firebase emulators running (npm run emulators) and an emulator build being served:
//   VITE_EMULATOR=1 npx vite build --outDir dist-emu && npx vite preview --outDir dist-emu --port 4173
// Usage: node tests/e2e/run.mjs <flight-report.xlsx> [training-record.xlsx] [screenshot dir]
// Use your own exports locally. Never commit them.
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';

const [flightsXlsx, trainingXlsx, shots = 'e2e-shots'] = process.argv.slice(2);
if (!flightsXlsx) { console.error('usage: node tests/e2e/run.mjs flights.xlsx [training.xlsx] [shotdir]'); process.exit(1); }
fs.mkdirSync(shots, { recursive: true });
const URL = 'http://localhost:4173/';
const email = `test${Date.now()}@example.com`, pw = 'secret123';
let failures = 0;
const check = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) failures++; };

const browser = await chromium.launch();
const phone = await browser.newContext({ ...devices['iPhone 13'], serviceWorkers: 'allow' });
const ipad = await browser.newContext({ ...devices['iPad Pro 11 landscape'], serviceWorkers: 'allow' });
const A = await phone.newPage(), B = await ipad.newPage();
for (const [n, p] of [['phone', A], ['ipad', B]]) p.on('pageerror', e => { console.log(`[${n}] pageerror`, e.message); failures++; });
const shot = (p, name, full = false) => p.screenshot({ path: `${shots}/${name}.png`, fullPage: full });
const text = p => p.locator('body').innerText();
// scrolling clock: open it, turn both wheels, Done
async function setTime(p, label, h, m) {
  await p.locator('label.row', { hasText: label }).locator('.timebtn').click();
  const wheels = p.locator('.wheel');
  await wheels.nth(0).evaluate((el, v) => { el.scrollTop = v * 44; el.dispatchEvent(new Event('scroll')); }, h);
  await wheels.nth(1).evaluate((el, v) => { el.scrollTop = v * 44; el.dispatchEvent(new Event('scroll')); }, m);
  await p.waitForTimeout(300);
  await p.locator('.sheet .link', { hasText: 'Done' }).click();
}
const waitText = (p, t, timeout = 15000) => p.getByText(t, { exact: false }).first().waitFor({ timeout });

// ---- device A: create account, import
await A.goto(URL);
await A.getByText('Create account').click();
await A.fill('input[type=email]', email); await A.fill('input[type=password]', pw);
await A.locator('button.btn.pri').click();
await waitText(A, 'Import your EK');
await A.setInputFiles('[data-testid=import]', flightsXlsx);
await waitText(A, 'Total time');
await A.waitForTimeout(1500);
const toast1 = await A.locator('#toast').innerText();
console.log('import:', toast1);
check(/\d+ new/.test(toast1), 'flight import reports new flights');
if (trainingXlsx) {
  await A.goto(URL + '#/more');
  await A.setInputFiles('[data-testid=import]', trainingXlsx);
  await A.waitForTimeout(1500);
  console.log('training import:', await A.locator('#toast').innerText());
}
await A.goto(URL + '#/'); await A.waitForTimeout(800);
await shot(A, 'phone-home', true);

// note on newest flight
await A.goto(URL + '#/flights'); await A.waitForTimeout(500);
await shot(A, 'phone-flights');
await A.locator('main a.row[href^="#/flight/"]').first().click(); await A.waitForTimeout(500);
await A.fill('textarea', 'Gusty crosswind, nice landing');
await A.locator('textarea').blur(); await A.waitForTimeout(1500);
await shot(A, 'phone-flight', true);
const flightUrl = A.url();

// ---- device B: sign in, sees everything
await B.goto(URL);
await B.fill('input[type=email]', email); await B.fill('input[type=password]', pw);
await B.locator('button.btn.pri').click();
await waitText(B, 'Total time');
await B.waitForTimeout(1500);
await A.goto(URL + '#/'); await A.waitForTimeout(800);
const nA = await A.locator('.hero .n').innerText();
const nB = await B.locator('.hero .n').innerText();
check(nA && nA === nB, `same total time on both devices (${nA} / ${nB})`);
await shot(B, 'ipad-home', true);
await B.goto(flightUrl.replace(/^.*#/, URL + '#')); await B.waitForTimeout(1000);
check((await B.locator('textarea').inputValue()) === 'Gusty crosswind, nice landing', 'note written on phone shows on iPad');
await shot(B, 'ipad-flight');

// ---- device A goes offline: app still loads from cache, edits are kept
await A.evaluate(() => navigator.serviceWorker.ready);
await A.goto(flightUrl); await A.waitForTimeout(800);
await phone.setOffline(true);
await A.reload(); await A.waitForTimeout(2500);
check((await text(A)).includes('Offline'), 'phone shows Offline badge after reload with no connection');
check((await A.locator('textarea').inputValue()) === 'Gusty crosswind, nice landing', 'offline: flight and note load from local copy');
await A.locator('main a[href^="#/pilot/"]').first().click(); await A.waitForTimeout(500); // first crew member
const pilotUrl = A.url();
await A.fill('textarea', 'Great captain, likes a short brief');
await A.locator('textarea').blur(); await A.waitForTimeout(800);
await A.goto(URL + '#/pilots'); await A.waitForTimeout(500);
check(!(await text(A)).includes('Great captain'), 'private: pilot note not shown in the list');
await A.goto(pilotUrl); await A.waitForTimeout(500);
check((await A.locator('textarea').inputValue()) === 'Great captain, likes a short brief', 'offline: pilot note saved locally');
await shot(A, 'phone-offline-pilots');

await B.goto(pilotUrl.replace(/^.*#/, URL + '#')); await B.waitForTimeout(1500);
check((await B.locator('textarea').inputValue()) === '', 'iPad does not have the offline edit yet');
await phone.setOffline(false);
let synced = false;
for (let i = 0; i < 20 && !synced; i++) { await B.waitForTimeout(1000); synced = (await B.locator('textarea').inputValue()) === 'Great captain, likes a short brief'; }
check(synced, 'offline edit synced to iPad after phone came back online');
await shot(B, 'ipad-pilot');

// ---- edit on iPad shows on phone (other direction)
await B.fill('textarea', 'Great captain, likes a short brief. Ex RAF.'); await B.locator('textarea').blur();
await A.goto(pilotUrl.replace(/^.*#/, URL + '#'));
synced = false;
for (let i = 0; i < 20 && !synced; i++) { await A.waitForTimeout(1000); synced = (await A.locator('textarea').inputValue()).includes('Ex RAF'); }
check(synced, 'iPad edit synced to phone');

// ---- re-import does not touch notes
await A.goto(URL + '#/more'); await A.waitForTimeout(500);
await A.setInputFiles('[data-testid=import]', flightsXlsx); await A.waitForTimeout(1500);
const toast2 = await A.locator('#toast').innerText();
check(/0 new, 0 updated/.test(toast2), `re-import is a no-op (${toast2})`);
await A.goto(flightUrl.replace(/^.*#/, URL + '#')); await A.waitForTimeout(800);
check((await A.locator('textarea').inputValue()) === 'Gusty crosswind, nice landing', 're-import kept the note');

// ---- custom theme syncs
await B.goto(URL + '#/theme/new'); await B.waitForTimeout(500);
await B.fill('label.row input.v', 'Test theme');
await B.locator('input[type=color]').nth(0).evaluate(el => { el.value = '#330000'; el.dispatchEvent(new Event('input', { bubbles: true })); });
await B.getByText('Save', { exact: true }).click(); await B.waitForTimeout(1500);
await A.goto(URL + '#/more'); await A.waitForTimeout(1500);
const bg = await A.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--acc').trim());
check(bg === '#330000', `custom theme made on iPad applied on phone (${bg})`);

// ---- roster: import a synthetic plan for this month, log one flight from it on the phone
const month = new Date().toISOString().slice(0, 7);
const day = d => `${month}-${String(d).padStart(2, '0')}`;
const rosterPath = `${shots}/roster-test.json`;
fs.writeFileSync(rosterPath, JSON.stringify({ app: 'ek-logbook-roster', month, flights: [
  { date: day(2), flt: '412', from: 'DXB', to: 'SYD', std: '02:15', sta: '16:00', block: 825 },
  { date: day(4), flt: '413', from: 'SYD', to: 'DXB', std: '13:00', sta: '03:30', block: 870 },
] }));
await A.goto(URL + '#/more'); await A.waitForTimeout(400);
await A.setInputFiles('[data-testid=import]', rosterPath); await A.waitForTimeout(1200);
check(/Roster: 2 new/.test(await A.locator('#toast').innerText()), 'roster file imports');
await A.goto(URL + '#/'); await A.waitForTimeout(800);
check((await text(A)).includes('/ 28:15'), 'home shows planned hours for the month');
await A.goto(URL + '#/flights'); await A.waitForTimeout(600);
await shot(A, 'phone-flights-roster');
await A.locator('main button.row').first().click(); await A.waitForTimeout(500);
await A.locator('.row .seg').first().getByText('Aug').click();
await setTime(A, 'Off blocks', 2, 30); await setTime(A, 'On blocks', 16, 10);
await A.locator('.crewname').nth(0).fill('Test Captain');
await A.getByText('Add pilot').click(); await A.locator('.crewname').nth(1).fill('Other Captain');
await A.getByText('Add pilot').click(); await A.locator('.crewname').nth(2).fill('Other FO');
await shot(A, 'phone-log-flight', true);
await A.getByText('Save', { exact: true }).click(); await A.waitForTimeout(1000);
check(/edit-flight|flight\//.test(A.url()) && (await text(A)).includes('Augmenting'), 'logged flight saved with seat');
check((await text(A)).includes('6:50'), 'augmenting stick defaulted to half of block (13:40 -> 6:50)');
await shot(A, 'phone-logged-flight', true);
await B.goto(URL + '#/flights'); await B.waitForTimeout(1500);
check((await B.locator('main button.row').count()) === 1, 'iPad sees the flight as logged (1 planned left)');

// ---- screenshots of the rest
for (const [p, dev] of [[A, 'phone'], [B, 'ipad']]) {
  for (const r of ['', 'training', 'pilots', 'more', 'edit-flight/new']) {
    await p.goto(URL + '#/' + r); await p.waitForTimeout(600);
    await shot(p, `${dev}-${r.replace(/\//g, '-') || 'home2'}`, dev === 'phone' && (r === 'more' || r === ''));
  }
}
await B.goto(URL + '#/training'); await B.waitForTimeout(400);
const firstSim = B.locator('main a.row').first();
if (await firstSim.count()) { await firstSim.click(); await B.waitForTimeout(500); await shot(B, 'ipad-sim'); }

await browser.close();
console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED');
process.exit(failures ? 1 : 0);
