"use strict";
// Mock-DOM integration tests, not a real-browser acceptance suite.
async function runUI(N,mount,checks){
 class FakeNode{
  constructor(tag){this.tag=tag;this.children=[];this.events={};this.textContent="";this.value="";this.hidden=false;}
  append(...children){this.children.push(...children);}
  replaceChildren(...children){this.children=children;this.textContent="";}
  addEventListener(type,handler){this.events[type]=handler;}
  async click(action){if(this.events.click)await this.events.click({target:{closest:()=>action?{dataset:{action}}:null}});}
  removeAttribute(name){delete this[name];}
  flat(){return [this.textContent,...this.children.map(x=>x.flat())].join(" ");}
 }
 const ids=["company-message","company-stats","model-table","offer-table","reservation-table","usage-table","review-table","audit-table","sector","catalog-table","actions","reserve","approve","meter","budget","host","circuit","native-circuit","native-download","checks","checks-result","fleet-read","fleet-status","fleet-table"];
 const dom=Object.fromEntries(ids.map(id=>[id,new FakeNode(id)]));
 const doc={getElementById:id=>{if(!dom[id])throw Error("Missing DOM ID "+id);return dom[id];},createElement:tag=>new FakeNode(tag)};
 const calls=[];let failed=false;const fetcher=async(path,options)=>{calls.push({path,method:options.method});if(failed)throw Error("fixture offline");return {ok:true,json:async()=>({mode:"distributed-simulation",pods:[{id:"XS-FIXTURE",status:"HEALTHY",edgeHealth:"UP",power:35,trip:false}]})};};
 const ui=mount(doc,N,checks,fetcher,"http:");
 const assert=(v,m)=>{if(!v)throw Error(m);};
 const results=[];
 async function test(name,fn){try{await fn();results.push({name,pass:true});}catch(e){results.push({name,pass:false,error:String(e)});}}
 await test("Catalog and empty model table mount",()=>{assert(dom["catalog-table"].flat().includes("Salmon"),"salmon profile missing");assert(dom["model-table"].flat().includes("No entries"),"expected empty table");});
 await test("Portfolio actions produce seven reviewed deliveries",async()=>{for(const a of ["queue","start","advance","validate","deploy"])await dom.actions.click(a);assert(ui.view().models.filter(m=>m.state==="DEPLOYED").length===7,"seven deployments expected");});
 await test("Retraining and rollback restore previous version",async()=>{const prior=ui.view().models.find(m=>m.tenant==="vet-fr").id;for(const a of ["retrain","start","advance","validate","deploy","rollback"])await dom.actions.click(a);assert(ui.view().models.find(m=>m.id===prior).state==="DEPLOYED","rollback failed");});
 await test("Request, approval, usage and budget rejection display",async()=>{for(const k of ["reserve","approve","meter","budget"])await dom[k].click();assert(dom["usage-table"].flat().includes("40000"),"usage missing");assert(dom["company-message"].textContent.includes("BUDGET_LIMIT"),"over-budget not rejected");});
 await test("Host and electrical reviews remain non-operational",async()=>{await dom.host.click();await dom.circuit.click();assert(dom["review-table"].flat().includes("REVIEW_REQUIRED"),"review missing");assert(dom["review-table"].flat().includes("SURVEY_REQUIRED"),"survey missing");});
 await test("Fleet read uses GET only and clears unavailable snapshot",async()=>{await dom["fleet-read"].click();assert(dom["fleet-table"].flat().includes("XS-FIXTURE"),"snapshot missing");failed=true;await dom["fleet-read"].click();assert(dom["fleet-status"].textContent.includes("No fresh"),"failure not visible");assert(!dom["fleet-table"].flat().includes("XS-FIXTURE"),"stale data displayed as fresh");assert(calls.length===2&&calls.every(c=>c.path==="/api/fleet"&&c.method==="GET"),"unexpected request");});
 await test("Model check button renders 31 passing checks",async()=>{await dom.checks.click();assert(dom["checks-result"].textContent.includes("31/31"),"check result missing");});
 await test("Reset clears company fixtures without another fleet request",async()=>{await dom.actions.click("reset");assert(ui.view().models.length===0&&calls.length===2,"reset affected fleet");});
 return results;
}
module.exports=runUI;
if(require.main===module)runUI(require("../model/company.js"),require("../company-ui.js"),require("./company.js")).then(rows=>{for(const r of rows)console.log((r.pass?"PASS ":"FAIL ")+r.name+(r.error?" "+r.error:""));console.log(rows.filter(r=>r.pass).length+"/"+rows.length+" company mock-DOM checks passed");if(rows.some(r=>!r.pass))process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1;});
