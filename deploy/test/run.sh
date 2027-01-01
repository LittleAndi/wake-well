#!/bin/bash
# Upgrades a test cluster from the commit before to the files in k8s/, and checks the security and network rules.
# There is no Tailscale in it, so a pod in the namespace `tailscale` stands in for the operator's
# proxy. Needs kind, and the images wake-well:test and wake-well:api-test.
set -euo pipefail
cd "$(dirname "$0")"

cluster=wake-well-test
export KUBECONFIG; KUBECONFIG=$(mktemp)
apply_log=$(mktemp)
fail() { echo "FAILED: $*" >&2; exit 1; }
finish() {
  status=$?
  if [ $status != 0 ]; then
    kubectl -n wake-well get pods || true
    kubectl get events -A --sort-by=.lastTimestamp | tail -30 || true
  fi
  kind delete cluster --name $cluster
  rm -rf "$KUBECONFIG" "$apply_log" "${previous:-}"
  exit $status
}
trap finish EXIT

kind create cluster --name $cluster --wait 120s
kind load docker-image --name $cluster wake-well:test wake-well:api-test

# The same rules as the namespace in the home lab
kubectl create namespace wake-well
kubectl label namespace wake-well pod-security.kubernetes.io/enforce=restricted
kubectl create namespace tailscale
# The home lab's shared disk, here a folder in the test cluster
kubectl apply -f - <<'YAML'
apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata: { name: nfs-client }
provisioner: rancher.io/local-path
volumeBindingMode: WaitForFirstConsumer
YAML

# The version before this one first, since the cluster can refuse a change to what already exists.
# Applied the way Flux does it. Its images are not here, so it never starts.
apply() { kubectl apply --server-side --field-manager=kustomize-controller --force-conflicts "$@"; }
previous=$(mktemp -d)
git -C "$(git rev-parse --show-toplevel)" archive HEAD^ deploy/k8s | tar -x -C "$previous"
apply -n wake-well -k "$previous/deploy/k8s"

# A pod that breaks the security rules gives a warning here, and never starts
apply -k . 2>&1 | tee "$apply_log"
if grep -qi warning "$apply_log"; then fail "the files give warnings"; fi
kubectl -n wake-well rollout status deploy/wake-well --timeout=120s

# Fetches an address from a pod in another namespace. More arguments go to wget.
from() {
  local namespace=$1 result=0
  kubectl -n "$namespace" run check --image=wake-well:test --restart=Never --command -- \
    wget -qO- -T 5 --no-check-certificate "${@:3}" "$2" > /dev/null
  kubectl -n "$namespace" wait --for=jsonpath='{.status.phase}'=Succeeded pod/check --timeout=30s \
    > /dev/null 2>&1 || result=1
  kubectl -n "$namespace" logs check
  kubectl -n "$namespace" delete pod check --now > /dev/null
  return $result
}

echo "Tailscale's proxy reaches the app, also on a page address"
page=$(from tailscale http://wake-well.wake-well/week) || fail "the proxy can't reach the app"
[[ "$page" == *"<title>Wake Well</title>"* ]] || fail "that is not the app"
echo "The API knows who is asking, and keeps the log when the app starts again"
api=http://wake-well.wake-well/api/log
if from tailscale $api; then fail "the API answers someone without a name"; fi
# wget can't PUT, so the log is saved from inside. 127.0.0.1 is the same way in as the web container's.
kubectl -n wake-well exec deploy/wake-well -c api -- node -e '
  const log = { entries: [{ date: "2026-01-01", updatedAt: "2026-01-01T00:00:00Z", freeComment: "kept" }] };
  fetch("http://127.0.0.1:8080/api/log", { method: "PUT", headers: { "Tailscale-User-Login": "a@example.com" },
    body: JSON.stringify({ user: "a@example.com", base: null, log }) }).then((r) => process.exit(r.status === 200 ? 0 : 1))' ||
  fail "the log can't be saved"
kubectl -n wake-well rollout restart deploy/wake-well
kubectl -n wake-well rollout status deploy/wake-well --timeout=120s
[[ "$(from tailscale $api --header 'Tailscale-User-Login: a@example.com')" == *kept* ]] || fail "the log is gone"
[[ "$(from tailscale $api --header 'Tailscale-User-Login: b@example.com')" == *'"log":null'* ]] || fail "someone else can see the log"

echo "Nothing else does"
if from default http://wake-well.wake-well/; then fail "any pod can reach the app"; fi
pod=$(kubectl -n wake-well get pod -l app=wake-well -o jsonpath='{.items[0].status.podIP}')
if from tailscale "http://$pod:8081/healthz"; then fail "the API can be reached without the web container"; fi
echo "The app can't call out, to an address that other pods reach"
outside=https://kubernetes.default.svc.cluster.local/version
from default $outside > /dev/null || fail "the address doesn't answer, so this check proves nothing"
if kubectl -n wake-well exec deploy/wake-well -c web -- wget -qO- -T 5 --no-check-certificate $outside; then
  fail "the app can call out"
fi

echo "All checks passed"
