'use strict';
// Recompute evidence assertions only. This does not execute or emulate a cluster.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const workspace='/workspace/scratch/e846d02d3ab4';
const base=path.join(workspace,'research/github-acceptance/47942842366');
const artifact=path.join(base,'cluster'),repository=path.join(workspace,'snow-nexus');
const output=path.join(workspace,'research/ci-independent/cluster-47942842366-evidence-review.json');
const get=f=>JSON.parse(fs.readFileSync(path.join(artifact,f),'utf8'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const ci=get('ci-result.json'),source=get('source.json'),acceptance=get('acceptance/result.json');
const archiveSha256=sha(fs.readFileSync(path.join(base,'cluster.zip')));
assert.equal(archiveSha256,'09ba8c45f8179047c7987114e4c3b33b5c4152145c1b2f66d84d875fc1cc3901');
for(const [file,expected]of Object.entries(ci.files))assert.equal(sha(fs.readFileSync(path.join(artifact,file))),expected,file);
const files=fs.readdirSync(artifact,{recursive:true,withFileTypes:true}).filter(x=>x.isFile())
  .map(x=>path.relative(artifact,path.join(x.parentPath,x.name))).sort();
assert.deepEqual(files,[...Object.keys(ci.files),'ci-result.json'].sort());
assert.equal(ci.status,'PASSED');assert.equal(ci.exitCode,0);assert.equal(ci.commandExitCode,0);
assert.equal(ci.clusterAcceptance,'PASSED');assert.equal(ci.sourceUnchanged,true);assert.equal(source.cleanCheckout,true);
assert.deepEqual(ci.sourceChanges,[]);assert.equal(acceptance.status,'PASSED');assert.equal(acceptance.exitCode,0);
assert.equal(ci.commit,source.commit);assert.equal(ci.tree,source.tree);
assert.equal(source.tree,'f40ebfc23ffb17b81347b8a266f8a2f5351fd379');
for(const [file,expected]of Object.entries(source.sourceHashes)){
  const bytes=execFileSync('git',['show',source.tree+':'+file],{cwd:repository,maxBuffer:10*1024*1024});
  assert.equal(sha(bytes),expected,file);
}
assert.equal(source.sourceHashes['runtime/snow-v6/workload-bridge.js'],'06b02d686c3a16a578d684cdb320a12636ff0e1129165ea785e4b69f0c156f1c');
const image=get('fixture-image.json')[0],baseImage=get('base-image.json')[0],kindImage=get('kind-node-image.json')[0];
assert.equal(image.Config.Labels['org.opencontainers.image.revision'],source.commit);
assert(baseImage.RepoDigests.includes('node@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530'));
assert(kindImage.RepoDigests.includes('kindest/node@sha256:07b2536e30b803ed61d1677a79df6115f798ce64c80f9e22f6ed45afd09323c0'));
assert.equal(get('acceptance/noc-runtime-versions.json').node,'24.22.3');
const snap=n=>get('acceptance/'+n+'.json');
const xs=snap('xs'),noc=snap('noc'),cut=snap('cut-xs'),ash=snap('local-ash'),before=snap('before-noc'),after=snap('after-noc');
const restored=snap('restored-noc'),restoredXs=snap('restored-xs'),second=snap('second-site'),destination=snap('destination');
const moved=snap('moved'),oldXs=snap('old-xs'),newXs=snap('new-xs');
assert(xs.workload.worker.execution.completedJobs>=2);assert.equal(noc.sources['XS-01'].quality,'FIXTURE');assert(noc.sources['XS-01'].cursor>0);
const initialObserved=noc.workload.events.filter(e=>e.kind==='OBSERVATION_ACCEPTED'&&e.body.pod==='XS-01');
const firstOffer=noc.workload.events.find(e=>e.kind==='WORKSET_OFFER'&&e.body.pod==='XS-01');
assert(xs.adapter.failed>0);assert(initialObserved.length>=2);
assert.equal(initialObserved[0].body.sequence,1);assert.equal(initialObserved[1].body.sequence,2);
assert(initialObserved[0].body.at<initialObserved[1].body.at);
assert(initialObserved[0].seq<initialObserved[1].seq&&initialObserved[1].seq<firstOffer.seq);
assert.equal(after.adapter.accepted,0,'replacement NOC evidence is captured before any source can repopulate it');
assert.equal(cut.workload.worker.execution.activeLease,null);assert(cut.lastWorkloadError);assert.equal(cut.reporting.local.transport,'FIBRE');
assert.equal(ash.reporting.local.localAsh,true);assert(ash.reporting.queued>0);assert.equal(before.sources['XS-01'].quality,'STALE_OBSERVATION');
for(const key of ['origin','cursor','head','saved','snapshot','snapshotReceivedAt'])assert.deepEqual(after.sources['XS-01'][key],before.sources['XS-01'][key],key);
assert.deepEqual(after.workload.reservations,before.workload.reservations);assert.notEqual(before.processBoot,after.processBoot);
assert.equal(restored.sources['XS-01'].quality,'FIXTURE');assert.equal(restored.sources['XS-01'].snapshot.localAsh,true);
assert.equal(restoredXs.workload.worker.execution.activeLease.jobs.length,2);
assert(second.sources['P40-02'].cursor>0);assert.equal(second.sources['P40-02'].snapshot.running,21);
const cpuResult=destination.workload.worker.execution.latest.results.find(r=>r.job==='J-KUBE-MOVE');assert(cpuResult);
assert.equal(cpuResult.multiplyAccumulates,32768);assert.match(cpuResult.digest,/^[0-9a-f]{64}$/);
assert(!moved.workload.reservations.find(r=>r.pod==='XS-01').jobs.includes('J-KUBE-MOVE'));
assert(moved.workload.reservations.find(r=>r.pod==='P40-02').jobs.includes('J-KUBE-MOVE'));
assert(moved.workload.reservations.find(r=>r.pod==='XS-01').jobs.includes('J-KUBE-PIN'));
const release=moved.workload.events.find(e=>e.kind==='STOP_OR_WORK_READBACK_ACCEPTED'&&e.body.pod==='XS-01'&&
  e.body.revision===2&&!e.body.duplicate&&!e.body.applied.includes('J-KUBE-MOVE'));
const destinationOffer=moved.workload.events.find(e=>e.kind==='WORKSET_OFFER'&&e.body.pod==='P40-02'&&e.body.work.includes('J-KUBE-MOVE'));
assert(release&&destinationOffer&&release.seq<destinationOffer.seq);
assert(oldXs.workload.history.some(e=>e.kind==='ACK_AFTER_CPU_STOP'&&e.body.revision===2&&
  !e.body.applied.includes('J-KUBE-MOVE')&&e.execution.activeLease===null));
assert.equal(oldXs.reporting.origin,newXs.reporting.origin);assert.equal(newXs.reporting.local.localAsh,true);
assert.notEqual(oldXs.processBoot,newXs.processBoot);assert.equal(newXs.lastWorkloadError,'OBSERVATION_REJECTED_409');
assert.equal(newXs.workload.worker.execution.activeLease,null);assert.equal(newXs.workload.worker.execution.completedJobs,0);
assert.equal(newXs.lastReport.acknowledged,true);assert(newXs.reporting.cursor>oldXs.reporting.cursor);
const cluster=get('cluster-resources.json'),resources=get('acceptance/final-resources.json'),diagnostics=get('fixture-diagnostics.json');
const nodes=cluster.items.filter(x=>x.kind==='Node');assert.equal(nodes.length,1);
const pods=resources.items.filter(x=>x.kind==='Pod'),pvcs=resources.items.filter(x=>x.kind==='PersistentVolumeClaim');
assert.equal(pods.length,3);assert.equal(pvcs.length,3);
for(const pod of pods){assert.equal(pod.status.phase,'Running');assert(pod.status.containerStatuses.every(c=>c.ready));
  assert.equal(pod.spec.securityContext.runAsUser,1000);assert.equal(pod.spec.securityContext.fsGroup,1000);}
for(const pvc of pvcs){assert.equal(pvc.status.phase,'Bound');assert.equal(pvc.spec.storageClassName,'standard');}
const podReplacements=['snow-v62-noc-0','snow-v62-xs-0'].map(name=>{
  const uids=[...new Set(diagnostics.items.filter(e=>e.kind==='Event'&&e.involvedObject?.kind==='Pod'&&e.involvedObject.name===name).map(e=>e.involvedObject.uid))];
  assert.equal(uids.length,2);return {name,observedPodUids:uids};
});
const calico=cluster.items.filter(x=>x.kind==='Pod'&&x.metadata.name.startsWith('calico-'));
assert.equal(calico.length,2);assert(calico.every(p=>p.status.containerStatuses.every(c=>c.ready)));
const warnings=diagnostics.items.filter(e=>e.kind==='Event'&&e.type==='Warning').map(e=>({reason:e.reason,message:e.message,
  pod:e.involvedObject.name,uid:e.involvedObject.uid,firstTimestamp:e.firstTimestamp,lastTimestamp:e.lastTimestamp,count:e.count}));
const review={schema:'snow-v62-independent-cluster-review-1',reviewedAt:new Date().toISOString(),reviewer:'baseline_review',
  result:'PASSED_WITH_EXPLICIT_SCOPE',verificationLevel:'verified in an isolated cluster',
  workflowRunId:47942842366,jobId:147060528066,artifactId:16114777549,
  runUrl:'https://github.com/Girish2052003/Girish-nallan-chakravathy-snow-company-AI-pod-prototype/actions/runs/47942842366',
  publishedHead:'2e3c2a85bfe2a2a521144cd13eb7e2af717cfd3a',testedCommit:source.commit,testedTree:source.tree,
  integrity:{archiveSha256,evidenceFiles:files.length,verifiedEvidenceHashes:Object.keys(ci.files).length,
    verifiedSourceHashes:Object.keys(source.sourceHashes).length,sourceHashComparison:'Every source hash recomputed from the exact published Git tree, independent of the current working tree.',
    cleanCheckout:source.cleanCheckout,sourceUnchanged:ci.sourceUnchanged,
    rawJobLogSha256:sha(fs.readFileSync(path.join(workspace,'research/ci-independent/v62-cluster-147060528066.log')))},
  execution:{scope:acceptance.scope,status:acceptance.status,startedAt:acceptance.startedAt,completedAt:acceptance.completedAt,
    nodeCount:nodes.length,nodeRuntime:'24.22.3',kubernetes:get('acceptance/kubectl-server-version.json').serverVersion.gitVersion,
    calico:calico.map(p=>({name:p.metadata.name,images:p.spec.containers.map(c=>c.image),ready:true})),
    dockerImageConfigDigest:image.Id,podImageManifestDigests:[...new Set(pods.flatMap(p=>p.status.containerStatuses.map(c=>c.imageID)))],
    imageDigestNote:'Docker image configuration and containerd manifest digests identify different objects; build/load commands and imagePullPolicy Never bind the exercised fixture to this local build.',
    initialXsCompletedCpuJobs:xs.workload.worker.execution.completedJobs,
    startupRetry:{correctedBridgeSha256:source.sourceHashes['runtime/snow-v6/workload-bridge.js'],
      failedAdapterRequestsBeforeInitialSuccess:xs.adapter.failed,
      acceptedPendingSequence:initialObserved[0],acceptedCurrentSequence:initialObserved[1],firstWorksetOffer:firstOffer,
      interpretation:'The cluster encountered initial failed requests, accepted the retained sequence1 captured at plant time1, then accepted fresh sequence2 captured at time3 before the first offer. This directly exercises retry followed by current-state publication; the exact first transport error and deliberate accepted-but-lost-ACK injection are not recorded by this cluster test.'},
    trafficCut:{actualNetworkPolicy:true,simulatorTransport:cut.reporting.local.transport,
      lastWorkloadError:cut.lastWorkloadError,activeLease:cut.workload.worker.execution.activeLease,localAsh:ash.reporting.local.localAsh,queuedRows:ash.reporting.queued,
      nocQuality:before.sources['XS-01'].quality},
    nocReplacement:{differentProcessBoot:true,sourceUnreachableDuringComparison:true,
      equalFields:['origin','cursor','head','saved','snapshot','snapshotReceivedAt'],reservationsPreserved:true},
    move:{sourceReleaseSequence:release.seq,destinationOfferSequence:destinationOffer.seq,actualCpuResult:cpuResult,
      finalReservations:moved.workload.reservations,pinnedStayedAtXs:true},
    coldEdge:{sameTelemetryOrigin:true,localAshPreserved:true,newProcessBoot:true,error:newXs.lastWorkloadError,
      telemetryAcknowledged:newXs.lastReport.acknowledged,previousCursor:oldXs.reporting.cursor,newCursor:newXs.reporting.cursor,
      completedJobs:newXs.workload.worker.execution.completedJobs,activeLease:newXs.workload.worker.execution.activeLease},
    podReplacements,pvcs:pvcs.map(p=>({name:p.metadata.name,uid:p.metadata.uid,volume:p.spec.volumeName,phase:p.status.phase}))},
  retainedWarnings:warnings,
  warningInterpretation:'One canceled readiness probe belongs to the old XS Pod immediately after its deliberate deletion (job log23:19:05.930Z; warning timestamp23:19:06Z); the replacement is separately Ready. The warning is retained, not erased.',
  privacy:{separateReview:'cluster-47942842366-privacy-review.json',artifactBoundary:'No Secret object/value, credential file, private key, kubeconfig or persistent state database is included; generated fixture identifiers and public CNI configuration remain.'},
  remainingLimits:['One kind node only: no multi-host, physical-site or geographic availability proof.',
    'Workloads are actual synthetic CPU calculations; no GPU, tenant dataset or real checkpoint migration was performed.',
    'Local plant state and outbox continue during loss; NOC-leased CPU work stops conservatively.',
    'The new edge boot remains fenced. Authorized recovery of previous ownership is still open.',
    'Hardware, carrier, vendor sensor/actuator, production identity and physical protection acceptance remain open.',
    'A passed cluster job does not imply the separate full regression/browser job passed.']};
fs.writeFileSync(output,JSON.stringify(review,null,2)+'\n');
console.log('PASS independent ZIP, '+Object.keys(ci.files).length+' artifact hashes, '+Object.keys(source.sourceHashes).length+' source hashes, image/configuration, actual startup retry, CNI traffic cut, PVC/replacement, durable projection and actual CPU ownership evidence');
console.log('PASS source release audit sequence '+release.seq+' precedes destination offer '+destinationOffer.seq);
console.log('Retained warning count: '+warnings.length+'; final fixture pods are Running/Ready.');
console.log('Review: '+output);
