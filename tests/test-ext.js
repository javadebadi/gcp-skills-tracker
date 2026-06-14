// Tests core extension behavior: sidebar injection, popup UI, mark/unmark flow.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const EXT_PATH = path.resolve(__dirname, '..');
const USER_DATA = path.join(__dirname, '.tmp/user-data');
const SHOTS = path.join(__dirname, '.tmp/screenshots');

fs.mkdirSync(USER_DATA, { recursive: true });
fs.mkdirSync(SHOTS, { recursive: true });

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
  await page.screenshot({ path: `${SHOTS}/1-extensions-page.png` });
  await page.close();
  return id;
}

(async () => {
  console.log('Launching browser with extension from:', EXT_PATH);
  const ctx = await chromium.launchPersistentContext(USER_DATA, {
    headless: false,
    args: [
      `--disable-extensions-except=${EXT_PATH}`,
      `--load-extension=${EXT_PATH}`,
    ],
  });

  await new Promise(r => setTimeout(r, 1500));
  const extId = await getExtId(ctx);
  console.log('Extension ID:', extId);
  if (!extId) throw new Error('Extension failed to load');

  // --- Check sidebar injection on target site ---
  const page = await ctx.newPage();
  await page.goto('https://www.skills.google/paths', { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${SHOTS}/2-target-page.png` });

  const sidebar = await page.$('#gcp-tracker-sidebar');
  console.log('Sidebar injected:', sidebar !== null);
  if (!sidebar) throw new Error('Sidebar was not injected');

  const sidebarText = (await sidebar.innerText()).trim();
  console.log('Sidebar initial state:', sidebarText);

  // --- Popup: initial state ---
  const popup = await ctx.newPage();
  await popup.goto(`chrome-extension://${extId}/popup.html`);
  await popup.waitForTimeout(500);
  await popup.screenshot({ path: `${SHOTS}/3-popup-initial.png` });

  const count = await popup.$eval('#count', el => el.textContent);
  console.log('Initial completed count:', count);
  if (count !== '0') throw new Error(`Expected count 0, got ${count}`);

  // --- Mark the target page URL via manual add ---
  const targetUrl = await page.url();
  await popup.fill('#manual-url', targetUrl.replace(/\/$/, ''));
  await popup.click('#manual-add-btn');
  await popup.waitForTimeout(600);
  await popup.screenshot({ path: `${SHOTS}/4-popup-after-add.png` });

  const countAfter = await popup.$eval('#count', el => el.textContent);
  console.log('Count after add:', countAfter);
  if (countAfter !== '1') throw new Error(`Expected count 1, got ${countAfter}`);

  // --- Reload target page and verify banner + completed sidebar ---
  await page.bringToFront();
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${SHOTS}/5-completed-page.png` });

  const banner = await page.$('#gcp-tracker-banner');
  const completedSidebar = await page.$('.gcp-sidebar-item.completed');
  console.log('Completion banner shown:', banner !== null);
  console.log('Sidebar shows completed:', completedSidebar !== null);
  if (!banner) throw new Error('Completion banner did not appear');
  if (!completedSidebar) throw new Error('Sidebar did not switch to completed state');

  // --- Query param ignored: visiting the same URL with ?params should still show as completed ---
  const urlWithParams = targetUrl.replace(/\/$/, '') + '?catalog_rank=%7B%22rank%22%3A1%7D&search_id=12345';
  await page.goto(urlWithParams, { waitUntil: 'domcontentloaded', timeout: 20000 });
  await page.waitForTimeout(2000);
  await page.screenshot({ path: `${SHOTS}/6-query-params.png` });

  const bannerWithParams = await page.$('#gcp-tracker-banner');
  const sidebarWithParams = await page.$('.gcp-sidebar-item.completed');
  console.log('Banner shown with query params:', bannerWithParams !== null);
  console.log('Sidebar completed with query params:', sidebarWithParams !== null);
  if (!bannerWithParams) throw new Error('Banner did not appear when URL has query params');
  if (!sidebarWithParams) throw new Error('Sidebar not completed when URL has query params');

  // --- Remove and verify ---
  await popup.bringToFront();
  await popup.click('.remove-btn');
  await popup.waitForTimeout(500);
  await popup.screenshot({ path: `${SHOTS}/7-popup-after-remove.png` });

  const countFinal = await popup.$eval('#count', el => el.textContent);
  console.log('Count after remove:', countFinal);
  if (countFinal !== '0') throw new Error(`Expected count 0, got ${countFinal}`);

  console.log('\nAll tests passed. Screenshots in', SHOTS);
  await ctx.close();
})().catch(err => {
  console.error('\nFAILED:', err.message);
  process.exit(1);
});
