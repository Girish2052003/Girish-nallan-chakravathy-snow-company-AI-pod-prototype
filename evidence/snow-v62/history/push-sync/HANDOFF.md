# Outbound signed synchronization handoff

Owner: email_sources, bounded T01/T09 follow-up.
Files owned: runtime/snow-v6/push-sync.js and tests/snow-v62-sync.js only.
No existing module was modified for this follow-up.
Scope: SIMULATION ONLY; actual local processes, loopback HTTP, Ed25519 signatures and SQLite.
Not a real router, fibre/4G link, VPN, TLS transport, Kubernetes cluster or field installation.

## Result

VERIFIED IN SIMULATION:
1. One XS edge originates signed POST pages to one NOC. No edge listener or incoming edge network control route exists.
2. Fibre and 4G model states are explicit. 4G pages are labeled STATUS_ALARM_METER_TELEMETRY; no throughput/timing/carrier claim is invented.
3. With model WAN DOWN, sync sends nothing. Local events, ash and safety state continue. NOC retains its prior observation and its age becomes stale.
4. Durable origin identity is separate from changing process boot UUID. Edge model/outbox/cursor/pending page and NOC source registrations/projections/receipts survive restart.
5. NOC persists acceptance before returning an Ed25519-signed receipt. Lost ACK causes byte-identical persisted page retry. Exact retry returns the original receipt without duplicate events or renewed freshness.
6. Wrong key, identity, pod, origin, source replacement, rollback, replay cursor, malformed schema/snapshot, oversized input and receive-clock regression cannot advance NOC state.
7. Invalid NOC signature or a trusted signature with the wrong cursor cannot advance edge cursor/remove its outbox.
8. Add a P40 source after the XS sequence. Its origin/key/stream/cursor and 21-server profile are separate.
9. Actual edge and NOC OS subprocesses are SIGKILLed and restarted. Local ash, old NOC view and durable replay behavior persist.
10. Outbox stays bounded while local state advances. Missing historical events are disclosed as sequence gaps, not hidden.

## Reused contracts

The module imports checkpoint, applyFixture, acceptPage, projectionQuality and SCHEMA from recovery.js.
Current SCHEMA: snow-fixture-sync-2. All strict parent snapshot/meter validation remains on ingress.
The signed outer protocol is snow-signed-push-1.
It does not replace the legacy V6.1 polling entry point. The review demo can choose the new outbound module.

## API

    const {generateKeyPairSync}=require('node:crypto');
    const {startNoc,openEdge}=require('./runtime/snow-v6/push-sync');
    const nk=generateKeyPairSync('ed25519'), ek=generateKeyPairSync('ed25519');
    const noc=await startNoc({filename:'/absolute/private/noc.sqlite',privateKey:nk.privateKey});
    const edge=openEdge({
      filename:'/absolute/private/xs.sqlite',pod:'XS-01',profile:'XS',
      privateKey:ek.privateKey,nocPublicKey:nk.publicKey,nocUrl:noc.url
    });
    noc.addSource({pod:'XS-01',profile:'XS',origin:edge.origin,publicKey:ek.publicKey});
    edge.apply({at:0,kind:'clock'});
    let receipt;
    do { receipt=await edge.sync(); } while(receipt.remaining && receipt.sent);
    console.log(noc.snapshot('XS-01'));
    edge.close();
    await noc.close();

startNoc options additionally include fixed host 127.0.0.1, port (0 selects ephemeral), clock and staleAfterMs.
It returns url, bootId, addSource, snapshot(pod), close.
addSource is a trusted LOCAL administrator action. Same key/profile/origin is idempotent; replacement is denied.

openEdge returns origin, bootId, apply(event), sync(options), snapshot, close.
apply uses the executable plant model; snapshot.local is exactly the model's serialized snapshot.
sync sends one page of at most eight rows. It returns sent, acknowledged, cursor, remaining and path/trafficClass when acknowledged.
sync({dropAck:true}) is an explicit test injection: NOC processes the real request; the edge discards the reply and retains its exact pending signed packet.
WAN-down result: sent=false, acknowledged=false, reason=WAN_DOWN.
Empty queue result: sent=false, reason=NO_PENDING_DATA.

NOC snapshot contains origin, bootId, cursor, head, gaps, snapshot, saved, snapshotReceivedAt, quality and acceptedPages.
acceptedPages is the size of the retained receipt cache, capped at 64; it is not an unlimited total counter.
Duplicate acceptance does not refresh snapshotReceivedAt.

Reopening the same database with the same keys preserves origin/cursor.
NOC restart may reuse its old port, or open a new port and pass the new noc.url when reopening the edge.
Database owner binds identity keys/pod/profile, not the ephemeral TCP port.

## Bounds and assumptions

- At most 64 registered sources per NOC.
- At most 8 rows per page; at most 512 KiB on-wire request or response.
- Durable edge queue keeps 128 rows; overflow evicts oldest rows while preserving local progression.
- Pending signed page is stored separately so a lost ACK remains retryable after queue changes.
- NOC retains 64 rows via recovery projection and 64 accepted signed receipts per source.
- 1.5 s fixture HTTP timeout; this is a fixture networking timeout, not a Snow timing requirement.
- Single-source signing key and uncompromised local state are assumptions; no TPM/HSM, CA, malicious-storage or Byzantine sensor claim.
- Parent checkpoint compare-and-swap fences competing local writers.
- Source/public keys are registered by trusted local fixture administration.
- All targets/listeners restricted to 127.0.0.1 and /report. No redirect, credentials in URL or external target.
- HTTP is signed but unencrypted. This implements authentication/integrity/replay behavior only; it does not claim confidentiality or field transport readiness.
- 4G/fibre labels refer to simulated link state, not measured physical route.
- Data are synthetic plant status, alarms and meter records; no real tenant data/physical commands.
- Subprocess command driver uses LOCAL IPC for test actions; it exposes no inbound edge HTTP control route.

## Actual verification

Repository root, Node v24.22.3:

    node tests/snow-v62-sync.js
    node --check runtime/snow-v6/push-sync.js
    node --check tests/snow-v62-sync.js

All exit 0.
first-run.log and final-run.log preserve raw outputs.
Final run adds receive-clock-regression and validly signed wrong-cursor receipt negatives.
No test failure occurred in this follow-up.

The independent-process test creates private key PEMs and databases only inside its temporary directory, then deletes them. No key/state is retained in git.

## Remaining field/cluster gates

Approved router/VPN/firewall design, real fibre-to-cellular session failover, management/customer segmentation, encryption, carrier policies, supported provisioning/key rotation at hardware, production PKI/device keystores, broker/HA/retention operations, persistent-volume/CNI policy in an authorized cluster, and physical timing/availability validation remain open. No source-to-workload execution guarantee is claimed by this telemetry-only module.
