# Wake Well

A log for sleep and alertness, made to find your most alert hours. One tap records how alert you are, when
you go to sleep and when you wake. Patterns shows what your alert days have in common, and lets you try one
change for seven nights. Built with React, TypeScript and Vite.

**The log is stored only in your browser** (`localStorage`), and each browser has its own. There is no
server that keeps or backs it up. Use Export / Import in the app to save a copy as JSON, or to move the
log to another browser or address. Markdown and CSV can be exported too, but not imported.

Add the app to the phone's home screen to open it like any other app. It keeps a copy of itself, so it also
works without a connection.

## Run it locally

Needs Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

The app is then at http://localhost:8080.

| Command | What it does |
|---|---|
| `npm run lint` | Checks the code |
| `npm test` | Runs the tests |
| `npm run build` | Builds the app to `dist/` |

## Deploy

The app runs in a home lab and is reached only over Tailscale. A merge to `main` tests and publishes a
new version, and the cluster picks it up by itself. See [deploy/README.md](deploy/README.md).

[PRODUCT.md](PRODUCT.md) says what the app is for, [DESIGN.md](DESIGN.md) how it looks, and
[docs/ux-rework.md](docs/ux-rework.md) why. The first specification, which they replace where they differ, is in
[.github/copilot-instructions.md](.github/copilot-instructions.md).
