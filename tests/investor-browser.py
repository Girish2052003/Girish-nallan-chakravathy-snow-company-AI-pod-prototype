"""Real Chromium acceptance against the actual company HTTP/SQLite/IPC stack, with a controlled fleet HTTP fixture.
Requires python playwright; CHROMIUM_PATH may point to a system Chromium. No dependency is needed to run the product itself.
"""
import json, os, pathlib, subprocess, tempfile, time
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory(prefix='nexus-browser-') as directory:
    state=pathlib.Path(directory)
    process=subprocess.Popen(['node',str(ROOT/'tests/investor-fixture.js'),str(state)],cwd=ROOT)
    try:
        for _ in range(200):
            if (state/'ready.json').exists(): break
            if process.poll() is not None: raise RuntimeError('Fixture exited')
            time.sleep(.05)
        config=json.loads((state/'ready.json').read_text()); keys=json.loads(pathlib.Path(config['accessFile']).read_text())
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
            page=browser.new_page(viewport={'width':1440,'height':1050}); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(config['url']);expect(page.locator('#content')).to_be_hidden()
            def login(actor):
                page.locator('#token').fill(keys[actor]['token']);page.get_by_role('button',name='Sign in',exact=True).click();expect(page.locator('#scope')).to_contain_text(keys[actor]['role']);expect(page.locator('#content')).to_be_visible()
            login('fish-co:owner');page.locator('#profile').select_option('fish-sort');page.locator('#site').select_option('IS-FLEET');page.get_by_role('button',name='Queue CPU training').click();expect(page.locator('#jobs')).to_contain_text('CANDIDATE',timeout=20000);print('PASS browser owner signs in and queues actual worker training')
            page.get_by_role('button',name='Sign out').click();login('fish-co:reviewer');page.get_by_role('button',name='Validate',exact=True).click();expect(page.locator('#jobs')).to_contain_text('VALIDATED',timeout=10000);print('PASS independent reviewer token exercises held-out evaluation')
            page.get_by_role('button',name='Sign out').click();login('fish-co:approver');page.get_by_role('button',name='Deliver',exact=True).click();expect(page.locator('#jobs')).to_contain_text('DEPLOYED',timeout=10000);print('PASS approver token publishes real artifact')
            page.get_by_role('button',name='Sign out').click();login('fish-co:owner');page.get_by_role('button',name='Run inference').click();expect(page.locator('#prediction')).to_contain_text('probability');print('PASS browser receives real signed prediction')
            page.locator('#usage-statement').click();expect(page.locator('#statement-output')).to_contain_text('LOCAL_DEMO_USAGE_STATEMENT_NOT_INVOICE');expect(page.locator('#statement-output')).to_contain_text('fish-co');print('PASS browser shows scoped signed local usage statement')
            page.get_by_role('button',name='Sign out').click();login('viewer');expect(page.locator('#statement-output')).to_be_hidden();assert page.locator('#statement-output').text_content()=='';expect(page.locator('#commissioning-status')).to_contain_text('BLOCKED_MISSING_EVIDENCE');expect(page.locator('#host-capacity')).to_contain_text('Actual local host');expect(page.locator('#workers')).to_contain_text('IS-FLEET');expect(page.locator('#jobs')).to_contain_text('DEPLOYED');expect(page.locator('#job-form')).to_be_hidden();expect(page.locator('#integrity')).to_contain_text('verified');print('PASS viewer sees fleet and durable model ledger without write actions')
            if os.getenv('NEXUS_SCREENSHOT'):page.screenshot(path=os.environ['NEXUS_SCREENSHOT'],full_page=True)
            page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), 'mobile overflow';assert not errors, errors;print('PASS mobile layout and no uncaught page errors');browser.close()
    finally:
        process.terminate();process.wait(timeout=20)
