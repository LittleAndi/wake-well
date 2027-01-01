import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename } from 'node:fs/promises';
import { createServer, IncomingMessage, Server } from 'node:http';
import { join } from 'node:path';

// Keeps one log per person, as one JSON file each. It knows nothing about what the log says: the app
// merges, and this only makes sure that nobody saves over something they have not seen.
//
//   GET /api/log?base=<rev>     → { user, rev, known, log }   log is left out when rev is base
//   PUT /api/log                → { user, rev }, or 409 with the same answer as GET
//       { user, base, log }
//
// Who it is comes from Tailscale: its proxy sets Tailscale-User-Login, and removes any that a client
// sends. That only holds while nothing but the proxy can reach this, see deploy/k8s/network-policies.yaml.

interface Saved {
  rev: string;
  /** Earlier revisions. A base that is not among them is from before a backup was put back. */
  earlier: string[];
  log: unknown;
}

const MAX_BYTES = 10 * 1024 * 1024;
const REMEMBERED = 1000;

class Refused extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const isLog = (log: unknown): boolean => {
  const entries = (log as { entries?: unknown } | null)?.entries;
  return Array.isArray(entries) && entries.every((e) => typeof e?.date === 'string' && typeof e.updatedAt === 'string');
};

const readBody = async (request: IncomingMessage) => {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new Refused(413, 'The log is too big.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Refused(400, 'That is not JSON.');
  }
};

export const createApi = (folder: string, devUser?: string): Server => {
  const fileOf = (user: string) => join(folder, `${encodeURIComponent(user)}.json`);

  const load = async (user: string): Promise<Saved | null> => {
    let text: string;
    try {
      text = await readFile(fileOf(user), 'utf8');
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw e;
    }
    // A file that can't be read is an error, never an empty log: the next save would replace it
    const saved = JSON.parse(text);
    if (typeof saved?.rev !== 'string' || !Array.isArray(saved.earlier) || !isLog(saved.log)) throw new Error('A saved log is damaged.');
    return saved;
  };

  /** Written beside the file and then moved there, so that it is never half a log. */
  const store = async (user: string, saved: Saved) => {
    await mkdir(folder, { recursive: true });
    const temporary = `${fileOf(user)}.new`;
    const file = await open(temporary, 'w', 0o600);
    try {
      await file.writeFile(JSON.stringify(saved));
      await file.sync();
    } finally {
      await file.close();
    }
    await rename(temporary, fileOf(user));
  };

  const answer = (user: string, saved: Saved | null, base: unknown) => ({
    user,
    rev: saved?.rev ?? null,
    known: !!saved && (saved.rev === base || saved.earlier.includes(base as string)),
    ...(saved && saved.rev === base ? {} : { log: saved?.log ?? null }),
  });

  // One at a time, so that nothing is saved between the check and the save
  let queue: Promise<unknown> = Promise.resolve();
  const inTurn = <T,>(work: () => Promise<T>): Promise<T> => {
    const result = queue.then(work);
    queue = result.catch(() => {});
    return result;
  };

  const handle = async (request: IncomingMessage): Promise<[number, unknown]> => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (url.pathname === '/healthz') return [200, 'ok'];
    if (url.pathname !== '/api/log') throw new Refused(404, 'There is nothing here.');

    const header = request.headers['tailscale-user-login'];
    const user = (typeof header === 'string' && header.trim().toLowerCase()) || devUser;
    if (!user || user.length > 80) throw new Refused(403, 'Tailscale did not say who you are.');

    if (request.method === 'GET') return [200, answer(user, await load(user), url.searchParams.get('base'))];
    if (request.method !== 'PUT') throw new Refused(405, 'Use GET or PUT.');

    const body = await readBody(request);
    if (!isLog(body?.log)) throw new Refused(400, 'That is not a log.');
    return inTurn(async () => {
      const saved = await load(user);
      if (body.user !== user || (body.base ?? null) !== (saved?.rev ?? null)) return [409, answer(user, saved, body.base)];
      const rev = randomUUID();
      await store(user, { rev, earlier: saved ? [saved.rev, ...saved.earlier].slice(0, REMEMBERED) : [], log: body.log });
      return [200, { user, rev }];
    });
  };

  return createServer((request, response) => {
    handle(request)
      .catch((e): [number, unknown] => {
        if (e instanceof Refused) return [e.status, { error: e.message }];
        console.error(e); // not the log itself, and not who it belongs to
        return [500, { error: 'The log could not be read or saved.' }];
      })
      .then(([status, body]) => {
        response.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        response.end(JSON.stringify(body));
      });
  });
};
