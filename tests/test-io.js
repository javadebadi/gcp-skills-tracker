// Tests export (.txt download) and import (.txt file pick) in the popup.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const EXT_PATH = path.resolve(__dirname, '..');
const USER_DATA = path.join(__dirname, '.tmp/user-data-io');
const SHOTS = path.join(__dirname, '.tmp/screenshots-io');
const DOWNLOAD_DIR = path.join(__dirname, '.tmp/downloads');

fs.mkdirSync(USER_DATA, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });
fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });

async function getExtId(ctx) {
  const page = await ctx.newPage();
  await page.goto('chrome://extensions', { waitUntil: 'load' });
  await page.waitForTimeout(1000);
  const id = await page.evaluate(() => {
    const manager = document.querySelector('extensions-manager');
    const itemList = manager?.shadowRoot?.querySelector('extensions-item-list');
    const items = itemList?.shadowRoot?.querySelectorAll('extensions-item');
    return items?.[0]?.getAttribute('id') ?? null;
  });
  await page.close();
  return id;
}

(async () => {
  console.log('Launching browser with extension from:', EXT_PATH);
  const ctx = await chromium.launchPersistentContext(USER_DATA, {
    headless: false,
    acceptDownloads: true,
    args: [
      `--disable-extensions-except=${EXT_PATH}`,
      `--load-extension=${EXT_PATH}`,
    ],
  });

  await new Promise(r => setTimeout(r, 1500));
  const extId = await getExtId(ctx);
  console.log('Extension ID:', extId);
  if (!extId) throw new Error('Extension failed to load');

  const popup = await ctx.newPage();
  await popup.goto(`chrome-extension://${extId}/popup.html`);
  await popup.waitForTimeout(500);

  // --- Seed URLs ---
  const seedUrls = [
    'https://www.cloudskillsboost.google/paths/1',
    'https://www.cloudskillsboost.google/paths/2',
    'https://www.cloudskillsboost.google/course_sessions/1234',
  ];
  for (const url of seedUrls) {
    await popup.fill('#manual-url', url);
    await popup.click('#manual-add-btn');
    await popup.waitForTimeout(300);
  }
  await popup.screenshot({ path: `${SHOTS}/1-after-seed.png` });
  const countSeed = await popup.$eval('#count', el => el.textContent);
  console.log('Count after seeding:', countSeed);
  if (countSeed !== String(seedUrls.length)) throw new Error(`Expected ${seedUrls.length}, got ${countSeed}`);

  // --- Export ---
  const [download] = await Promise.all([
    ctx.waitForEvent('download'),
    popup.click('#export-btn'),
  ]);
  const exportPath = path.join(DOWNLOAD_DIR, 'gcp-completed-courses.txt');
  await download.saveAs(exportPath);
  const exported = fs.readFileSync(exportPath, 'utf8').trim();
  console.log('\nExported file:\n' + exported);

  const exportedLines = exported.split('\n');
  if (exportedLines.length !== seedUrls.length) {
    throw new Error(`Expected ${seedUrls.length} lines, got ${exportedLines.length}`);
  }
  console.log('Export line count correct:', exportedLines.length);

  // --- Clear list, then reimport + 1 new URL ---
  await popup.evaluate(() => new Promise(res => chrome.storage.sync.set({ completedUrls: [] }, res)));
  await popup.reload();
  await popup.waitForTimeout(500);
  const countCleared = await popup.$eval('#count', el => el.textContent);
  if (countCleared !== '0') throw new Error(`Expected 0 after clear, got ${countCleared}`);
  console.log('\nList cleared');

  const importContent = exported + '\nhttps://www.cloudskillsboost.google/paths/99';
  const importPath = path.join(DOWNLOAD_DIR, 'import-test.txt');
  fs.writeFileSync(importPath, importContent);

  const fileInput = await popup.$('#import-file');
  await fileInput.setInputFiles(importPath);
  await popup.waitForTimeout(600);
  await popup.screenshot({ path: `${SHOTS}/2-after-import.png` });

  const countImported = await popup.$eval('#count', el => el.textContent);
  const statusText = await popup.$eval('#import-status', el => el.textContent);
  const expectedCount = String(seedUrls.length + 1);
  console.log('Count after import:', countImported, '(expected', expectedCount + ')');
  console.log('Import status message:', statusText);
  if (countImported !== expectedCount) throw new Error(`Expected ${expectedCount}, got ${countImported}`);

  // --- Duplicate import ---
  await fileInput.setInputFiles(importPath);
  await popup.waitForTimeout(600);
  await popup.screenshot({ path: `${SHOTS}/3-duplicate-import.png` });
  const dupStatus = await popup.$eval('#import-status', el => el.textContent);
  console.log('Duplicate import status:', dupStatus);
  if (!dupStatus.includes('already')) throw new Error('Expected duplicate detection message');

  console.log('\nAll tests passed. Screenshots in', SHOTS);
  await ctx.close();
})().catch(err => {
  console.error('\nFAILED:', err.message);
  process.exit(1);
});
