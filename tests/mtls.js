'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const https = require('node:https');
const {startFleet} = require('../runtime/server');
const {Gateway} = require('../runtime/edge');
const {startSecureRelay,createSecureFetch} = require('../runtime/mtls');

test('Mutual TLS binds one issued certificate and bearer to one gateway; the central boot fence remains active',async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'snow-tls-check-'));
  let service, relay, foreign;
  try {
    service = await startFleet({stateDir:dir});
    relay = await startSecureRelay(service);
    foreign = await startSecureRelay(service);
    const pod = 'XS-01';
    const client = relay.clients[pod];
    const allowed = createSecureFetch(client);
    const headers = {'Authorization':'Bearer '+service.tokens[pod],'Content-Type':'application/json'};
    const gateway = new Gateway({podId:pod,stateDir:dir,url:service.url,token:service.tokens[pod],
      worker:{protect(){},snapshot(){return {};}}});
    const frame = gateway.capture();
    const submit = (body,credentials=headers) => allowed(relay.url+'/api/telemetry',{
      method:'POST',headers:credentials,body:JSON.stringify(body)});
    assert.equal((await submit(frame)).status,200);
    assert.equal((await submit({...frame,pod_id:'L-02'})).status,403);
    assert.equal((await submit(frame,{...headers,Authorization:'Bearer '+service.tokens['L-02']})).status,403);
    assert.equal((await submit(frame,{})).status,403);
    const bootHeaders = {...headers,'X-Nexus-Boot':frame.boot_id};
    assert.equal((await allowed(relay.url+'/api/dispatch',{headers:bootHeaders})).status,200);
    assert.equal((await allowed(relay.url+'/api/dispatch',{headers:{...headers,'X-Nexus-Boot':'old-boot'}})).status,409);
    const intent = await (await allowed(relay.url+'/api/dispatch',{headers:bootHeaders})).json();
    const ack = await allowed(relay.url+'/api/result',{method:'POST',headers:bootHeaders,
      body:JSON.stringify({...intent,outcome:'LOCAL_HOLD',applied:[]})});
    assert.equal(ack.status,200);
    assert.equal((await allowed(relay.url+'/api/fleet',{headers})).status,404);
    assert.equal((await allowed(relay.url+'/api/scenario',{method:'POST',headers,body:'{}'})).status,404);

    await assert.rejects(createSecureFetch({ca:client.ca})(relay.url+'/api/dispatch',{headers}));
    await assert.rejects(createSecureFetch({...foreign.clients[pod],ca:client.ca})(relay.url+'/api/dispatch',{headers}));
    await assert.rejects(createSecureFetch({...client,ca:foreign.clients[pod].ca})(relay.url+'/api/dispatch',{headers}));
    await assert.rejects(allowed(service.url+'/api/dispatch',{headers}),/loopback HTTPS/);
    await assert.rejects(new Promise((resolve,reject) => {
      const req = https.get(relay.url+'/api/dispatch',{...client,maxVersion:'TLSv1.2',agent:false,headers},res => {
        res.resume(); resolve();
      });
      req.once('error',reject);
    }));
  } finally {
    if (foreign) await foreign.close();
    if (relay) await relay.close();
    if (service) await service.close();
    fs.rmSync(dir,{recursive:true,force:true});
  }
});

test('The --mtls demo carries five real gateway processes through telemetry, dispatch and readback', async () => {
  const {launch,options} = require('../runtime/demo');
  const demo = await launch(options(['--mtls','--port','0','--interval-ms','200']));
  try {
    const deadline = Date.now()+10000;
    while (Date.now()<deadline) {
      const view = await (await fetch(demo.url+'/api/fleet')).json();
      const frequencies = view.devices.filter(d => d.quantity==='grid_frequency' && d.quality==='SIMULATED' && d.value===49.9);
      if (frequencies.length===5 && view.gateways.every(g => g.health==='HEALTHY') &&
          view.dispatch.length===5 && view.dispatch.every(d => d.received_at) &&
          view.dispatch.some(d => d.applied.length)) return;
      await new Promise(resolve => setTimeout(resolve,50));
    }
    assert.fail('Expected five fresh telemetry sources, five dispatch receipts and at least one applied synthetic job.');
  } finally {
    await demo.close();
  }
});
