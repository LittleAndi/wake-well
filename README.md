# Wake Well

A log for sleep and alertness, made to find your most alert hours. One tap records how alert you are, when
you go to sleep and when you wake. Patterns shows what your alert days have in common, and lets you try one
change for seven nights. Built with React, TypeScript and Vite.

**The log is saved on the home lab's server**, one for each person, so it is the same on the phone and the
computer. Tailscale says who is asking, and there is no other sign-in. Each browser also has a copy
(`localStorage`), which the app reads and writes. So it works without a connection, and sends the changes
when there is one. Changes made in two places are put together, entry by entry.

The whole log can be exported as JSON and imported again. Markdown and CSV can be exported, but not
imported.

Add the app to the phone's home screen to open it like any other app. It keeps a copy of itself, so it also
works without a connection.

## Run it locally

Needs Node.js 22.22 or later.

```sh
npm ci
npm run api   # the server that saves the log, in the folder data/
npm run dev   # the app, in another terminal
```

The app is then at http://localhost:8080.

| Command | What it does |
|---|---|
| `npm run lint` | Checks the code |
| `npm test` | Runs the tests |
| `npm run build` | Builds the app to `dist/` |
| `npm run pack:mcp` | Builds the MCP server for Claude to `dist-mcp/` |

`server/` keeps the logs, `src/lib/sync.ts` sends and fetches them, and `src/lib/merge.ts` puts two copies
together.

## Let Claude read the log

[mcp/](mcp/README.md) is a small MCP server for Claude Code and Claude Desktop. It runs on a computer on
Tailscale and can only read.

## Deploy

The app runs in a home lab and is reached only over Tailscale. A merge to `main` tests and publishes a
new version, and the cluster picks it up by itself. See [deploy/README.md](deploy/README.md).

[PRODUCT.md](PRODUCT.md) says what the app is for, [DESIGN.md](DESIGN.md) how it looks, and
[docs/ux-rework.md](docs/ux-rework.md) why. The first specification, which they replace where they differ, is in
[.github/copilot-instructions.md](.github/copilot-instructions.md).
