'use strict';
const assert=require('node:assert/strict');
const {quote}=require('../model/public-compute-quote');
const {compareReviewed}=require('../scripts/snow-v64-compute-offers');
const ref=require('../evidence/snow-v64/public-compute-offers.json');
const {createHash}=require('node:crypto');

// The digest covers a Cartesian sweep of the amounts displayed by the public
// calculator. Its currency formatter rounds postings above $1m for display.
const usd=d=>d>=1e6?'$'+(d/1e6).toFixed(2)+' M':'$'+Math.round(d).toLocaleString('en-US');
function projection(){
  const values=[];
  for(const profile of ['XS','P40'])for(const product of ['GPU','COLOCATION']){
    const gpu=product==='GPU';
    const max=gpu?(profile==='XS'?72:168):(profile==='XS'?130:240);
    for(const years of gpu?[0,1,3,5]:[1,3,5])for(let quantity=gpu?8:10;quantity<=max;quantity+=gpu?8:5){
      const q=quote({profile,product,years,quantity});
      assert.equal(q.binding,false);
      assert.equal(q.includesVat,false);
      const value=years===0?'$'+(q.perHourCents/100).toFixed(2):usd(q.monthCents/100);
      const lines=years===0?['$'+(q.unitCents/100).toFixed(2)+' per GPU-hour','by the second, for what you use',usd(q.perDayCents/100),'none, stop any time']:
        gpu?['$'+(q.unitCents/100).toFixed(2)+' per GPU-hour',usd(q.contractCents/100),usd(q.prepaidCents/100),usd(q.onDemandComparisonCents/100)+' a month']:
        ['$'+(q.unitCents/100)+' per kW a month',usd(q.contractCents/100),usd(q.prepaidCents/100),'about $'+(q.separatePowerEstimateCentsPerKWh/100).toFixed(2)+' per kWh'];
      values.push([profile,product,years,quantity,value,lines]);
    }
  }
  return values;
}
function verify(){
  const values=projection();
  assert.equal(values.length,336);assert.equal(ref.choices,values.length);
  const result={choices:values.length,displaySha256:createHash('sha256').update(JSON.stringify(values)).digest('hex')};
  compareReviewed(result);
  assert.throws(()=>compareReviewed({...result,choices:result.choices-1}),/number of published price choices changed/);
  assert.throws(()=>compareReviewed({...result,displaySha256:'0'.repeat(64)}),/displayed prices changed/);
  const base={profile:'XS',product:'GPU',years:5,quantity:16};
  assert.equal(quote(base).prepaidCents,12614400);
  assert.deepEqual(quote({...base,years:0}).budgetHours.map(x=>x.hours),[18,94,470]);
  for(const delta of [{profile:'xs'},{product:'toString'},{quantity:0},{quantity:9},{quantity:80},{quantity:Infinity},{years:2},{years:'1'},{product:'COLOCATION',years:0}]) {
    assert.throws(()=>quote({...base,...delta}),/QUOTE_/);
  }
  console.log('PASS 336 price choices compared to the saved public calculator result, both pod profiles, valid terms and amounts, budgets and invalid inputs');
}
if(require.main===module)verify();
module.exports={projection};
