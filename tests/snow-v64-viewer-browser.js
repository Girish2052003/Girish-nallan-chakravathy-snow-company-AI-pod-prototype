'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {chromium}=require('playwright');
const {startFleet}=require('../runtime/server');

async function main(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-readout-browser-'));
  let browser,fleet;
  try{
    fleet=await startFleet({port:0,stateDir:dir});
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
    const page=await browser.newPage({viewport:{width:1440,height:950}});
    const errors=[],requests=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>requests.push([req.method(),req.url()]));
    await page.goto(fleet.url);await page.getByRole('link',{name:'Operator replay'}).click();
    await page.locator('#replay').waitFor({state:'visible'});
    assert((await page.locator('#load-status').textContent()).includes('Generated fixture captures'));
    assert.equal(await page.locator('#servers meter').count(),9);
    assert.equal(await page.getByRole('link',{name:'Download the fixture captures (JSON)'}).getAttribute('href'),'/api/operator-trends');
    const expand=page.getByRole('button',{name:'Full screen',exact:true});await expand.click();
    await page.waitForFunction(()=>!!document.fullscreenElement);
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!document.fullscreenElement);
    await page.getByLabel('History',{exact:true}).selectOption('3600');
    await page.getByRole('button',{name:'Inspect inlet-hot at 2700 s'}).click();
    assert.equal(await page.locator('#clock').textContent(),'2700 s');
    assert((await page.locator('#pod-state').textContent()).includes('Fault'));
    assert((await page.locator('#selected-temps').textContent()).includes('Rack inlet 33 °C'));
    assert((await page.locator('#stats').textContent()).includes('Unavailable'));
    assert((await page.locator('#window-ratio').textContent()).includes('INCOMPLETE_WINDOW'));
    const cursor=page.locator('#instant');await cursor.focus();await cursor.press('ArrowRight');
    assert.equal(await page.locator('#clock').textContent(),'2720 s');
    await page.getByLabel('Pod',{exact:true}).selectOption('P40');
    assert.equal(await page.locator('#servers meter').count(),21);
    await page.getByRole('button',{name:'Inspect coolant-hot at 2700 s'}).click();
    assert((await page.locator('#alarms').textContent()).includes('■ P1 coolant-hot'));
    const alert=page.locator('details').filter({has:page.getByText('■ P1 coolant-hot',{exact:true})});
    await alert.locator('summary').focus();await page.keyboard.press('Enter');assert(await alert.locator('p').isVisible());
    assert((await alert.locator('p').textContent()).includes('Coolant supply 56'));
    assert((await page.locator('#selected-temps').textContent()).includes('Coolant supply 56 °C'));
    const lines=await page.locator('#power-chart svg path[stroke-dasharray]').count();assert.equal(lines,5);
    for(const id of ['#power-chart','#temp-chart']){
      await page.locator(id+' svg').scrollIntoViewIfNeeded();
      const box=await page.locator(id+' svg').boundingBox();
      await page.mouse.move(box.x+box.width*.5,box.y+box.height*.5);
      const time=await page.locator('#clock').textContent();
      assert.equal(time,'1740 s');
      assert((await page.locator('#selected-temps').textContent()).startsWith(time));
    }
    await page.getByLabel('History',{exact:true}).selectOption('120');assert.equal(await page.locator('#clock').textContent(),'3600 s');
    assert.equal(await page.locator('#events button').count(),0);
    for(const width of [390,1440]){
      await page.setViewportSize({width,height:844});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    }
    assert.deepEqual(errors,[]);
    assert(requests.every(([m,url])=>m==='GET'&&new URL(url).origin===fleet.url));
    await page.route('**/api/operator-trends',route=>route.fulfill({status:503,body:'unavailable'}));
    await page.reload();await page.getByText('Replay unavailable.',{exact:false}).waitFor();
    assert.equal(await page.locator('#replay').isVisible(),false);
    console.log('PASS actual Chromium '+browser.version()+': dashboard link, XS/P40, hour and two-minute windows, alarm jump, keyboard and both chart cursors, 390/1440 px, service failure and zero external requests. Representative operator trials and assistive-technology certification remain open.');
  }finally{if(browser)await browser.close();if(fleet)await fleet.close();fs.rmSync(dir,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
