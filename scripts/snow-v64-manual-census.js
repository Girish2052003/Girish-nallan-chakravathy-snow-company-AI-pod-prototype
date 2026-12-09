'use strict';

const {chromium} = require('playwright');
const {verify,checkRendered} = require('../tests/snow-v64-manual-census');
const rootURL='https://power.snowpod.eu/';

// The browser can navigate the public manual by article ID even on a narrow
// display. The census includes embedded links, table cells and callout text.
const capture = () => {
  const selector='p,li,th,td,h1,h2,h3,h4,h5,h6,pre,dt,dd,button,blockquote,div';
  return Array.from(document.querySelectorAll('.wiki-nav-item'), a=>a.dataset.goto).map(id=>{
    document.querySelector('.wiki-nav-item[data-goto="'+id+'"]').click();
    const article=document.querySelector('#wiki-content'), walker=document.createTreeWalker(article,NodeFilter.SHOW_TEXT);
    const blocks=[];
    for (let node=walker.nextNode(); node; node=walker.nextNode()) {
      if (!node.textContent.trim()) continue;
      const range=document.createRange();range.selectNodeContents(node);
      if(!range.getClientRects().length) continue;
      const owner=node.parentElement.closest(selector)||node.parentElement;
      const last=blocks.at(-1);
      if(last?.owner===owner)last.raw+=node.textContent;
      else blocks.push({owner,raw:node.textContent});
    }
    const text=article.innerText;
    const collapsed=v=>v.replace(/\s/g,'');
    if(collapsed(text)!==collapsed(blocks.map(q=>q.raw).join(''))) {
      // CSS text-transform changes some display labels.
      const display=v=>collapsed(v).toLocaleLowerCase();
      if(display(text)!==display(blocks.map(q=>q.raw).join('')))throw Error('Missing or duplicated visible text: '+id);
    }
    return {id,text,blocks:blocks.map(({owner,raw})=>{const cell=owner.closest('th,td');return {tag:owner.tagName,raw:raw.replace(/\s+/g,' ').trim(),tableCell:cell?[Array.from(article.querySelectorAll('table')).indexOf(cell.closest('table'))+1,cell.parentNode.rowIndex+1,cell.cellIndex+1]:null};})};
  });
};

async function verifyPublicManual() {
  verify();
  const options = {headless:true, args:['--no-sandbox','--disable-dev-shm-usage']};
  if(process.env.CHROMIUM_PATH) options.executablePath=process.env.CHROMIUM_PATH;
  if(process.env.HTTPS_PROXY) options.proxy={server:process.env.HTTPS_PROXY};
  const browser=await chromium.launch(options);
  try {
    const page=await browser.newPage({ignoreHTTPSErrors:process.env.SNOW_CENSUS_PROXY_TLS==='1'});
    await page.goto(rootURL,{waitUntil:'domcontentloaded'});
    await page.locator('.wiki-nav-item').first().waitFor({state:'attached'});
    const title=page.locator('#wiki-content h2');
    if(!await title.isVisible())await page.locator('#btn-manual').evaluate(button=>button.click());
    if(!await title.isVisible())await page.keyboard.press('Tab');
    await title.waitFor();
    const visible=await page.evaluate(capture);
    checkRendered(visible);
    console.log('PASS current public manual matches reviewed article and block hashes; '+visible.length+' articles');
  } finally {await browser.close();}
}
if(require.main===module)verifyPublicManual().catch(e=>{console.error(e.message);process.exitCode=1;});
