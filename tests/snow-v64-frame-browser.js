'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright');
const {startFleet}=require('../runtime/server');

async function main(){
  const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-frame-ui-'));
  let fleet,browser;
  try{
    fleet=await startFleet({port:0,stateDir});
    const names=['xs','xs-bambahus','p40'];
    const frames={};
    for(const layout of names){
      const res=await fetch(fleet.url+'/api/editor-observations?layout='+layout);
      assert.equal(res.status,200);frames[layout]=await res.json();
      const f=JSON.parse(fs.readFileSync(path.join(__dirname,'../evidence/snow-v64/editor-frames',layout+'.json')));
      assert.deepEqual(frames[layout],{schema:f.schema,profile:f.profile,atSeconds:f.atSeconds,parts:f.parts});
    }
    assert.equal((await fetch(fleet.url+'/api/editor-observations?layout=unrecognised')).status,400);
    browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']});
    const page=await browser.newPage();
    const errors=[],requests=[];
    page.on('pageerror',e=>errors.push(e.message));page.on('request',req=>requests.push([req.method(),req.url()]));
    await page.goto(fleet.url);
    await page.getByRole('link',{name:'Engineering report'}).click();
    await page.getByRole('heading',{name:'Portable CPU job',exact:true}).waitFor();
    const gridReceipts=page.locator('#grid-receipts');
    await gridReceipts.locator('summary').click();
    const powerRows=gridReceipts.locator('table').first().locator('tbody tr');
    assert.equal(await powerRows.count(),11);
    const lastPowered=await powerRows.nth(3).locator('td').allTextContents();
    const cutoff=await powerRows.nth(4).locator('td').allTextContents();
    const stale=await powerRows.nth(5).locator('td').allTextContents();
    assert.deepEqual([lastPowered[3],cutoff[3],stale[3]],['Yes','No','No']);
    assert.equal(cutoff[4],lastPowered[4]);assert.equal(stale[4],lastPowered[4]);
    assert.match(stale[5],/STALE_OBSERVATION/);
    assert.match(await gridReceipts.innerText(),/That older message arrived by/);
    const starts=gridReceipts.locator('#server-restart-receipts tbody tr');
    assert.equal(await starts.count(),9);
    for(let i=0;i<9;i++)assert.equal(await starts.nth(i).locator('td').nth(1).innerText(),(120+i*30)+' s');
    await gridReceipts.locator('summary').click();
    const deviceMessages=page.locator('#device-delivery');
    await deviceMessages.locator('summary').click();
    assert.equal(await deviceMessages.locator('tbody tr').count(),12);
    for(const protocol of ['modbus','snmp','redfish']){
      const missing=deviceMessages.locator('tr').filter({hasText:protocol}).filter({hasText:'missing'});
      assert((await missing.innerText()).includes('Unknown'));
    }
    await deviceMessages.locator('summary').click();
    const delivery=page.locator('#alarm-delivery');
    await delivery.locator('summary').click();
    const arrivals=delivery.locator('tbody tr');
    assert.equal(await arrivals.count(),43);
    assert((await arrivals.first().innerText()).includes('grid-lost'));
    assert((await arrivals.last().innerText()).includes('irc-unavailable'));
    for(const width of [390,1440]){
      await page.setViewportSize({width,height:950});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,'The engineering report must fit the screen.');
      assert(await arrivals.first().isVisible()&&await arrivals.last().isVisible());
    }
    await delivery.locator('summary').click();
    const packet=await fetch(fleet.url+'/evidence/snow-v64/showcase/report.json');
    assert(packet.headers.get('content-type').startsWith('application/json'));
    const recorded=await packet.json();
    assert.equal(recorded.requirements.length,9);assert.equal(recorded.physicalWrites,0);
    await page.goBack();await page.getByRole('link',{name:'Pod parts'}).click();
    const status=page.locator('#status'),part=page.getByLabel('Component',{exact:true}),source=page.getByLabel('Published circuit');
    const filter=page.getByLabel('Find a tag, device type or reading'),file=page.locator('#local-frame');
    const waitForStatus=text=>page.waitForFunction(t=>document.querySelector('#status').textContent.includes(t),text);
    for(const layout of names){
      if(layout!=='xs')await source.selectOption(layout);
      await page.waitForFunction(n=>document.querySelector('#part').options.length===n,frames[layout].parts.length);
      assert((await status.textContent()).includes('Published editor capture · '+frames[layout].profile));
      const known=frames[layout].parts.find(row=>Object.keys(row.readings).length);
      await part.selectOption(known.id);assert.equal(await page.locator('#selected').textContent(),known.tag);
      assert.equal(await page.locator('#values tr').count(),Object.keys(known.readings).length);
    }
    // Hold one response. Switching the layout clears the previous frame at once.
    await source.selectOption('xs');await waitForStatus('Published editor capture · XS');
    let notify,release;const interception=new Promise(resolve=>{notify=resolve;});
    const gate=new Promise(resolve=>{release=resolve;});
    await page.route('**/api/editor-observations?layout=p40',async route=>{
      notify();await gate;await route.continue();
    });
    await source.selectOption('p40');await interception;
    assert.equal(await page.locator('#values tr').count(),0);
    assert.equal(await part.locator('option').count(),0);
    await source.selectOption('xs-bambahus');await waitForStatus('Published editor capture · XS');
    const expected=await status.textContent();
    const delayedFinished=page.waitForResponse(r=>r.url().endsWith('layout=p40'));
    release();const delayed=await delayedFinished;await delayed.finished();
    // Two frame ticks allow pending JSON parsing and rendering callbacks to finish.
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    assert.equal(await status.textContent(),expected);assert.equal(await part.locator('option').count(),frames['xs-bambahus'].parts.length);
    await page.unroute('**/api/editor-observations?layout=p40');
    const local={schema:'snow.public-editor-observations/1',profile:'XS',atSeconds:2.5,
      parts:[{id:'P1',kind:'TYPE-A',tag:'One',readings:{text:'<em data-literal="only">fixture</em>',zero:0,flag:false,absent:null}},
        {id:'P2',kind:'TYPE-B',tag:'Two',readings:{other:12}},{id:'P3',kind:'EMPTY',tag:'No points',readings:{}}]};
    const load=(data)=>file.setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(data)});
    const requestCount=requests.length;
    await load(JSON.stringify(local));await waitForStatus('Local file · XS · 3 components · 2.5 simulated seconds');
    assert.equal(await page.locator('#values em').count(),0);
    const values=await page.locator('#values tr').evaluateAll(rows=>Object.fromEntries(rows.map(row=>[row.cells[0].textContent,row.cells[1].textContent])));
    assert.deepEqual(values,{absent:'Unknown',flag:'false',text:local.parts[0].readings.text,zero:'0'});
    for(const [query,id] of [['one','P1'],['TYPE-B','P2'],['other','P2'],['p3','P3']]){
      await filter.fill(query);assert.equal(await part.locator('option').count(),1);assert.equal(await part.inputValue(),id);
    }
    assert((await page.locator('#empty').textContent()).includes('no individual readings'));
    await filter.fill('no-match-key');assert.equal(await part.locator('option').count(),0);assert.equal(await page.locator('#values tr').count(),0);
    await filter.fill('');
    for(const bad of ['{',JSON.stringify({...local,profile:'other'}),JSON.stringify({...local,parts:[local.parts[0],local.parts[0]]}),
      JSON.stringify({...local,parts:[{...local.parts[0],readings:{nested:{a:true}}}]}),' '.repeat(2*1024*1024+1)]){
      await load(bad);await waitForStatus('Unavailable.');
      assert.equal(await page.locator('#values tr').count(),0);assert.equal(await part.locator('option').count(),0);
    }
    assert.equal(requests.length,requestCount,'Local files and filtering must never upload a frame');
    await source.selectOption('p40');await waitForStatus('Published editor capture · P40');
    assert.equal(await file.inputValue(),'');
    await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
    assert.deepEqual(errors,[]);assert(requests.every(([m,url])=>m==='GET'&&new URL(url).origin===fleet.url));
    console.log('PASS actual Chromium '+browser.version()+': 3 exact API captures, stale source race, valid/invalid local files, type-preserving readouts, tag/type/point filters, inert markup, no upload, mobile width and loopback GETs only.');
  }finally{if(browser)await browser.close();if(fleet)await fleet.close();fs.rmSync(stateDir,{recursive:true,force:true});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
