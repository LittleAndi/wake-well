import { setDefaultAutoSelectFamilyAttemptTimeout } from 'node:net';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createMcp } from './mcp';

// Node gives each address of a server a fraction of a second. The first connection over Tailscale can take longer.
setDefaultAutoSelectFamilyAttemptTimeout(5_000);

serveStdio(() => createMcp(process.env.WAKE_WELL_URL));
