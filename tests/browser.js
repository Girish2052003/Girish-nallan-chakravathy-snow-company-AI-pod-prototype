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
  page.setDefaultTimeout(30_000);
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
  let demo, demoClosing;
  const errors = [];
  function closeDemo() {
    // Retain the first completion: a repeated demo.close() returns immediately
    // once shutdown has started. Collect any rejection now and rethrow below,
    // after both owned resources have had a chance to release their handles.
    if (demo && !demoClosing) demoClosing = demo.close().catch(error => { errors.push(error); });
    return demoClosing;
  }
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
    await require('./snow-v64-editor').browser(page, demo.url);
    await page.goto(demo.url+'/company.html');
    const quote=page.locator('#compute-quote');
    await textIncludes('#quote-result','$42,048.00');
    await quote.locator('[name=years]').selectOption('0');
    await textIncludes('#quote-result','$106.24 per hour');
    await quote.locator('[name=profile]').selectOption('P40');
    await quote.locator('[name=quantity]').fill('168');
    await textIncludes('#quote-result','$1,115.52 per hour');
    await quote.locator('[name=product]').selectOption('COLOCATION');
    await quote.locator('[name=years]').selectOption('3');
    await quote.locator('[name=quantity]').fill('240');
    await textIncludes('#quote-result','$39,600.00 per month');
    await quote.locator('[name=quantity]').fill('241');
    await textIncludes('#quote-result','Enter 10–240 in steps of 5');
    console.log('PASS — local public compute estimate, product and term changes, both profiles and invalid capacity');

    await page.goto(demo.url);
    await textIncludes('#mode', 'Distributed simulation');
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('#pod-rows tr td:last-child')].every(
          (td) => td.textContent === 'HEALTHY',
        ) && document.querySelectorAll('#pod-rows tr').length === 5,
    );
    await textIncludes('#advisories', 'Offline fixtures');
    // A larger, synthetic response exercises the UI's full record list independently of live IMO access.
    const many = await (await fetch(demo.url + '/api/fleet')).json();
    const products = many.advisories.notices;
    many.advisories.notices = products.flatMap(product => Array.from({length: 16}, (_, i) => ({
      ...product, id: i + 1, volcanoCode: 'TEST-' + String(i + 1).padStart(2, '0'),
      ...(i === 15 ? product.kind === 'VALS' ? {level: 3} : {aviationColor: 'RED'} : {}),
    })));
    // Check both unpaired product cases, so a missing reading cannot masquerade as a low alert.
    many.advisories.notices = many.advisories.notices.filter(n =>
      !(n.volcanoCode === 'TEST-02' && n.kind === 'VALS') && !(n.volcanoCode === 'TEST-03' && n.kind === 'VONA'));
    const makeWarning = (id) => ({id, kind:'EXERCISE_WATCH', scope:'SW', origin:'SYNTHETIC_EXERCISE', audience:'OPERATOR',
      pod_id:null, summary:'Exercise warning ' + id, created_at_utc:'2026-01-01T08:00:00Z', acknowledged_at_utc:null});
    many.warnings = Array.from({length:250}, (_,i)=>makeWarning(251-i));
    await page.route('**/api/warnings?before=2', route => route.fulfill({json:{warnings:[makeWarning(1)]}}));
    await page.route('**/api/fleet', route => route.fulfill({json: many}));
    await page.reload();
    await textIncludes('#advisory-records', '30 records · 16 volcanic systems');
    const late = page.locator('#advisory-records tbody tr').filter({hasText: 'TEST-16'});
    assert.match(await late.innerText(), /Level 3/);
    assert.match(await late.innerText(), /RED/);
    assert.match(await page.locator('#advisory-records tbody tr').filter({hasText: 'TEST-02'}).innerText(), /No record received/);
    assert.match(await page.locator('#advisory-records tbody tr').filter({hasText: 'TEST-03'}).innerText(), /No record received/);
    await page.setViewportSize({width: 390, height: 844});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.setViewportSize({width: 1300, height: 900});
    await page.locator('#earlier-warnings').click();
    await textIncludes('#warning-count', 'history page 2');
    assert.equal(await page.locator('#warning-rows tbody tr').count(), 1);
    await page.locator('#newer-warnings').click();
    await textIncludes('#warning-count', '250 shown · latest warnings');
    await page.unroute('**/api/warnings?before=2');
    await page.unroute('**/api/fleet');
    await page.reload();
    await textIncludes('#advisory-records', '2 records · 1 volcanic system');
    console.log('PASS — every ground and aviation record is available, including late entries and single-product systems');
    await page.locator('#pod-select').selectOption('XS-04');
    await textIncludes('#sensor-summary', 'regulator feedback');
    await page.locator('#all-sensors summary').click();
    await textIncludes('#sensor-data', 'filter pressure');
    await clickScenario('volcano');
    await textIncludes('#risk-groups', 'Severe');
    const operatorWarning = page.locator('#warning-rows tr[data-warning-id]').filter({hasText: 'EXERCISE_VOLCANO'}).filter({hasText: 'Fleet operator'});
    const farmWarning = page.locator('#warning-rows tr[data-warning-id]').filter({hasText: 'EXERCISE_VOLCANO'}).filter({hasText: 'Farm cabinet · XS-04'});
    await farmWarning.getByText(/Gateway received/).waitFor();
    const ackId = await operatorWarning.getAttribute('data-warning-id');
    await operatorWarning.getByRole('button').click();
    await textIncludes('#warning-action-status', 'acknowledged by the fleet operator');
    await farmWarning.getByRole('button').click();
    await textIncludes('#warning-action-status', 'acknowledged by the fleet operator');
    assert.equal(await page.locator('#pod-rows .danger').count(), 2);
    await page.reload();
    await page.locator(`tr[data-warning-id="${ackId}"]`).getByText(/Acknowledged/).waitFor();
    await farmWarning.getByText(/Acknowledged/).waitFor();
    assert.equal(await page.locator('#pod-rows .danger').count(), 2);
    await page.locator('#pod-select').selectOption('XS-04');
    console.log('PASS — operator and farm-cabinet warnings, gateway delivery, durable acknowledgement and independent protection');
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

    closeDemo();
    await textIncludes('#mode', 'Central service unreachable');
    assert.equal(await page.locator('#pod-rows tr').count(), 5);
    assert.ok(await page.locator('[data-action="cold"]').isDisabled());
    assert.ok(await page.locator('[data-warning-ack]').first().isDisabled());
    console.log('PASS — service loss preserves last snapshot and disables commands');
    assert.deepEqual(failures, []);
  } catch (error) {
    errors.unshift(error);
  } finally {
    closeDemo();
    // Release the client before awaiting graceful server drain, including on a
    // failed assertion. Do not let an open browser prevent its own cleanup.
    try { await browser.close(); } catch (error) { errors.push(error); }
    if (demoClosing) await demoClosing;
  }
  if (errors.length === 1) throw errors[0];
  if (errors.length) throw new AggregateError(errors, 'Browser acceptance or resource cleanup failed');
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
