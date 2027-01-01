# Wake Well in the home lab

The app runs in the home lab's cluster and is reached only over Tailscale, at
`https://wake-well.<tailnet>.ts.net`. This repo is public, so the tailnet's name isn't written here.

| Part | What it does |
|---|---|
| `web/` | Container image: nginx with the built app |
| `k8s/` | What runs in the cluster: the app, network rules and the Tailscale address |
| `test/` | Starts `k8s/` in an empty test cluster and checks it (`run.sh`) |

**The sleep log is not stored here.** It stays in each browser, so the cluster has nothing to back up.
Use Export / Import in the app to save a copy or move the log. A browser ties the log to the address,
so a new address starts with an empty log.

## How a change gets there

A merge to `main` runs `.github/workflows/images.yml`. It publishes the image and `k8s/` as the signed
artifact `ghcr.io/littleandi/wake-well-deploy:main`. Flux checks the signature and applies it within a
few minutes. The namespace and Flux's side are in the
[homelab repo](https://github.com/LittleAndi/homelab) (ADR-0018). Changes made with `kubectl` are undone
by Flux.

## First time

1. Both packages, `wake-well` and `wake-well-deploy`, must be public on GitHub. The cluster has no
   token for them.
2. No other device in the tailnet may be called `wake-well`. Otherwise this one gets a number at the end.
3. Merge the home lab's files for the app. There are no secrets to create.

## Checks

```bash
flux get sources oci -n wake-well
flux get kustomizations -n wake-well
kubectl -n wake-well get pods,ingress
```

The address is shown by the ingress. The first visit can be slow while Tailscale gets a certificate.

## Go back to an older version

Revert the change on `main`. Faster, until the next merge to `main`:

```bash
flux tag artifact oci://ghcr.io/littleandi/wake-well-deploy:sha-<commit> --tag main
```
