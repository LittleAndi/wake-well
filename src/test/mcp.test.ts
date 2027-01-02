import { mkdtemp, rm } from 'node:fs/promises';
import { Server } from 'node:http';
import { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InMemoryTransport } from '@modelcontextprotocol/server';
import { createMcp, logAddress, readLog, readPatterns } from '../../mcp/mcp';
import { createApi } from '../../server/server';
import { block, checkIn, day, log, night } from './helpers';

const now = new Date('2026-07-12T12:00');
const some = log(
  day('2026-07-12', { checkIns: [checkIn('2026-07-12T10:00', 7), checkIn('2026-07-12T08:00', 4, { notes: 'Coffee' })] }),
  day('2026-07-11', {
    sleepEpisodes: [night('2026-07-10T23:30', '2026-07-11T07:00')],
    wakeBlocks: [block('2026-07-11T09:00', '2026-07-11T10:30', { alertness: 8 })],
  }),
  day('2026-05-01', { checkIns: undefined }),
);

describe('what Claude reads', () => {
  it('has local times, in order, from the last 30 days', () => {
    const read = readLog(some, undefined, undefined, now);
    expect(read).toMatchObject({ timezone: 'Europe/Stockholm', now: '2026-07-12 12:00', from: '2026-06-13', to: '2026-07-12' });
    expect(read.wholeLog).toEqual({ days: 3, first: '2026-05-01', last: '2026-07-12' });
    expect(read.days.map((d) => d.date)).toEqual(['2026-07-11', '2026-07-12']);
    expect(read.days[0].sleep).toMatchObject([{ type: 'night', start: '2026-07-10 23:30', end: '2026-07-11 07:00', minutes: 450 }]);
    expect(read.days[0].wakeBlocks).toMatchObject([{ minutes: 90, alertness: 8 }]);
    expect(read.days[1].checkIns).toMatchObject([{ at: '2026-07-12 08:00', notes: 'Coffee' }, { at: '2026-07-12 10:00' }]);
    expect(read.days[1].averageAlertness).toBe(5.5);
  });

  it('keeps to the days that were asked for', () => {
    expect(readLog(some, '2026-05-01', '2026-07-11', now).days.map((d) => d.date)).toEqual(['2026-05-01', '2026-07-11']);
  });

  it('says when there are too few days, and compares when there are enough', () => {
    expect(readPatterns(some, now).nightAndDayAfter.bedtime).toBe('too few days');
    const days = Array.from({ length: 12 }, (_, i) => {
      const date = `2026-06-${10 + i}`;
      const late = i % 2 === 1;
      return day(date, {
        sleepEpisodes: [late ? night(`${date}T00:30`, `${date}T07:00`) : night(`2026-06-${String(9 + i).padStart(2, '0')}T22:30`, `${date}T07:00`)],
        checkIns: [checkIn(`${date}T09:00`, late ? 4 : 8)],
      });
    });
    const { bedtime, sleepMinutes } = readPatterns(log(...days), now).nightAndDayAfter;
    expect(bedtime).toEqual({ split: '23:30', atOrAfter: { alertness: 4, days: 6 }, before: { alertness: 8, days: 6 } });
    expect(sleepMinutes).toMatchObject({ atLeast: { alertness: 8 }, lessThan: { alertness: 4 } });
  });
});

it('takes the address as it is written', () => {
  for (const address of ['wake.example', ' https://wake.example/ ', 'https://wake.example/patterns'])
    expect(logAddress(address).href).toBe('https://wake.example/api/log');
  expect(() => logAddress('')).toThrow('WAKE_WELL_URL');
});

describe('the tools, against the real server', () => {
  let folder: string;
  let api: Server;
  const methods: string[] = [];
  const zone = process.env.TZ;
  const start = async (user?: string) => {
    api = createApi(folder, user);
    await new Promise<void>((done) => api.listen(0, '127.0.0.1', done));
    api.on('request', (request) => methods.push(request.method!));
    return `http://127.0.0.1:${(api.address() as AddressInfo).port}`;
  };
  interface Message {
    id?: number;
    result: { isError?: boolean; content: { text: string }[] };
  }
  /** One call, as a client makes it */
  const call = async (address: string | undefined, name: string, args = {}) => {
    const [client, server] = InMemoryTransport.createLinkedPair();
    const answers = new Map<unknown, (message: Message) => void>();
    client.onmessage = (received) => {
      const message = received as unknown as Message;
      answers.get(message.id)?.(message);
    };
    const mcp = createMcp(address);
    await mcp.connect(server);
    await client.start();
    const ask = (id: number, method: string, params: object) =>
      new Promise<Message>((done) => { answers.set(id, done); void client.send({ jsonrpc: '2.0', id, method, params: { ...params } }); });
    await ask(1, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
    await client.send({ jsonrpc: '2.0', method: 'notifications/initialized' });
    const { result } = await ask(2, 'tools/call', { name, arguments: args });
    await mcp.close();
    return { isError: !!result.isError, text: result.content[0].text };
  };

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'wake-well-'));
    methods.length = 0;
  });
  afterEach(async () => {
    process.env.TZ = zone;
    api.closeAllConnections();
    await new Promise((done) => api.close(done));
    await rm(folder, { recursive: true });
  });

  it('read the log with GET only, in the time zone of the log', async () => {
    const address = await start('lasse@example.com');
    expect(JSON.parse((await call(address, 'get_sleep_log')).text).days).toEqual([]);
    await fetch(`${address}/api/log`, { method: 'PUT', body: JSON.stringify({ user: 'lasse@example.com', base: null, log: some }) });
    methods.length = 0;
    process.env.TZ = 'America/New_York';
    const { text } = await call(address, 'get_sleep_log', { from: '2026-07-11', to: '2026-07-11' });
    expect(JSON.parse(text).days[0].sleep[0].start).toBe('2026-07-10 23:30');
    expect((await call(address, 'get_patterns')).isError).toBe(false);
    expect(methods).toEqual(['GET', 'GET']);
  });

  it('say what is wrong', async () => {
    const address = await start();
    expect(await call(address, 'get_sleep_log')).toEqual({ isError: true, text: expect.stringContaining('signed in to Tailscale') });
    expect(await call('http://127.0.0.1:9', 'get_sleep_log')).toEqual({ isError: true, text: expect.stringContaining('Is Tailscale on') });
    expect(await call(undefined, 'get_sleep_log')).toEqual({ isError: true, text: expect.stringContaining('WAKE_WELL_URL') });
    expect((await call(address, 'get_sleep_log', { from: 'yesterday' })).isError).toBe(true);
  });
});
