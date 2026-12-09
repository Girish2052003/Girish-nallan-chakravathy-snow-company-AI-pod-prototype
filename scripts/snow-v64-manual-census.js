'use strict';

const {withPublicPage} = require('./snow-v64-public-page');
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
  await withPublicPage(rootURL, url => !url.pathname.startsWith('/cdn-cgi/') && /\.(?:js|css)$/.test(url.pathname), async page => {
    // Open the field manual after the page initializes its overlay. Reset pod
    // is a different button and changes the board.
    await page.locator('#wiki-overlay').waitFor({state:'attached', timeout:60000});
    if (!await page.locator('#wiki-overlay').isVisible()) await page.locator('#btn-wiki').click();
    await page.locator('#wiki-content h2').waitFor();
    await page.locator('.wiki-nav-item').first().waitFor({state:'attached'});
    const visible = await page.evaluate(capture);
    checkRendered(visible);
    console.log('PASS current public manual matches reviewed article and block hashes; '+visible.length+' articles, '+visible.reduce((n,a)=>n+a.blocks.length,0)+' blocks');
  });
}
if(require.main===module)verifyPublicManual().catch(e=>{console.error(e.message);process.exitCode=1;});
