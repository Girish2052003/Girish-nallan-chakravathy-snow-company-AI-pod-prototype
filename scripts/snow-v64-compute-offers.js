'use strict';
// Capture the public calculator entry point without ordering, applying or submitting anything.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const {chromium}=require('playwright');
const base='https://compute.snowpod.eu/';
const script=new URL('compute/compute.js',base).href;
const sha=b=>createHash('sha256').update(b).digest('hex');

async function capture(){
  const opts={headless:true,args:['--no-sandbox','--disable-dev-shm-usage']};
  if(process.env.CHROMIUM_PATH)opts.executablePath=process.env.CHROMIUM_PATH;
  if(process.env.HTTPS_PROXY)opts.proxy={server:process.env.HTTPS_PROXY};
  const browser=await chromium.launch(opts);
  try{
    const page=await browser.newPage({ignoreHTTPSErrors:process.env.SNOW_CENSUS_PROXY_TLS==='1'});
    await page.route('**/*',route=>{
      const r=route.request();
      return r.method()==='GET' && (r.url()===base||r.url()===script) ? route.continue() : route.abort();
    });
    const js=page.waitForResponse(r=>r.url()===script && r.status()===200);
    await page.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
    const sourceSha256=sha(await (await js).body());
    await page.locator('button[data-years="5"]').waitFor({state:'attached'});
    const values=await page.evaluate(()=>{
      const rows=[];
      const click=selector=>document.querySelector(selector).click();
      for(const [profile,pod] of [['XS','xs'],['P40','40']])for(const [product,mode] of [['GPU','gpu'],['COLOCATION','colo']]){
        click('[data-product="'+mode+'"]');click('[data-pod="'+pod+'"]');
        for(const term of Array.from(document.querySelectorAll('#terms [data-years]'),el=>Number(el.dataset.years))){
          click('[data-years="'+term+'"]');
          const range=document.querySelector('#qty');
          for(let n=Number(range.min);n<=Number(range.max);n+=Number(range.step)){
            range.value=String(n);range.dispatchEvent(new Event('input'));
            rows.push([profile,product,term,n,document.querySelector('#q-month').textContent,
              Array.from(document.querySelectorAll('#q-lines dd'),e=>e.textContent)]);
          }
        }
      }
      return rows;
    });
    assert.equal(values.length,336);
    return {schema:'snow.public-compute-offer-projection/1',url:base,script,sourceSha256,
      retrieved:new Date().toISOString(),choices:values.length,displaySha256:sha(JSON.stringify(values)),
      order:'XS then P40, GPU then COLOCATION, terms in published order, ascending discrete quantity',
      fields:['profile','product','termYears','quantity','displayPrice','four ordered displayed monetary breakdown values and terms'],
      scope:'Public calculator observations in Chromium. No pricing, contract or capacity authority is delegated.'};
  } finally {await browser.close();}
}
if(require.main===module)capture().then(r=>{
  const destination=process.argv[2];
  if(destination)fs.writeFileSync(destination,JSON.stringify(r,null,2)+'\n',{flag:'wx'});
  console.log(r.choices+' choices '+r.displaySha256);
}).catch(err=>{console.error(err);process.exitCode=1;});
