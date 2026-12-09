#!/usr/bin/env bash
# The outer caller enters a brand-new network/mount/PID namespace. There is no
# parent host interface, default route or device address in the exercise.
set -euo pipefail
umask 077
here=$(cd -- "$(dirname -- "$0")" && pwd)
if [[ ${1:-} != --inside ]]; then
  [[ $# == 0 ]] || { echo "Usage: check.sh" >&2; exit 2; }
  for tool in unshare ip bridge wg nft node curl ping sysctl mount openssl; do
    command -v "$tool" >/dev/null || { echo "BLOCKED: missing $tool"; exit 2; }
  done
  [[ $(id -u) == 0 ]] || { echo "BLOCKED: use a disposable Linux runner with network administration"; exit 2; }
  exec unshare --net --mount --pid --fork --mount-proc --propagation private bash "$here/check.sh" --inside
fi
[[ $# == 1 && $$ == 1 ]] || { echo "A fresh PID namespace is required"; exit 2; }
# Independently guard the inner entry point before any network mutation.
[[ $(ip -o link show | wc -l) == 1 && -d /sys/class/net/lo ]] || { echo "Expected isolated loopback namespace"; exit 2; }
[[ -z $(ip -4 route show default) ]] || exit 2
mount -t tmpfs -o mode=0755,size=8m,nosuid,nodev tmpfs /run
mkdir -p /run/netns
sandbox=$(mktemp -d)
pids=()
cleanup() {
  set +e
  for p in "${pids[@]}"; do kill "$p" 2>/dev/null; done
  for p in "${pids[@]}"; do wait "$p" 2>/dev/null; done
  for ns in edge noc bms tenant; do ip netns del "$ns" 2>/dev/null; done
  rm -rf "$sandbox"
}
trap cleanup EXIT
for ns in edge noc bms tenant; do ip netns add "$ns"; ip -n "$ns" link set lo up; done
# Private tenant and OOB access ports share a VLAN-filtering switch and trunk.
ip link add lab-switch type bridge vlan_filtering 1 vlan_default_pvid 0
ip link set lab-switch up
for ns in edge bms tenant; do
  ip link add "sw-$ns" type veth peer name trunk0 netns "$ns"
  ip link set "sw-$ns" master lab-switch
  ip link set "sw-$ns" up
  ip -n "$ns" link set trunk0 up
done
bridge vlan add dev sw-edge vid 110
bridge vlan add dev sw-edge vid 120
bridge vlan add dev sw-bms vid 110 pvid untagged
bridge vlan add dev sw-tenant vid 120 pvid untagged
for vid in 110 120; do
  ip -n edge link add link trunk0 name "v$vid" type vlan id "$vid"
  ip -n edge addr add "10.64.$vid.1/24" dev "v$vid"
  ip -n edge link set "v$vid" up
done
ip -n bms addr add 10.64.110.2/24 dev trunk0
ip -n tenant addr add 10.64.120.2/24 dev trunk0
ip -n bms route add 10.77.0.2/32 via 10.64.110.1
ip -n tenant route add 10.77.0.2/32 via 10.64.120.1
ip -n tenant route add 10.64.110.0/24 via 10.64.120.1
# Two physically distinct veth pairs simulate the routed links. Linux chooses
# the surviving path; both WireGuard peer endpoints retain the same address.
ip netns exec edge sysctl -qw net.ipv4.ip_forward=1
for ns in edge noc; do
  ip netns exec "$ns" sysctl -qw net.ipv4.conf.all.ignore_routes_with_linkdown=1
  ip netns exec "$ns" sysctl -qw net.ipv4.conf.default.ignore_routes_with_linkdown=1
done
ip -n edge addr add 198.18.255.1/32 dev lo
ip -n noc addr add 198.18.255.2/32 dev lo
backhaul() {
  local link=$1 octet=$2 metric=$3
  # Separate private media switch for each path. Lower its switch-side
  # ports to remove carrier without administratively deleting endpoint routes.
  ip link add "b-$link" type bridge
  ip link set "b-$link" up
  ip link add "e-$link" type veth peer name "$link" netns edge
  ip link add "n-$link" type veth peer name "$link" netns noc
  for side in e n; do
    ip link set "$side-$link" master "b-$link"
    ip link set "$side-$link" up
  done
  ip -n edge addr add "198.18.$octet.1/30" dev "$link"
  ip -n noc addr add "198.18.$octet.2/30" dev "$link"
  ip -n edge link set "$link" up; ip -n noc link set "$link" up
  ip -n edge route add 198.18.255.2/32 via "198.18.$octet.2" dev "$link" src 198.18.255.1 metric "$metric"
  ip -n noc route add 198.18.255.1/32 via "198.18.$octet.1" dev "$link" src 198.18.255.2 metric "$metric"
}
backhaul fibre 10 10
backhaul cellular 20 20
for ns in edge noc; do
  ip -n "$ns" link add wg0 type wireguard
  wg genkey > "$sandbox/$ns.key"
  wg pubkey < "$sandbox/$ns.key" > "$sandbox/$ns.pub"
  ip netns exec "$ns" wg set wg0 private-key "$sandbox/$ns.key" listen-port 41919
  ip -n "$ns" link set wg0 up
done
ip -n edge addr add 10.77.0.1/30 dev wg0
ip -n noc addr add 10.77.0.2/30 dev wg0
ip netns exec edge wg set wg0 peer "$(cat "$sandbox/noc.pub")" endpoint 198.18.255.2:41919 allowed-ips 10.77.0.2/32
ip netns exec noc wg set wg0 peer "$(cat "$sandbox/edge.pub")" endpoint 198.18.255.1:41919 allowed-ips 10.77.0.1/32,10.64.110.0/24
ip -n noc route add 10.64.110.0/24 dev wg0
ip netns exec edge nft -f - <<'RULES'
table ip nexus {
  counter tenant_denied {}
  counter inbound_denied {}
  chain forward {
    type filter hook forward priority 0; policy drop;
    iifname "v110" oifname "wg0" ip saddr 10.64.110.2 ip daddr 10.77.0.2 tcp dport 18443 ct state { new, established } accept
    iifname "wg0" oifname "v110" ct state established,related accept
    iifname "v120" counter name tenant_denied drop
    iifname "wg0" counter name inbound_denied drop
  }
}
RULES
for spec in 'bms 10.64.110.2' 'noc 10.77.0.2'; do
  read -r ns addr <<< "$spec"
  ip netns exec "$ns" node "$here/probe.js" serve "$addr" 18443 &
  pids+=("$!")
done
get() { ip netns exec "$1" curl -sS --noproxy '*' --connect-timeout 1 --max-time 2 "http://$2:18443/fixture/snapshot"; }
ready() {
  for _ in {1..12}; do if get "$1" "$2" > "$sandbox/readback" 2>/dev/null; then
    node "$here/probe.js" verify "$2" 18443 "$3" < "$sandbox/readback";return;
  fi; sleep 0.3; done
  echo "Missing expected application read from $1 to $2";return 1
}
denied() {
  local rc=0
  get "$1" "$2" > "$sandbox/readback" 2>/dev/null || rc=$?
  [[ $rc == 7 || $rc == 28 ]] || { echo "Unexpected network result rc=$rc";return 1; }
  echo "PASS blocked $1 -> $2 (curl exit $rc)"
}
expect_path() {
  local route
  for _ in {1..15}; do
    route=$(ip -n edge route get 198.18.255.2 2>/dev/null || true)
    if [[ " $route " == *" dev $1 "* ]]; then echo "PASS endpoint route: $route";return;fi
    sleep 0.2
  done
  echo "Route did not select $1";return 1
}
counted() { ip netns exec edge nft list counter ip nexus "$1" | grep -Eq 'packets [1-9][0-9]*'; }
link_state() { ip link set "e-$1" "$2"; ip link set "n-$1" "$2"; }
ready bms 10.64.110.2 10.64.110.2
ready noc 10.77.0.2 10.77.0.2
ip netns exec tenant ping -n -4 -c 1 -W 2 10.64.120.1 >/dev/null
# Use the actual enrolled collector and read-only HTTPS implementation.
# A local relay transports its pinned loopback TLS stream over VLAN 110.
node "$here/management.js" prepare "$sandbox"
ip netns exec bms node "$here/management.js" serve "$sandbox" &
pids+=("$!")
ip netns exec edge node "$here/management.js" relay "$sandbox" &
pids+=("$!")
for _ in {1..15}; do
  if ip netns exec edge node "$here/management.js" read "$sandbox" SIMULATED; then break;fi
  sleep 0.2
done
ip netns exec edge node "$here/management.js" read "$sandbox" SIMULATED
ip link set sw-bms down
ip netns exec edge node "$here/management.js" read "$sandbox" UNAVAILABLE
ready noc 10.77.0.2 10.77.0.2
expect_path fibre
ip link set sw-bms up
for _ in {1..15}; do
  if ip netns exec edge node "$here/management.js" read "$sandbox" SIMULATED; then break;fi
  sleep 0.2
done
ip netns exec edge node "$here/management.js" read "$sandbox" SIMULATED
echo 'PASS management VLAN outage independently removes real authenticated BMC readback'
expect_path fibre
ready bms 10.77.0.2 10.64.110.2
ip netns exec edge wg show wg0 latest-handshakes | awk '$2 > 0 {ok=1} END{exit !ok}'
echo 'PASS actual WireGuard handshake and OOB read through the preferred fibre path'
denied tenant 10.77.0.2
denied tenant 10.64.110.2
denied noc 10.64.110.2
counted tenant_denied
counted inbound_denied
link_state fibre down
expect_path cellular
ready bms 10.77.0.2 10.64.110.2
echo 'PASS fibre loss selected separate cellular underlay and delivered the same application read'
link_state cellular down
denied bms 10.77.0.2
ready noc 10.77.0.2 10.77.0.2
ready bms 10.64.110.2 10.64.110.2
link_state cellular up
expect_path cellular
ready bms 10.77.0.2 10.64.110.2
link_state fibre up
expect_path fibre
ready bms 10.77.0.2 10.64.110.2
denied tenant 10.77.0.2
echo 'PASS restored tunnel readback, preferred path and tenant isolation'
echo 'RESULT=PASSED scope=ISOLATED_LINUX_NETWORK synthetic_pod=XS-NETWORK hardware=false'
