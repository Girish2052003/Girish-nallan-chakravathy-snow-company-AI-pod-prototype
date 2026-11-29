'use strict';
// IANA civil-time recurrence, with explicit gap/fold policy.
module.exports=(function calendarFactory(){
  const DAY=86400000, MIN=60000, CACHE=new Map();
  function check(c,m){if(!c)throw Error(m);}
  function formatter(zone){
    check(typeof zone==="string"&&zone.length<=80&&/^[A-Za-z0-9_+/-]+$/.test(zone),"CALENDAR_ZONE");
    if(!CACHE.has(zone)){
      let f;try{f=new Intl.DateTimeFormat("en-GB",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});}
      catch{throw Error("CALENDAR_ZONE");}
      if(CACHE.size>=128)CACHE.clear();
      CACHE.set(zone,f);
    }
    return CACHE.get(zone);
  }
  function civil(ms,zone){
    const p={};for(const part of formatter(zone).formatToParts(ms))if(["year","month","day","hour","minute"].includes(part.type))p[part.type]=Number(part.value);
    return p;
  }
  function normalize(v){
    check(v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).every(k=>["zone","hour","minute","days"].includes(k)),"CALENDAR_SHAPE");
    formatter(v.zone);
    check(Number.isInteger(v.hour)&&v.hour>=0&&v.hour<24&&Number.isInteger(v.minute)&&v.minute>=0&&v.minute<60,"CALENDAR_TIME");
    const days=v.days??[1,2,3,4,5,6,7];
    check(Array.isArray(days)&&days.length>=1&&days.length<=7&&days.every(d=>Number.isInteger(d)&&d>=1&&d<=7)&&new Set(days).size===days.length,"CALENDAR_DAYS");
    return {zone:v.zone,hour:v.hour,minute:v.minute,days:[...days].sort((a,b)=>a-b)};
  }
  const civilMs=p=>Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute);
  function resolve(p,zone){
    const naive=civilMs(p),offsets=new Set();
    for(let i=-36;i<=36;i+=6){
      const probe=naive+i*3600000;
      offsets.add(civilMs(civil(probe,zone))-probe);
    }
    const candidates=[];
    for(const offset of offsets){
      const t=naive-offset,c=civil(t,zone);
      if(["year","month","day","hour","minute"].every(k=>p[k]===c[k]))candidates.push(t);
    }
    // Spring gap: no candidate. Fall fold: use the first civil-time occurrence only.
    return candidates.length?Math.min(...candidates):null;
  }
  function nextOccurrence(v,after){
    const c=normalize(v);
    check(Number.isSafeInteger(after)&&after>=Date.UTC(2000,0,1)&&after<Date.UTC(2100,0,1),"CALENDAR_RANGE");
    const today=civil(after,c.zone),start=Date.UTC(today.year,today.month-1,today.day);
    for(let i=0;i<=15;i++){
      const d=new Date(start+i*DAY),weekday=d.getUTCDay()||7;
      if(!c.days.includes(weekday))continue;
      const p={year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate(),hour:c.hour,minute:c.minute};
      const t=resolve(p,c.zone);if(t!==null&&t>after)return t;
    }
    throw Error("CALENDAR_NO_OCCURRENCE");
  }
  return {normalize,nextOccurrence};
})();
