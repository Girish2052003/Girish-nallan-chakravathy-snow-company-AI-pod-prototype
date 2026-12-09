'use strict';

(function expose(factory) {
  const model = factory();
  if (typeof module === 'object' && module.exports) module.exports = model;
  else model.mount(document);
})(function defineQuote() {
  const reviewed = '2026-12-09';
  const profiles = {XS: {gpus:72,kw:130}, P40:{gpus:168,kw:240}};
  const rateCents = {GPU:{0:664,1:410,3:380,5:360}, COLOCATION:{1:18000,3:16500,5:15000}};
  function bounds(profile, product) {
    if (!Object.hasOwn(profiles,profile) || !Object.hasOwn(rateCents,product)) throw Error('QUOTE_PROFILE');
    return product === 'GPU' ? {min:8, max:profiles[profile].gpus, step:8} :
      {min:10, max:profiles[profile].kw, step:5};
  }
  function quote({profile, product, years, quantity}) {
    const {min,max,step} = bounds(profile,product);
    if (!Number.isInteger(years) || !Object.hasOwn(rateCents[product],years)) throw Error('QUOTE_TERM');
    if (!Number.isInteger(quantity) || quantity<min || quantity>max || (quantity-min)%step) throw Error('QUOTE_QUANTITY');
    const unitCents=rateCents[product][years];
    const gpu=product==='GPU';
    const perHourCents=gpu ? quantity*unitCents : null;
    const monthCents=gpu ? 730*perHourCents : quantity*unitCents;
    return {reviewed, profile, product, quantity, years, currency:'USD', includesVat:false, binding:false, unitCents,
      perHourCents, perDayCents:years===0 ? perHourCents*24 : null, monthCents,
      contractCents:years ? monthCents*years*12 : null, prepaidCents:years ? monthCents*3 : 0,
      onDemandComparisonCents:gpu && years ? 730*quantity*rateCents.GPU[0] : null,
      separatePowerEstimateCentsPerKWh:gpu ? null : 17,
      budgetHours:years===0 ? [2000,10000,50000].map(usd=>({usd,hours:Math.floor(usd*100/perHourCents)})) : []};
  }
  function mount(doc) {
    const form=doc.getElementById('compute-quote');
    if (!form) return;
    const {profile,product,years,quantity}=form.elements;
    const output=doc.getElementById('quote-result');
    const usd=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
    function update(event) {
      const gpu=product.value==='GPU';
      const {min,max,step}=bounds(profile.value,product.value);
      const termZero=years.querySelector('[value="0"]');
      termZero.disabled=!gpu;
      if(!gpu && years.value==='0') years.value='1';
      Object.assign(quantity,{min,max,step});
      if(event && (event.target===product || event.target===profile)) {
        quantity.value=Math.max(min,Math.min(max,min+Math.round((Number(quantity.value)-min)/step)*step));
      }
      doc.getElementById('quote-quantity-label').textContent=gpu?'GPUs':'IT power (kW)';
      if(!quantity.checkValidity()){output.textContent='Enter '+min+'–'+max+' in steps of '+step+'.';return;}
      const q=quote({profile:profile.value,product:product.value,years:Number(years.value),quantity:Number(quantity.value)});
      const lines=q.years===0 ?
        [usd(q.perHourCents)+' per hour while running',usd(q.perDayCents)+' per full day',usd(q.monthCents)+' for 730 hours',
          'Monthly budget hours '+q.budgetHours.map(v=>usd(v.usd*100)+' ≈ '+v.hours+' h').join(' · ')] :
        [usd(q.monthCents)+' per month',usd(q.contractCents)+' over the term',
          usd(q.prepaidCents)+' at signing, applied to the last three months',
          gpu?usd(q.onDemandComparisonCents)+' per 730 hours on demand':'Electricity billed separately, public guide '+usd(q.separatePowerEstimateCentsPerKWh)+'/kWh'];
      output.textContent=lines.join(' · ');
    }
    form.addEventListener('input',update);
    form.addEventListener('submit',event=>event.preventDefault());
    update();
  }
  return {quote,bounds,mount};
});
