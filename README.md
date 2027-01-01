# Wake Well

A log for sleep, wake blocks and alertness, with a timeline for the day and an overview of the week.
Built with React, TypeScript, Vite, Tailwind CSS and shadcn/ui.

**The log is stored only in your browser** (`localStorage`), and each browser has its own. There is no
server that keeps or backs it up. Use Export / Import in the app to save a copy as JSON, or to move the
log to another browser or address. Markdown and CSV can be exported too, but not imported.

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

The product specification is in [.github/copilot-instructions.md](.github/copilot-instructions.md).
