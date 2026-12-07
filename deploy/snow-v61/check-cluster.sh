#!/usr/bin/env bash
# Explicitly run only against a fresh, authorized, disposable cluster with a
# NetworkPolicy-enforcing CNI, DNS, a default StorageClass and snow-v61:local loaded.
set -euo pipefail
ctx="${1:?Usage: check-cluster.sh <explicit-disposable-context>}"
ns=snow-v61-fixture
[[ "$ctx" == kind-snow-v61-* ]] || { echo "Expected a dedicated kind-snow-v61-* context"; exit 2; }
k(){ kubectl --context "$ctx" "$@"; }
n(){ k --namespace "$ns" "$@"; }
existing="$(k get namespace "$ns" --ignore-not-found -o name)"
[[ -z "$existing" ]] || { echo "Fixture namespace already exists; aborting."; exit 2; }
root="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
k apply -f "$root/fixture.yaml"
n rollout status statefulset/snow-v61-edge --timeout=150s
n rollout status statefulset/snow-v61-noc --timeout=150s
read_noc(){
  n exec snow-v61-noc-0 -- node -e 'fetch("http://127.0.0.1:8080/state").then(r=>r.json()).then(v=>console.log(JSON.stringify(v)))'
}
expect(){
  local wanted=$1 line
  for ((i=0;i<60;i++)); do
    if line="$(read_noc)" && EXPECT="$wanted" node -e '
      const fs=require("node:fs"),v=JSON.parse(fs.readFileSync(0)),wanted=process.env.EXPECT;
      const ok=wanted==="CONNECTED" ? v.transportConnected===true && ["FIXTURE","STALE_OBSERVATION"].includes(v.quality) : v.quality===wanted;
      process.exit(ok?0:1);
    ' <<< "$line"; then
      printf '%s\n' "$line"; return
    fi
    sleep 1
  done
  echo "Expected quality $wanted" >&2; return 1
}
sleep 8
before="$(expect CONNECTED)"
n label pod snow-v61-edge-0 fixture-wan-
expect STALE_OR_UNAVAILABLE >/dev/null
n label pod snow-v61-edge-0 fixture-wan=enabled
expect CONNECTED >/dev/null
old_edge="$(n get pod snow-v61-edge-0 -o jsonpath='{.metadata.uid}')"
n delete pod snow-v61-edge-0 --wait=true
replaced=false
for ((i=0;i<60;i++)); do
  new_edge="$(n get pod snow-v61-edge-0 --ignore-not-found -o jsonpath='{.metadata.uid}')"
  if [[ -n "$new_edge" && "$new_edge" != "$old_edge" ]]; then replaced=true; break; fi
  sleep 1
done
"$replaced"
after="$(expect CONNECTED)"
BEFORE="$before" AFTER="$after" node -e '
  const assert=require("node:assert/strict");const a=JSON.parse(process.env.BEFORE),b=JSON.parse(process.env.AFTER);
  assert.equal(b.stream,a.stream);assert(b.cursor>=a.cursor);assert.equal(b.gaps,0);
  assert(b.transportConnected);
  console.log("PASS isolated Kubernetes policy cut/restoration and replacement edge retaining SQLite identity; observation quality="+b.quality);
'
# The scenario is finite: a healthy transport must not freshen an old plant
# observation. STALE_OBSERVATION after its final event is an expected result.
# Keep the edge unreachable during the NOC replacement: otherwise a fresh empty
# NOC could reconstruct its state by polling and falsely look persistent.
n label pod snow-v61-edge-0 fixture-wan-
before_restart="$(expect STALE_OR_UNAVAILABLE)"
old_noc="$(n get pod snow-v61-noc-0 -o jsonpath='{.metadata.uid}')"
n delete pod snow-v61-noc-0 --wait=true
replaced=false
for ((i=0;i<60;i++)); do
  new_noc="$(n get pod snow-v61-noc-0 --ignore-not-found -o jsonpath='{.metadata.uid}')"
  if [[ -n "$new_noc" && "$new_noc" != "$old_noc" ]]; then replaced=true; break; fi
  sleep 1
done
"$replaced"
retained="$(expect STALE_OR_UNAVAILABLE)"
BEFORE="$before_restart" AFTER="$retained" node -e '
  const assert=require("node:assert/strict"),a=JSON.parse(process.env.BEFORE),b=JSON.parse(process.env.AFTER);
  assert(a.stream&&a.snapshot);assert.equal(b.stream,a.stream);assert.equal(b.cursor,a.cursor);
  assert.equal(b.head,a.head);assert.equal(b.gaps,a.gaps);assert.deepEqual(b.snapshot,a.snapshot);
  assert.deepEqual(b.saved,a.saved);assert.equal(b.snapshotReceivedAt,a.snapshotReceivedAt);
  assert.equal(b.transportConnected,false);
  console.log("PASS replacement NOC retained exact disk state while upstream remained blocked");
'
n label pod snow-v61-edge-0 fixture-wan=enabled
restored="$(expect CONNECTED)"
BEFORE="$retained" AFTER="$restored" node -e '
  const assert=require("node:assert/strict"),a=JSON.parse(process.env.BEFORE),b=JSON.parse(process.env.AFTER);
  assert.equal(b.stream,a.stream);assert(b.cursor>=a.cursor);assert.equal(b.gaps,0);
  assert.equal(new Set(b.saved.map(r=>r.seq)).size,b.saved.length);
  assert(b.snapshot.at>=a.snapshot.at);
  console.log("PASS NOC reconnect after offline persistence check; observation quality="+b.quality);
'
n get statefulsets,pods,pvc,networkpolicy -o wide
echo "Fixture retained for review in $ctx/$ns. No cleanup was performed."
