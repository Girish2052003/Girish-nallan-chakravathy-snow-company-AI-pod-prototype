'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {randomUUID}=require('node:crypto');
const {create}=require('../runtime/snow-v6/model');
const {applyFixture,acceptPage,checkpoint,SCHEMA}=require('../runtime/snow-v6/recovery');
const {meter}=require('../runtime/snow-v6/validation');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-v62-quantities-'));
try{
  let edge=checkpoint(path.join(dir,'edge.sqlite'),'quantities',{model:create('P40','L1'),index:0});
  const first=edge.read().model.config;
  edge.write(applyFixture(edge.read(),{kind:'config',at:10,version:2,settings:{samplePeriodS:10}}));
  const cases=[
    ['PM-01','power',null,'kW',200],['PM-01','energy',null,'kWh',1000],
    ['PM-01','apparentPower',null,'kVA',210],['PM-01','powerFactor',null,'1',0.95],
    ...['L1','L2','L3'].map(c=>['PM-01','voltage',c,'V',230]),
    ...['L1','L2','L3','N'].map(c=>['PM-01','current',c,'A',c==='N'?2:290]),
    ['HM-FARM','power',null,'kWth',180],['HM-FARM','energy',null,'kWhth',2000],
    ['HM-FARM','flow',null,'m3/h',6.2],['HM-FARM','supplyTemperature',null,'Cel',53],
    ['HM-FARM','returnTemperature',null,'Cel',28]
  ];
  const events=cases.map(([id,quantity,channel,unit,value])=>({kind:'meter',id,quantity,...(channel?{channel}:{}),unit,value,
    sampleId:'capture-1',observedAt:5,at:20,configVersion:1,configHash:first.hash}));
  for(const event of events)edge.write(applyFixture(edge.read(),event));
  edge.close();edge=checkpoint(path.join(dir,'edge.sqlite'),'quantities',{});
  for(const event of events)edge.write(applyFixture(edge.read(),{...event,at:21}));
  const rows=edge.read().model.noc.receipts;
  const captured=rows.filter(r=>r.kind==='meter');assert.equal(captured.length,16);
  for(const row of captured){meter(row.value,row.at);assert.equal(row.value.configuration.hash,first.hash);assert.equal(row.value.configurationSupersededAt,10);}
  assert.equal(new Set(captured.filter(r=>r.value.quantity==='current').map(r=>r.value.channel)).size,4);
  const examples=[
    {...events[0],value:-1},{...events[0],quality:'MISSING'},
    {...events[2],unit:'kW'},{...events[3],value:1.001},{...events[3],value:-1.001},
    {...events[4],channel:'N'},{...events[4],channel:undefined},{...events[7],channel:'L4'},
    {...events[13],value:-1},{...events[13],unit:'L/min'},
    {...events[14],value:-274},{...events[14],unit:'K'},{...events[0],channel:'L1'}
  ];
  for(const event of examples)assert.throws(()=>applyFixture(edge.read(),{...event,at:22}),/METER/);
  const xs={index:0,model:create()};
  assert.throws(()=>applyFixture(xs,{...events[11],at:0,observedAt:0,configHash:xs.model.config.hash}),/METER/);
  const stream=randomUUID();let projection={stream:null,cursor:0,head:0,latest:null,gaps:0,saved:[]};
  for(let i=0;i<rows.length;i+=8)projection=acceptPage(projection,{mode:'SIMULATION_ONLY',schema:SCHEMA,stream,pod:'L1',head:rows.at(-1).seq,events:rows.slice(i,i+8)},'L1');
  assert.equal(Object.keys(projection.meters).length,16);
  const bad={...captured[7],seq:projection.cursor+1,at:22,value:{...captured[7].value,channel:'L4'}};
  assert.throws(()=>acceptPage(projection,{mode:'SIMULATION_ONLY',schema:SCHEMA,stream,pod:'L1',head:bad.seq,events:[bad]},'L1'),/METER_PROVENANCE/);
  edge.close();
  console.log('PASS W03/W04: 16 electrical and heat channels retain exact capture configuration through late delivery, duplicate retries, edge restart and NOC validation');
  console.log('PASS invalid units, channels, nonfinite/range/quality and XS heat-meter applicability denied; canonical fixture units are not a vendor read map');
}finally{fs.rmSync(dir,{recursive:true,force:true});}
