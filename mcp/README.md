# Wake Well for Claude

An MCP server that lets Claude read your own log. It runs on your computer, started by Claude Code or Claude
Desktop, and fetches the log from Wake Well each time. The computer must be on Tailscale and signed in as you:
that is the sign-in, so there is no password or key. It only reads, and can't change the log.

What Claude reads becomes part of the conversation, so it is sent to Anthropic like anything else you write there.

| Tool | What it gives |
|---|---|
| `get_sleep_log` | Nights, naps, check-ins, wake blocks and comments, day by day. The last 30 days, or the dates asked for |
| `get_patterns` | What the Patterns page is made from: best hours, comparisons of nights, and trials |

`{address}` below is the address of Wake Well, as in the browser.

## Claude Desktop

Build `dist-mcp/wake-well.mcpb` with `npm ci && npm run pack:mcp`. Double-click it, or choose it in Settings >
Extensions > Advanced settings > Install Extension. Fill in the address. Node.js comes with Claude Desktop.

If the install window closes without a word, which [has happened on
Windows](https://github.com/modelcontextprotocol/mcpb/issues/281), add the server by hand instead. That needs
Node.js 20 or later. In Settings > Developer > Edit Config:

```json
{
  "mcpServers": {
    "wake-well": {
      "command": "node",
      "args": ["C:\\path\\to\\wake-well\\index.mjs"],
      "env": { "WAKE_WELL_URL": "{address}" }
    }
  }
}
```

## Claude Code

Needs Node.js 20 or later to run. From the top folder of this repository:

```sh
npm ci && npm run build:mcp
claude mcp add --scope user --env WAKE_WELL_URL={address} --transport stdio wake-well \
  -- node "$PWD/dist-mcp/wake-well/index.mjs"
```

In WSL, WSL itself must reach Tailscale. Check with `curl {address}/api/log`.

## After a change here

Raise `version` in `manifest.json` and `mcp.ts`, build again, and install the new file.
