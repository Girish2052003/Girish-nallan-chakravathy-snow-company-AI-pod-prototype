#!/usr/bin/env bash
# MANUAL execution only after authorization for this disposable cluster.
# Requires preloaded snow-v62:local, enforcing NetworkPolicy, DNS and a default
# POSIX-compatible persistent StorageClass. Does not build or download an image.
set -euo pipefail
umask 077
ctx="${1:?Usage: check-cluster.sh kind-snow-v62-<exercise> /absolute/private/secrets.json /absolute/private/new-evidence}"
secrets="${2:?Fresh offline-generated fixture secrets JSON is required}"
scratch="${3:?New absolute private evidence directory is required}"
ns=snow-v62-fixture
[[ "$ctx" == kind-snow-v62-* ]] || { echo 'Dedicated kind-snow-v62-* context required'; exit 2; }
[[ "$secrets" == /* && -f "$secrets" ]] || { echo 'Absolute generated secrets file required'; exit 2; }
[[ "$scratch" == /* && ! -e "$scratch" && -d "$(dirname "$scratch")" ]] || { echo 'New absolute evidence directory under an existing parent required'; exit 2; }
mkdir -m 700 "$scratch"
started="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
exec > >(tee -a "$scratch/run.log") 2>&1
finish(){
  local result=$?
  node - "$scratch" "$ctx" "$started" "$result" <<'JS'
const fs=require('node:fs'),path=require('node:path'),[out,context,startedAt,code]=process.argv.slice(2);
fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({scope:'ISOLATED_CLUSTER_FIXTURE',context,startedAt,
  completedAt:new Date().toISOString(),exitCode:Number(code),status:Number(code)===0?'PASSED':'FAILED',
  hardware:'NOT_ATTEMPTED',production:'NOT_AUTHORIZED',secretFilesCopied:false},null,2)+'\n',{mode:0o600});
JS
  echo "Private exercise evidence retained at $scratch (exit $result)."
  exit "$result"
}
trap finish EXIT
node - "$secrets" <<'JS'
const assert=require('node:assert/strict'),fs=require('node:fs');
const list=JSON.parse(fs.readFileSync(process.argv[2]));
assert.equal(list.kind,'List');assert.equal(list.items.length,3);
assert.deepEqual(list.items.map(x=>x.metadata.name).sort(),['snow-v62-noc-credentials','snow-v62-p40-credentials','snow-v62-xs-credentials']);
for(const s of list.items){
  assert.equal(s.kind,'Secret');assert.equal(s.metadata.namespace,'snow-v62-fixture');
  const c=JSON.parse(Buffer.from(s.data['credential.json'],'base64').toString('utf8'));
  assert.equal(c.schema,'snow-v62-isolated-deployment-1');assert.equal(c.transport.mode,'CLUSTER_FIXTURE');
  assert.equal(c.transport.host,'snow-v62-noc.snow-v62-fixture.svc.cluster.local');assert.equal(c.transport.port,8443);
}
JS
k(){
  printf '%q ' kubectl --context "$ctx" "$@" >> "$scratch/commands.log"
  printf '\n' >> "$scratch/commands.log"
  local result=0
  kubectl --context "$ctx" "$@" || result=$?
  printf 'exit=%s\n' "$result" >> "$scratch/commands.log"
  return "$result"
}
n(){ k --namespace "$ns" "$@"; }
existing_namespace="$(k get namespace "$ns" --ignore-not-found -o name)"
[[ -z "$existing_namespace" ]] || { echo 'Namespace already exists; aborting'; exit 2; }
base="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cp "$base/fixture.json" "$scratch/fixture-manifest.json"
cp "$base/check-cluster.sh" "$scratch/check-cluster.sh"
node - "$scratch/check-cluster.sh" <<'JS' > "$scratch/check-cluster.sha256"
const fs=require('node:fs'),crypto=require('node:crypto');
console.log(crypto.createHash('sha256').update(fs.readFileSync(process.argv[2])).digest('hex'));
JS
k version --client -o json > "$scratch/kubectl-client-version.json"
k version -o json > "$scratch/kubectl-server-version.json"
node --version > "$scratch/operator-node-version.txt"
k apply -f "$base/fixture.json"
k apply -f "$secrets"
n rollout status statefulset/snow-v62-noc --timeout=150s
n rollout status statefulset/snow-v62-xs --timeout=150s
n exec snow-v62-noc-0 -- node -e 'console.log(JSON.stringify(process.versions))' > "$scratch/noc-runtime-versions.json"
read_state(){ n exec "$1" -- node runtime/snow-v6/deployment-process.js status /state; }
expect(){
  local pod="$1" predicate="$2" target="$3"
  for ((i=0;i<60;i++)); do
    if read_state "$pod" > "$target" && node - "$target" "$predicate" <<'JS'
const fs=require('node:fs'),s=JSON.parse(fs.readFileSync(process.argv[2]));
process.exit(Function('s','return ('+process.argv[3]+')')(s)?0:1);
JS
    then return; fi
    sleep 1
  done
  echo "Expected fixture state did not arrive for $pod" >&2; return 1
}
replace(){
  local pod="$1" previous current
  previous="$(n get pod "$pod" -o jsonpath='{.metadata.uid}')"
  n delete pod "$pod" --wait=true
  for ((j=0;j<90;j++)); do
    current="$(n get pod "$pod" --ignore-not-found -o jsonpath='{.metadata.uid}')"
    if [[ -n "$current" && "$current" != "$previous" ]]; then
      n wait --for=condition=Ready "pod/$pod" --timeout=120s; return
    fi
    sleep 1
  done
  echo "Replacement pod did not arrive: $pod" >&2; return 1
}
expect snow-v62-xs-0 's.workload.worker.execution.completedJobs>=2' "$scratch/xs.json"
expect snow-v62-noc-0 's.sources["XS-01"].quality==="FIXTURE"&&s.sources["XS-01"].cursor>0' "$scratch/noc.json"
echo 'PASS one XS and one NOC: actual signed reporting and actual synthetic CPU work'
# Cut actual Kubernetes traffic, not a simulator WAN flag. The local process
# continues its plant model/outbox while NOC-leased CPU work stops.
n label pod snow-v62-xs-0 fixture-wan-
expect snow-v62-xs-0 's.workload.worker.execution.activeLease===null&&s.lastWorkloadError!==null' "$scratch/cut-xs.json"
n exec snow-v62-xs-0 -- node runtime/snow-v6/deployment-process.js command /state '{"action":"event","event":{"kind":"ash","active":true}}'
expect snow-v62-xs-0 's.reporting.local.localAsh===true&&s.reporting.queued>0' "$scratch/local-ash.json"
expect snow-v62-noc-0 's.sources["XS-01"].quality==="STALE_OBSERVATION"' "$scratch/before-noc.json"
replace snow-v62-noc-0
read_state snow-v62-noc-0 > "$scratch/after-noc.json"
node - "$scratch/before-noc.json" "$scratch/after-noc.json" <<'JS'
const fs=require('node:fs'),a=JSON.parse(fs.readFileSync(process.argv[2])),b=JSON.parse(fs.readFileSync(process.argv[3])),assert=require('node:assert/strict');
for(const k of ['origin','cursor','head','saved','snapshot','snapshotReceivedAt'])assert.deepEqual(b.sources['XS-01'][k],a.sources['XS-01'][k]);
assert.deepEqual(b.workload.reservations,a.workload.reservations);
console.log('PASS replacement NOC retained exact projection and owner reservations while the source remained unreachable');
JS
n label pod snow-v62-xs-0 fixture-wan=enabled
expect snow-v62-noc-0 's.sources["XS-01"].quality==="FIXTURE"&&s.sources["XS-01"].snapshot.localAsh===true' "$scratch/restored-noc.json"
expect snow-v62-xs-0 's.reporting.local.localAsh===true&&s.reporting.local.running===0&&s.workload.worker.execution.activeLease===null' "$scratch/reconnected-ash-hold.json"
# Apply local fixture observations through the existing file queue. Each receipt
# must correspond to this exact request before the next request can be issued.
xs_event(){
  local body="$1" condition="$2" target="$3" request
  request="$(n exec snow-v62-xs-0 -- node runtime/snow-v6/deployment-process.js command /state "$body")"
  [[ "$request" =~ ^[0-9a-f]{8}-[0-9a-f-]{27}$ ]] || return 1
  expect snow-v62-xs-0 "s.lastCommand?.id==='$request'&&s.lastCommand.ok&&($condition)" "$target"
}
xs_event '{"action":"event","event":{"kind":"ash","active":false}}' 's.reporting.local.running===0&&s.workload.worker.execution.activeLease===null' "$scratch/ash-clear-still-held.json"
xs_event '{"action":"event","event":{"kind":"ash-review"}}' 's.reporting.local.running===0&&s.workload.worker.execution.activeLease===null' "$scratch/ash-reviewed.json"
review_tick="$(node -p "require(process.argv[1]).reporting.local.ashRecovery.restartAt" "$scratch/ash-reviewed.json")"
[[ "$review_tick" =~ ^[0-9]+$ ]]
xs_event "$(printf '{"action":"event","event":{"kind":"clock","at":%d}}' "$((review_tick+120))")" 's.reporting.local.running===1' "$scratch/ash-first-server.json"
xs_event "$(printf '{"action":"event","event":{"kind":"clock","at":%d}}' "$((review_tick+150))")" 's.reporting.local.running===2' "$scratch/ash-second-server.json"
expect snow-v62-xs-0 's.workload.worker.execution.activeLease?.jobs.length===2' "$scratch/restored-xs.json"
echo 'PASS local ash remains protective after WAN return; observed clear and local review precede staged server and real CPU recovery'
n scale statefulset/snow-v62-p40 --replicas=1
n rollout status statefulset/snow-v62-p40 --timeout=150s
expect snow-v62-noc-0 's.sources["P40-02"].cursor>0&&s.sources["P40-02"].snapshot.running===21' "$scratch/second-site.json"
n exec snow-v62-noc-0 -- node runtime/snow-v6/deployment-process.js command /state '{"action":"move","job":"J-KUBE-MOVE","pod":"P40-02"}'
expect snow-v62-p40-0 's.workload.worker.execution.latest?.results.some(r=>r.job==="J-KUBE-MOVE")' "$scratch/destination.json"
read_state snow-v62-noc-0 > "$scratch/moved.json"
node - "$scratch/moved.json" <<'JS'
const fs=require('node:fs'),s=JSON.parse(fs.readFileSync(process.argv[2])),assert=require('node:assert/strict');
assert(!s.workload.reservations.find(r=>r.pod==='XS-01').jobs.includes('J-KUBE-MOVE'));
assert(s.workload.reservations.find(r=>r.pod==='P40-02').jobs.includes('J-KUBE-MOVE'));
assert(s.workload.reservations.find(r=>r.pod==='XS-01').jobs.includes('J-KUBE-PIN'));
console.log('PASS second P40 CPU execution after exclusive source release; pinned ownership remains at XS');
JS
# Stop the old CPU locally under a fresh ash signal while the node is
# isolated. The pending pinned reservation still belongs to the old boot.
n label pod snow-v62-xs-0 fixture-wan-
expect snow-v62-xs-0 's.lastWorkloadError!==null&&s.workload.worker.execution.activeLease===null' "$scratch/cold-isolated-xs.json"
xs_event '{"action":"event","event":{"kind":"ash","active":true}}' 's.reporting.local.localAsh===true&&s.reporting.local.running===0&&s.workload.worker.execution.activeLease===null' "$scratch/old-xs.json"
replace snow-v62-xs-0
expect snow-v62-xs-0 's.lastWorkloadError==="OBSERVATION_REJECTED_409"&&s.workload.worker.execution.activeLease===null' "$scratch/new-xs.json"
node - "$scratch/old-xs.json" "$scratch/new-xs.json" <<'JS'
const fs=require('node:fs'),a=JSON.parse(fs.readFileSync(process.argv[2])),b=JSON.parse(fs.readFileSync(process.argv[3])),assert=require('node:assert/strict');
assert.equal(a.reporting.origin,b.reporting.origin);assert.equal(b.reporting.local.localAsh,true);
assert.notEqual(a.processBoot,b.processBoot);assert.equal(b.workload.worker.execution.completedJobs,0);
console.log('PASS replaced edge preserves telemetry origin/ash; new CPU boot remains fenced from old ownership');
JS
n get statefulsets,pods,pvc,networkpolicy -o wide | tee "$scratch/final-resources.txt"
n get statefulsets,pods,pvc,networkpolicy -o json > "$scratch/final-resources.json"
echo "Exercise retained in $ctx/$ns. No cleanup or production operation was performed."
echo 'Old CPU-owner recovery remains open; a telemetry reconnect is not authorization to release it.'
