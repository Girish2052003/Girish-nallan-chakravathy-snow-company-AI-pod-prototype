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
    assert((await page.locator('#load-status').textContent()).includes('Recorded test readings'));
    assert.equal(await page.locator('#servers meter').count(),9);
    await page.getByLabel('History',{exact:true}).selectOption('120');
    const history=await (await page.request.get(fleet.url+'/api/operator-trends')).json();
    const xs=history.profiles.find(p=>p.profile==='XS').frames;
    const tail=xs.filter(f=>f.at>=3480);
    const slider=page.locator('#instant');
    await slider.fill(String(tail.findIndex(f=>f.at===3540)));
    assert.match(await page.locator('#power-path').innerText(),/Synchronized training/);
    assert.deepEqual(await page.locator('#servers meter').evaluateAll(m=>m.map(x=>x.value)),Array(9).fill(14.3));
    await slider.press('ArrowRight');assert.equal(await page.locator('#clock').textContent(),'3541 s');
    assert.deepEqual(await page.locator('#servers meter').evaluateAll(m=>m.map(x=>x.value)),Array(9).fill(7.15));
    await page.getByLabel('History',{exact:true}).selectOption('3600');
    await slider.fill(String(xs.findIndex(f=>f.at===2760)));
    assert.match(await page.locator('#power-path').innerText(),/3 \/ 3 stages · 3\.3 kW/);
    await page.getByLabel('History',{exact:true}).selectOption('600');
    assert.equal(await page.getByRole('link',{name:'Download the recorded readings (JSON)'}).getAttribute('href'),'/api/operator-trends');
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
    // Keep the mouse off the cards so the keyboard test starts with a closed card.
    await page.mouse.move(0,0);await alert.locator('summary').focus();
    assert.equal(await alert.evaluate(card=>card.open),false);
    await page.keyboard.press('Enter');await alert.locator('p').waitFor({state:'visible'});
    assert((await alert.locator('p').textContent()).includes('Coolant supply 56'));
    assert.match(await alert.locator('small').innerText(),/field-alarms · P1 row 12 · First action/);
    assert.match(await alert.innerText(),/heat sink through coolant distribution, the glycol loop, the dry cooler and greenhouse heat delivery/);
    const guide=page.locator('#alarm-guide');
    await guide.locator('summary').click();
    assert.equal(await guide.locator('tbody tr').count(),42);
    assert.match(await guide.locator('tbody tr').nth(21).innerText(),/branch-trip.*downstream circuit/s);
    assert.match(await guide.locator('tbody tr').last().innerText(),/source-offline.*grid continues supplying.*P3 row 3/s);
    await guide.locator('summary').click();
    const activeLabels=await page.locator('#alarms summary').allInnerTexts();
    assert(activeLabels.indexOf('■ P1 room-hot')>=0 && activeLabels.indexOf('■ P1 room-hot')<activeLabels.indexOf('■ P1 coolant-hot'));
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
    await page.route('**/api/operator-trends',async route=>{
      const response=await route.fetch(),legacy=await response.json();
      delete legacy.alarmGuide;
      await route.fulfill({response,json:legacy});
    });
    await page.reload();
    await page.locator('#replay').waitFor({state:'visible'});
    assert.equal(await page.locator('#alarm-guide summary').innerText(),'Guidance unavailable for this replay');
    await page.unroute('**/api/operator-trends');
    await page.route('**/api/operator-trends',route=>route.fulfill({status:503,body:'unavailable'}));
    await page.reload();await page.getByText('Replay unavailable.',{exact:false}).waitFor();
    assert.equal(await page.locator('#replay').isVisible(),false);
    console.log('PASS actual Chromium '+browser.version()+': dashboard link, XS/P40, hour and two-minute windows, alarm jump, keyboard and both chart cursors, 390/1440 px, service failure and zero external requests. Representative operator trials and assistive-technology certification remain open.');
  }finally{if(browser)await browser.close();if(fleet)await fleet.close();fs.rmSync(dir,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
