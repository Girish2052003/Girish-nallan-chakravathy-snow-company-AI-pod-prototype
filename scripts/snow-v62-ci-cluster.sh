#!/usr/bin/env bash
# Authorized disposable GitHub CI only. No external deployment or registry push.
# Kind/Calico enforce the existing fixture's actual traffic-cut test. Creating a
# cluster or validating YAML alone never counts as a passed acceptance exercise.
set -euo pipefail
umask 077
[[ "${GITHUB_ACTIONS:-}" == true && "${RUNNER_ENVIRONMENT:-}" == github-hosted ]] || {
  echo 'This setup is restricted to a disposable GitHub-hosted CI runner.' >&2; exit 2;
}
out="${1:?Usage: snow-v62-ci-cluster.sh /absolute/new-evidence-directory}"
[[ "$out" == /* && ! -e "$out" && -d "$(dirname "$out")" ]] || {
  echo 'A new absolute evidence directory under an existing parent is required.' >&2; exit 2;
}
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"
[[ "$out" != "$root" && "$out" != "$root/"* ]] || exit 2
git_status="$(git status --porcelain)"
[[ -z "$git_status" ]] || { echo 'A clean source checkout is required.' >&2; exit 2; }
mkdir -m 700 "$out"
private="$(mktemp -d "${RUNNER_TEMP:?}/snow-v62-cluster-private.XXXXXX")"
mkdir -m 700 "$private/bin"
export PATH="$private/bin:$PATH"
export KUBECONFIG="$private/kubeconfig"
cluster=snow-v62-ci
case "${2:-}" in
  '') ;;
  --multi-node) cluster=snow-v64-ci ;;
  *) echo 'Unknown cluster exercise' >&2; exit 2 ;;
esac
context="kind-$cluster"
kind_version=v0.33.0
kind_sha=aee6151561422756b764a4ae28e7f44cda5af5a9eead3cc9985112b1de8d8e0d
kubectl_version=v1.35.8
kubectl_sha=874d5e72dbb819f43cff16bcd1e4f8bac5b7f2361fe1e55049b0a6c676fb0cbf
kind_image=kindest/node:v1.35.8@sha256:07b2536e30b803ed61d1677a79df6115f798ce64c80f9e22f6ed45afd09323c0
calico_version=v3.33.1
calico_sha=3368e62807b949438842e31f46c9b6df741731b4c755d0a622dd062b2cb20495
base_tag=node:24.22.3-bookworm-slim
base_digest=sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530
started="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
created=false
exec 3>&1 4>&2
exec > >(tee -a "$out/setup.log") 2>&1
setup_tee=$!
run(){
  printf '%q ' "$@" >> "$out/setup-commands.log"
  printf '\n' >> "$out/setup-commands.log"
  local result=0
  "$@" || result=$?
  printf 'exit=%s\n' "$result" >> "$out/setup-commands.log"
  return "$result"
}
finish(){
  local result=$?
  trap - EXIT
  set +e
  # Never export Secrets, kubeconfig, generated credentials, process environments
  # or persistent data volumes. Diagnostics are restricted to fixture status.
  if [[ "$created" == true ]]; then
    run kubectl --context "$context" --request-timeout=15s get nodes,pods,storageclasses -A -o json > "$out/cluster-resources.json" 2> "$out/cluster-resources.stderr"
    run kubectl --context "$context" --request-timeout=15s -n snow-v62-fixture get statefulsets,pods,pvc,networkpolicy,events -o json > "$out/fixture-diagnostics.json" 2> "$out/fixture-diagnostics.stderr"
    for pod in snow-v62-noc-0 snow-v62-xs-0 snow-v62-p40-0; do
      run kubectl --context "$context" --request-timeout=15s -n snow-v62-fixture logs "$pod" --all-containers=true --tail=200 > "$out/$pod.log" 2>&1
    done
  fi
  echo "Cluster command sequence exited $result; sealing the complete setup log."
  # tee must reach EOF before its output can be hashed. Subsequent result text
  # goes only to the workflow console, never back into the sealed evidence file.
  exec 1>&3 2>&4
  wait "$setup_tee"
  local tee_result=$?
  [[ "$result" != 0 || "$tee_result" == 0 ]] || result=1
  node - "$out" "$root" "$context" "$started" "$result" <<'JS'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const [out,root,context,startedAt,code]=process.argv.slice(2);
const git=args=>{const r=spawnSync('git',args,{cwd:root,encoding:'utf8'});if(r.status!==0)throw Error('GIT_PROVENANCE');return r.stdout.trim();};
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const initial=JSON.parse(fs.readFileSync(path.join(out,'source.json')));
const changes=Object.entries(initial.sourceHashes).filter(([f,h])=>!fs.existsSync(path.join(root,f))||sha(path.join(root,f))!==h).map(([f])=>f);
const sourceUnchanged=changes.length===0&&git(['status','--porcelain'])==='';
let acceptance=null;const acceptanceFile=path.join(out,'acceptance/result.json');
if(fs.existsSync(acceptanceFile))acceptance=JSON.parse(fs.readFileSync(acceptanceFile));
const passed=Number(code)===0&&sourceUnchanged&&acceptance?.status==='PASSED';
const files=fs.readdirSync(out,{recursive:true,withFileTypes:true}).filter(x=>x.isFile())
  .map(x=>path.relative(out,path.join(x.parentPath,x.name))).sort();
fs.writeFileSync(path.join(out,'ci-result.json'),JSON.stringify({schema:context==='kind-snow-v64-ci'?'snow-v64-logical-nodes-ci-1':'snow-v62-isolated-ci-1',
  context,startedAt,completedAt:new Date().toISOString(),commit:initial.commit,tree:initial.tree,
  githubRunId:process.env.GITHUB_RUN_ID,githubRunAttempt:process.env.GITHUB_RUN_ATTEMPT,
  status:passed?'PASSED':'FAILED',commandExitCode:Number(code),exitCode:passed?0:Number(code)||1,sourceUnchanged,sourceChanges:changes,
  clusterAcceptance:acceptance?.status??'NOT_EXECUTED',hardware:'NOT_ATTEMPTED',production:'NOT_AUTHORIZED',
  artifactScope:'Generated fixture evidence only; no Secrets, credentials, kubeconfig or state volumes.',
  files:Object.fromEntries(files.map(f=>[f,sha(path.join(out,f))]))},null,2)+'\n');
if(!passed)process.exitCode=1;
JS
  local evidence_result=$?
  [[ "$result" != 0 || "$evidence_result" == 0 ]] || result=1
  echo "Disposable CI evidence retained at $out; exit $result. The runner owns this temporary cluster."
  exit "$result"
}
trap finish EXIT
node - "$out/source.json" <<'JS'
const fs=require('node:fs'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const git=args=>execFileSync('git',args,{encoding:'utf8'}).trim();
const sourceHashes=Object.fromEntries(git(['ls-files']).split('\n').filter(Boolean).map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')]));
fs.writeFileSync(process.argv[2],JSON.stringify({commit:git(['rev-parse','HEAD']),tree:git(['rev-parse','HEAD^{tree}']),cleanCheckout:true,sourceHashes},null,2)+'\n');
JS
cat > "$out/kind.yaml" <<'YAML'
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
networking:
  apiServerAddress: "127.0.0.1"
  disableDefaultCNI: true
  podSubnet: "192.168.0.0/16"
nodes:
  - role: control-plane
YAML
if [[ "$cluster" == snow-v64-ci ]]; then
  cat >> "$out/kind.yaml" <<'YAML'
  - role: worker
  - role: worker
YAML
fi
download(){
  local url="$1" file="$2" expected="$3"
  run curl --fail --location --retry 3 --connect-timeout 10 --max-time 180 "$url" --output "$file"
  printf '%s  %s\n' "$expected" "$file" | sha256sum --check
  printf '%s  %s  %s\n' "$expected" "$url" "$(basename "$file")" >> "$out/downloads.sha256"
}
download "https://github.com/kubernetes-sigs/kind/releases/download/$kind_version/kind-linux-amd64" "$private/bin/kind" "$kind_sha"
download "https://dl.k8s.io/release/$kubectl_version/bin/linux/amd64/kubectl" "$private/bin/kubectl" "$kubectl_sha"
download "https://raw.githubusercontent.com/projectcalico/calico/$calico_version/manifests/calico.yaml" "$out/calico.yaml" "$calico_sha"
chmod 700 "$private/bin/kind" "$private/bin/kubectl"
run kind version
run kubectl version --client -o json
run docker version
existing_clusters="$(run kind get clusters)"
[[ -z "$existing_clusters" ]] || { echo 'The disposable runner already has a kind cluster; aborting.' >&2; exit 2; }
run docker pull "$base_tag@$base_digest"
run docker tag "$base_tag@$base_digest" "$base_tag"
run docker image inspect "$base_tag" > "$out/base-image.json"
run docker build --pull=false --network=none --label "org.opencontainers.image.revision=$(git rev-parse HEAD)" -f deploy/snow-v62/Dockerfile -t snow-v62:local .
run docker image inspect snow-v62:local > "$out/fixture-image.json"
# Do not wait for Ready before installing the intentionally absent CNI.
created=true
run kind create cluster --name "$cluster" --image "$kind_image" --config "$out/kind.yaml" --wait 0s --retain
run docker image inspect "$kind_image" > "$out/kind-node-image.json"
run kubectl --context "$context" apply -f "$out/calico.yaml"
run kubectl --context "$context" -n kube-system rollout status daemonset/calico-node --timeout=240s
run kubectl --context "$context" -n kube-system rollout status deployment/calico-kube-controllers --timeout=180s
run kubectl --context "$context" wait --for=condition=Ready nodes --all --timeout=120s
run kubectl --context "$context" -n kube-system rollout status deployment/coredns --timeout=180s
run kubectl --context "$context" -n local-path-storage rollout status deployment/local-path-provisioner --timeout=180s
storage_default="$(run kubectl --context "$context" get storageclass standard -o jsonpath='{.metadata.annotations.storageclass\.kubernetes\.io/is-default-class}')"
[[ "$storage_default" == true ]] || { echo 'A default kind StorageClass is required.' >&2; exit 2; }
run kind load docker-image snow-v62:local --name "$cluster"
run node runtime/snow-v6/deployment-config.js "$private/credentials"
if [[ "$cluster" == snow-v64-ci ]]; then
  run node deploy/snow-v64/check-cluster.js "$context" "$private/credentials/secrets.json" "$out/acceptance"
else
  run bash deploy/snow-v62/check-cluster.sh "$context" "$private/credentials/secrets.json" "$out/acceptance"
fi
