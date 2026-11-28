'use strict';

// Optional QA dependency: Playwright with a Chromium browser. The demo itself
// uses only Node.js. Run `node tests/browser.js` or set CHROMIUM_PATH.
const { strict: assert } = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const { launch } = require('../runtime/demo');
const root = path.resolve(__dirname, '..');

async function run() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--disable-dev-shm-usage', '--disable-gpu'],
  });
  const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
  const failures = [];
  page.on('pageerror', (error) => failures.push(error.message));
  const pageAssets = new Set(['script', 'stylesheet']);
  page.on('requestfailed', (request) => {
    if (pageAssets.has(request.resourceType())) failures.push('Asset failed: ' + request.url());
  });
  page.on('response', (response) => {
    if (pageAssets.has(response.request().resourceType()) && response.status() >= 400)
      failures.push('Asset HTTP ' + response.status() + ': ' + response.url());
  });
  let demo;
  const textIncludes = (selector, value) =>
    page.waitForFunction(
      ([s, v]) => document.querySelector(s)?.textContent.includes(v),
      [selector, value],
    );
  async function clickScenario(id) {
    const button = page.locator(`[data-action="${id}"]`);
    if (!(await button.isVisible())) await page.locator('.more summary').click();
    await button.click();
    await textIncludes('#action-status', (await button.textContent()).trim() + ' · complete.');
  }
  try {
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
    await textIncludes('#mode', 'Standalone simulation');
    assert.equal(await page.locator('#pod-rows tr').count(), 5);
    await clickScenario('cold');
    await textIncludes('#decisions', 'FORECAST');
    await clickScenario('volcano');
    await textIncludes('#risk-groups', 'Severe');
    assert.equal(await page.locator('#pod-rows .danger').count(), 2);
    await clickScenario('restore');
    assert.equal(await page.locator('#pod-rows .danger').count(), 2);
    await clickScenario('review');
    assert.equal(await page.locator('#pod-rows .danger').count(), 0);
    // Exercise every control wired into the standalone dashboard.
    const scenarios = await page
      .locator('.more [data-action]')
      .evaluateAll((buttons) => buttons.map((b) => b.dataset.action).filter((a) => a !== 'test'));
    for (const action of scenarios) {
      await clickScenario('reset');
      await clickScenario(action);
    }
    await clickScenario('test');
    const results = await page.locator('#result').textContent();
    assert.match(results, /browser model checks passed/);
    assert.doesNotMatch(results, /FAIL —/);
    await clickScenario('reset');
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.locator('#pod-select').selectOption('L-02');
    await textIncludes('#pod-detail', 'liquid recovery');
    console.log('PASS — standalone file, scenarios, latched recovery, self-checks and mobile layout');

    demo = await launch({ port: 0, intervalMs: 500 });
    await page.setViewportSize({ width: 1300, height: 900 });
    await page.goto(demo.url);
    await textIncludes('#mode', 'Distributed simulation');
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('#pod-rows tr td:last-child')].every(
          (td) => td.textContent === 'HEALTHY',
        ) && document.querySelectorAll('#pod-rows tr').length === 5,
    );
    await textIncludes('#advisories', 'Offline fixtures');
    await page.locator('#pod-select').selectOption('XS-04');
    await textIncludes('#sensor-summary', 'regulator feedback');
    await page.locator('#all-sensors summary').click();
    await textIncludes('#sensor-data', 'filter pressure');
    await clickScenario('volcano');
    await textIncludes('#risk-groups', 'Severe');
    await clickScenario('restore');
    await clickScenario('review');

    await page.locator('[data-gateway="fault"]').click();
    await textIncludes('#gateway-status', 'gateway acknowledged');
    await textIncludes('#gateway-description', 'FAULT');
    await textIncludes('#incidents', 'LOCAL_HOLD');
    const panel = await page.locator('#pod-detail').innerText();
    assert.match(panel, /Latched/);
    await page.locator('[data-gateway="repair"]').click();
    await textIncludes('#gateway-status', 'Repair gateway sensor · XS-04, gateway acknowledged');
    await clickScenario('review');
    await textIncludes('#gateway-description', 'FAULT');
    await demo.sendCommand('XS-04', 'review');
    await textIncludes('#gateway-description', 'HEALTHY');
    await clickScenario('review');
    await textIncludes('#pod-detail', 'No model latch');
    await textIncludes('#receipts', 'XS-04');
    console.log(
      'PASS — distributed HTTP dashboard, five gateways, device registry, exercise advisories, local sensor fault and two-stage recovery',
    );

    await demo.close();
    demo = undefined;
    await textIncludes('#mode', 'Central service unreachable');
    assert.equal(await page.locator('#pod-rows tr').count(), 5);
    assert.ok(await page.locator('[data-action="cold"]').isDisabled());
    console.log('PASS — service loss preserves last snapshot and disables commands');
    assert.deepEqual(failures, []);
  } finally {
    if (demo) await demo.close();
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
