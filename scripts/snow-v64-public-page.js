'use strict';

const {execFile} = require('node:child_process');
const {promisify} = require('node:util');
const {createHash} = require('node:crypto');
const {chromium} = require('playwright');
const curl = promisify(execFile);

// Read from the named publishing site on every run. Only read the page and its
// first-party scripts and styles. The browser has no route to forms or accounts.
async function readResource(url, kind) {
  const marker = '\nSNOW_HTTP\t';
  const format = '%{stderr}' + marker + '%{response_code}\t%{url_effective}\t%{content_type}\t%header{cf-mitigated}';
  let response;
  try {
    response = await curl('curl', ['--proto', '=https', '--silent', '--show-error', '--compressed',
      '--connect-timeout', '8', '--max-time', '30', '--max-filesize', '4000000',
      '--write-out', format, url], {encoding: 'buffer', maxBuffer: 4100000, timeout: 60000});
  } catch (error) {
    throw Error(`GET ${url} failed. curl exit ${error.code}: ${String(error.stderr || '').split(marker)[0].trim().slice(0,200)}`);
  }
  const [status, finalURL, type = '', mitigation = ''] = response.stderr.toString().split(marker).at(-1).split('\t');
  const mime = type.split(';')[0].trim().toLowerCase();
  const body = response.stdout;
  const detail = `HTTP ${status} at ${finalURL} (${mime || 'no content type'}, ${body.length} bytes)`;
  if (status !== '200' || mitigation.trim().toLowerCase() === 'challenge') {
    const refusal = body.subarray(0,128).toString().trim().match(/^error code: (\d+)$/i);
    const reason = mitigation.trim().toLowerCase() === 'challenge' ? 'human check' :
      refusal ? 'public access denied, code ' + refusal[1] : 'public read refused or unavailable';
    throw Error(detail + ' — ' + reason);
  }
  if (kind === 'document') {
    const title = body.toString('utf8').match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]?.trim() || '(no title)';
    if (mime !== 'text/html' || /just a moment|checking your browser|access denied|attention required|human verification|verify you are human|^sign[ -]?in\b|^log[ -]?in\b/i.test(title)) {
      throw Error(detail + ' — expected the public page, received title ' + title.slice(0,140));
    }
  } else if (kind === 'script' ? !/^(?:text|application)\/(?:x-)?(?:java|ecma)script$/.test(mime) : mime !== 'text/css') {
    throw Error(detail + ' — expected a public ' + kind);
  }
  const sha256 = createHash('sha256').update(body).digest('hex');
  console.log(JSON.stringify({publicURL:finalURL, http:Number(status), mime, bytes:body.length, sha256}));
  return {body, type, status, finalURL, sha256};
}

async function withPublicPage(home, allowAsset, inspect) {
  const origin = new URL(home).origin;
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--disable-dev-shm-usage']});
  const context = await browser.newContext({locale: 'en-US', viewport: {width: 1280, height: 900}, serviceWorkers: 'block'});
  const reads = new Map(), errors = new Set(), problems = new Set();
  try {
    const page = await context.newPage();
    page.on('pageerror', error => problems.add(error.message.slice(0,240)));
    await context.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url()), kind = request.resourceType();
      const document = kind === 'document' && url.href === home;
      if (request.method() !== 'GET' || url.origin !== origin ||
          !(document || ['script', 'stylesheet'].includes(kind) && allowAsset(url,kind))) return route.abort();
      if (!reads.has(url.href)) reads.set(url.href, readResource(url.href, kind));
      try {
        const result = await reads.get(url.href);
        await route.fulfill({contentType: result.type, body: result.body});
      } catch (err) {
        errors.add(err.message);
        await route.abort().catch(() => {});
      }
    });
    await page.goto(home, {waitUntil:'domcontentloaded', timeout:120000});
    const root = await reads.get(home);
    console.log(`Rendering fresh public bytes in Chromium: HTTP ${root.status} ${root.finalURL}. Page title: ${await page.title()}`);
    const result = await inspect(page, reads);
    if (errors.size) throw Error('A required public resource could not be read.');
    console.log(`Read ${reads.size} current public resources from ${origin}.`);
    return result;
  } catch (error) {
    console.error('Public read failed for ' + home);
    for (const reason of errors) console.error(reason);
    for (const message of problems) console.error('Browser error: ' + message);
    throw error;
  } finally {await browser.close();}
}

module.exports = {withPublicPage};
