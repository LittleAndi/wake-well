#!/bin/bash
# Starts everything in k8s/ in an empty test cluster, and checks the security and network rules.
# There is no Tailscale in it, so a pod in the namespace `tailscale` stands in for the operator's
# proxy. Needs kind, and the image wake-well:test.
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
  rm -f "$KUBECONFIG" "$apply_log"
  exit $status
}
trap finish EXIT

kind create cluster --name $cluster --wait 120s
kind load docker-image --name $cluster wake-well:test

# The same rules as the namespace in the home lab
kubectl create namespace wake-well
kubectl label namespace wake-well pod-security.kubernetes.io/enforce=restricted
kubectl create namespace tailscale

# A pod that breaks the security rules gives a warning here, and never starts
kubectl apply -k . 2>&1 | tee "$apply_log"
if grep -qi warning "$apply_log"; then fail "the files give warnings"; fi
kubectl -n wake-well rollout status deploy/wake-well --timeout=120s

# Fetches an address from a pod in another namespace
from() {
  local namespace=$1 result=0
  kubectl -n "$namespace" run check --image=wake-well:test --restart=Never --command -- \
    wget -qO- -T 5 --no-check-certificate "$2" > /dev/null
  kubectl -n "$namespace" wait --for=jsonpath='{.status.phase}'=Succeeded pod/check --timeout=30s \
    > /dev/null 2>&1 || result=1
  kubectl -n "$namespace" logs check
  kubectl -n "$namespace" delete pod check --now > /dev/null
  return $result
}

echo "Tailscale's proxy reaches the app, also on a page address"
page=$(from tailscale http://wake-well.wake-well/week) || fail "the proxy can't reach the app"
[[ "$page" == *"<title>Wake Well</title>"* ]] || fail "that is not the app"
echo "Nothing else does"
if from default http://wake-well.wake-well/; then fail "any pod can reach the app"; fi
echo "The app can't call out, to an address that other pods reach"
outside=https://kubernetes.default.svc.cluster.local/version
from default $outside > /dev/null || fail "the address doesn't answer, so this check proves nothing"
if kubectl -n wake-well exec deploy/wake-well -- wget -qO- -T 5 --no-check-certificate $outside; then
  fail "the app can call out"
fi

echo "All checks passed"
