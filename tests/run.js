"use strict";
const {runNexusTests}=require("../engine.js");
const results=runNexusTests();
for(const t of results) console.log((t.pass?"PASS":"FAIL")+" — "+t.name+(t.error?" — "+t.error:""));
const passed=results.filter(t=>t.pass).length;
console.log("\n"+passed+" / "+results.length+" deterministic model checks passed.");
console.log("Simulation scope only; not hardware, live API, security or field safety certification.");
if(passed!==results.length) process.exitCode=1;
