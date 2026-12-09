'use strict';
// Capture the public calculator entry point without ordering, applying or submitting anything.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const {withPublicPage}=require('./snow-v64-public-page');
const base='https://compute.snowpod.eu/';
const script=new URL('compute/compute.js',base).href;
const sha=b=>createHash('sha256').update(b).digest('hex');

async function capture(){
  return withPublicPage(base, (url, kind) => kind === 'script' && url.pathname === new URL(script).pathname, async (page, reads) => {
    const entry = [...reads.keys()].find(url => new URL(url).pathname === new URL(script).pathname);
    if (!entry) throw Error('The public calculator page did not request its price script: ' + script);
    const sourceSha256 = (await reads.get(entry)).sha256;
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
    return {schema:'snow.public-compute-offer-projection/1',url:base,script:entry,sourceSha256,
      retrieved:new Date().toISOString(),choices:values.length,displaySha256:sha(JSON.stringify(values)),
      order:'XS then P40, GPU then COLOCATION, terms in published order, ascending discrete quantity',
      fields:['profile','product','termYears','quantity','displayPrice','four ordered displayed monetary breakdown values and terms'],
      scope:'Public calculator observations in Chromium. No pricing, contract or capacity authority is delegated.'};
  });
}
if(require.main===module)capture().then(r=>{
  const destination=process.argv[2];
  if(destination)fs.writeFileSync(destination,JSON.stringify(r,null,2)+'\n',{flag:'wx'});
  console.log(r.choices+' choices '+r.displaySha256);
}).catch(err=>{console.error(err);process.exitCode=1;});
