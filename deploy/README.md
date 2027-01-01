# Wake Well in the home lab

The app runs in the home lab's cluster and is reached only over Tailscale, at
`https://wake-well.<tailnet>.ts.net`. This repo is public, so the tailnet's name isn't written here.

| Part | What it does |
|---|---|
| `web/` | Container image: nginx with the built app |
| `api/` | Container image: the API that keeps the logs (`server/`) |
| `k8s/` | What runs in the cluster: the app, network rules and the Tailscale address |
| `test/` | Starts `k8s/` in an empty test cluster and checks it (`run.sh`) |

## The logs

Each person has one JSON file on the volume `logs`, named after their Tailscale login. The volume is on the
home lab's mirrored disks (`nfs-client`), which have snapshots, a second copy on another disk and one outside
the house (homelab ADR-0011). Whoever runs the server can read the files.

**Who is who:** Tailscale's proxy adds the login of the person to each request and removes any that the
client sends. The network rules let only that proxy in. To let someone use the app, invite them to the
tailnet or share the device `wake-well` with them in Tailscale's admin console. A device with a tag has no
person, and the app then says that it doesn't know who you are.

**To put back an older log**, copy the person's file from a snapshot over the current one. Browsers that
have newer entries send them again, so nothing that is only there is lost. For the same reason an entry
that was deleted after the snapshot can come back.

Someone who changes their Tailscale login starts with an empty log. Rename the file to move it.

## How a change gets there

A merge to `main` runs `.github/workflows/images.yml`. It publishes the images and `k8s/` as the signed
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
