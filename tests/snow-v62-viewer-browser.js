'use strict';

// Actual Chromium rendering smoke test. No network page, operational control,
// accessibility certification or operator acceptance is implied by a pass.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {pathToFileURL}=require('node:url');
const {runDemo}=require('../runtime/snow-v6/review-demo');
const {renderReport}=require('../runtime/snow-v6/report-viewer');
const {TAGS}=require('../runtime/snow-v6/manual-sensors');

async function main(){
  const {chromium}=require('playwright');
  let browser,directory;
  try{
    browser=await chromium.launch({headless:true,
      executablePath:process.env.CHROMIUM_PATH||undefined,
      args:['--disable-dev-shm-usage','--disable-gpu']});
    const report=await runDemo();
    assert.equal(report.mode,'SIMULATION_ONLY');
    assert.equal(report.requirements.length,9);
    const sensors=report.checks.find(c=>c.id==='manual-sensors').evidence;
    assert.equal(sensors.readings.length,14);
    assert.deepEqual(sensors.readings.map(s=>s.tag).sort(),Object.keys(TAGS).sort());

    directory=fs.mkdtempSync(path.join(os.tmpdir(),'snow-v62-viewer-browser-'));
    const jsonFile=path.join(directory,'demo.json'),htmlFile=path.join(directory,'demo.html');
    fs.writeFileSync(jsonFile,JSON.stringify(report),{mode:0o600});
    fs.writeFileSync(htmlFile,renderReport(JSON.parse(fs.readFileSync(jsonFile,'utf8'))),{mode:0o600});
    const reportUrl=pathToFileURL(htmlFile).href;
    const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
    const requests=[],forbiddenRequests=[],errors=[];
    await context.route('**/*',route=>{
      const url=route.request().url();
      if(url===reportUrl)return route.continue();
      forbiddenRequests.push(url);
      return route.abort('blockedbyclient');
    });
    const page=await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('request',request=>requests.push(request.url()));
    page.on('pageerror',error=>errors.push('pageerror: '+error.message));
    page.on('console',message=>{if(message.type()==='error')errors.push('console: '+message.text());});
    page.on('requestfailed',request=>errors.push('requestfailed: '+request.url()));
    await page.goto(reportUrl,{waitUntil:'load'});

    async function visible(locator,label){
      await locator.scrollIntoViewIfNeeded();
      assert(await locator.isVisible(),label+' must render visibly');
    }
    function section(title){
      return page.locator('section').filter({has:page.getByRole('heading',{name:title,exact:true})});
    }
    const layouts=[];
    for(const viewport of [{width:1440,height:1000},{width:390,height:844}]){
      await page.setViewportSize(viewport);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const requirements=section('Tim’s nine requirements').locator('tbody tr');
      assert.equal(await requirements.count(),9);
      for(let i=0;i<report.requirements.length;i++){
        const row=requirements.nth(i),q=report.requirements[i];
        await visible(row,q.id);
        const text=await row.innerText();
        assert(text.includes(q.id+' · '+q.title));
        assert(text.includes('Verified in simulation'));
        assert(text.includes('Hardware: still open'));
        if(q.id==='T09')assert(text.includes('Cluster exercise: outside this local run'));
      }

      const intrusion=section('Independent intrusion reporting — W35');
      await visible(intrusion.getByRole('heading'),'independent IDS reporting');
      for(const heading of ['Farm heat and local plant observations','Standby power and local protection','XS server cap readbacks'])
        await visible(section(heading).getByRole('heading',{name:heading}),'read-only plant/protection/rack evidence');
      assert((await section('XS server cap readbacks').innerText()).includes('9 / 9'));
      assert((await section('Farm heat and local plant observations').innerText()).includes('TIMELY_CLOSURE_OBSERVED'));
      assert((await section('Standby power and local protection').innerText()).includes('Installed alarm priority: unavailable'));
      assert.equal(await intrusion.locator('tbody tr').count(),7);
      await visible(intrusion.getByText('NOC_DIRECT 3; BMS_LOCAL 3',{exact:true}),'separate IDS acknowledgments');
      assert((await intrusion.innerText()).includes('A site test must check whether the two network routes are physically separate.'));
      assert((await intrusion.innerText()).includes('This reporting test sent no arming, disarming, reset or other equipment command.'));

      const readings=section('Fourteen XS sensor tags').locator('tbody tr');
      assert.equal(await readings.count(),14);
      for(let i=0;i<sensors.readings.length;i++){
        const row=readings.nth(i),sensor=sensors.readings[i];
        await visible(row,sensor.tag);
        const text=await row.innerText();
        assert(text.includes(sensor.tag)&&text.includes(sensor.label),sensor.tag+' label');
        assert(text.includes(sensor.observedAt+' s / '+sensor.receivedAt+' s'),sensor.tag+' capture times');
        assert(text.includes(sensor.captureQuality+' / '+sensor.quality),sensor.tag+' quality');
      }

      for(const [number,shape,selector] of [[1,'square','rect'],[2,'triangle','path'],[3,'circle','circle']]){
        const symbol=page.locator('.priority-'+number).first();
        await visible(symbol,'P'+number+' symbol');
        assert((await symbol.innerText()).includes('P'+number+' —'));
        const svg=symbol.locator('svg');
        assert((await svg.getAttribute('aria-label')).includes('; '+shape));
        assert.equal(await svg.locator(selector).count(),1);
        assert.equal((await svg.locator('text').textContent()).trim(),String(number));
      }
      await visible(page.locator('.priority-clear').first(),'cleared symbol');
      assert.equal(await page.locator('.priority-clear').first().locator('svg circle').count(),1);
      await visible(page.getByText('Later stale check: 14 unknown tags.',{exact:true}),'later unknown tags');
      await visible(page.getByText('MISSING_READING_FOR_CONFIGURATION',{exact:true}).first(),'missing power evidence');
      await visible(page.getByRole('heading',{name:'PUE — unavailable',exact:true}),'unavailable PUE');
      await visible(page.getByText(/MISSING_IT_NETWORK_BOUNDARY/),'missing PUE denominator');
      await visible(page.getByText('Power at the end of this recorded period',{exact:true}).first(),'historical window-end label');
      assert((await page.locator('body').innerText()).includes('Opening this report displays the saved results.'));
      assert((await page.locator('body').innerText()).includes('Operators still need to try the screens, including with assistive tools.'));

      assert.equal(await page.locator('script,form,input,button,select,textarea,iframe,object,embed,a[href],link,img,audio,video').count(),0);
      const handlers=await page.locator('*').evaluateAll(nodes=>nodes.flatMap(node=>
        [...node.attributes].filter(a=>/^on/i.test(a.name)).map(a=>node.tagName+':'+a.name)));
      assert.deepEqual(handlers,[]);
      assert.equal(page.frames().length,1);
      const layout=await page.evaluate(()=>({viewport:innerWidth,
        documentWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,
        internallyScrollingTables:[...document.querySelectorAll('.table-scroll')]
          .filter(node=>node.scrollWidth>node.clientWidth+1).length}));
      if(layout.documentWidth>layout.viewport+1||layout.bodyWidth>layout.viewport+1){
        // Failure diagnostics only: retain both strict overflow assertions below.
        // Distinguish page/text overflow from content inside permitted table scrolls.
        const diagnostics=await page.evaluate(()=>{
          const label=node=>node.tagName.toLowerCase()+(node.id?'#'+node.id:'')+
            (node.getAttribute('class')?'.'+node.getAttribute('class').trim().replace(/\s+/g,'.'):'');
          const round=n=>Math.round(n*100)/100;
          const nodes=[...document.querySelectorAll('body *')],findings=[];
          for(const node of nodes.slice(0,4000)){
            const rect=node.getBoundingClientRect(),style=getComputedStyle(node);
            let ownTextRight=null;
            for(const text of [...node.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim()).slice(0,8)){
              const range=document.createRange();range.selectNodeContents(text);
              for(const line of [...range.getClientRects()].slice(0,256))
                ownTextRight=Math.max(ownTextRight??-Infinity,line.right+scrollX);
            }
            const right=rect.right+scrollX;
            if(right<=innerWidth+1&&node.scrollWidth<=node.clientWidth+1&&
                (ownTextRight===null||ownTextRight<=innerWidth+1))continue;
            const table=node.closest('.table-scroll'),ancestors=[];
            for(let parent=node.parentElement;parent&&ancestors.length<4;parent=parent.parentElement)
              ancestors.push(label(parent));
            findings.push({element:label(node),ancestors,
              text:node.textContent.replace(/\s+/g,' ').trim().slice(0,160),
              documentLeft:round(rect.left+scrollX),documentRight:round(right),width:round(rect.width),
              clientWidth:node.clientWidth,scrollWidth:node.scrollWidth,
              ownTextRight:ownTextRight===null?null:round(ownTextRight),
              insideTableScroll:!!table&&table!==node,
              style:{display:style.display,width:style.width,minWidth:style.minWidth,maxWidth:style.maxWidth,
                overflowX:style.overflowX,overflowWrap:style.overflowWrap,wordBreak:style.wordBreak,
                whiteSpace:style.whiteSpace,gridTemplateColumns:style.gridTemplateColumns,
                fontSize:style.fontSize,fontFamily:style.fontFamily}});
          }
          const sorted=findings.sort((a,b)=>Math.max(b.documentRight,b.ownTextRight??0)-
            Math.max(a.documentRight,a.ownTextRight??0));
          return {scrollX,viewport:innerWidth,totalElements:nodes.length,scannedElements:Math.min(nodes.length,4000),
            outsideTableScrollCount:sorted.filter(x=>!x.insideTableScroll).length,
            outsideTableScroll:sorted.filter(x=>!x.insideTableScroll).slice(0,24),
            insideTableScrollCount:sorted.filter(x=>x.insideTableScroll).length,
            insideTableScroll:sorted.filter(x=>x.insideTableScroll).slice(0,8)};
        });
        console.error('VIEWER_OVERFLOW_DIAGNOSTICS '+JSON.stringify(diagnostics));
      }
      assert(layout.documentWidth<=layout.viewport+1,'document overflows at '+viewport.width+'px: '+JSON.stringify(layout));
      assert(layout.bodyWidth<=layout.viewport+1,'body overflows at '+viewport.width+'px: '+JSON.stringify(layout));
      layouts.push({...layout,height:viewport.height,sensorRows:14,requirementRows:9});
      assert.deepEqual(forbiddenRequests,[],'report attempted a request outside its local HTML file');
      assert(requests.every(url=>url===reportUrl),'unexpected browser request');
      assert.deepEqual(errors,[],'browser errors');
    }
    console.log(JSON.stringify({scope:'CHROMIUM_RENDERING_SMOKE_ONLY',browserVersion:browser.version(),
      layouts,externalRequests:forbiddenRequests.length,browserErrors:errors.length,
      accessibilityCertification:false,operatorAcceptance:false,hardwareExecuted:false}));
    console.log('PASS actual Chromium: desktop and narrow mobile report rendering; all14 sensor labels/all9 checks, priority shapes/text, historical quality and unavailable PUE; no body overflow, external requests, scripts or controls');
    console.log('STILL OPEN: accessibility certification, operator usability and field acceptance; this is a rendering smoke test only');
  }finally{
    if(browser)await browser.close();
    if(directory)fs.rmSync(directory,{recursive:true,force:true});
  }
}
main().catch(error=>{
  const missing=/Cannot find module 'playwright'|Executable doesn't exist|Host system is missing dependencies to run browsers|ERR_BLOCKED_BY_ADMINISTRATOR/.test(String(error));
  if(missing){console.error('BLOCKED_VIEWER_BROWSER: required browser dependency or permission is unavailable.');console.error(error.message);process.exitCode=2;}
  else{console.error(error);process.exitCode=1;}
});
