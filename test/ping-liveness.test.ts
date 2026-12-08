import http from 'node:http';
import type { AddressInfo, Socket } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { ManagedServer } from '../src/supervisor.js';

/**
 * The keepalive ping against a real SDK client and a hand-written Streamable
 * HTTP upstream, so the replies cross the wire in the shape a server sends
 * them. Unit tests in hardening.test.ts cover the classification with
 * constructed errors; this file proves the client turns each reply into the
 * error class the supervisor expects (#149).
 */

type PingReply = 'ok' | 'method-not-found' | 'internal' | 'session-lost' | 'server-error' | 'session-404';

interface Upstream {
  url: string;
  pings: number;
  initializes: number;
  kill: () => Promise<void>;
}

async function upstream(reply: PingReply): Promise<Upstream> {
  const sockets = new Set<Socket>();
  const state = { pings: 0, initializes: 0 };
  const server = http.createServer((req, res) => {
    if (req.method !== 'POST') {
      res.writeHead(req.method === 'DELETE' ? 200 : 405).end();
      return;
    }
    let body = '';
    req.on('data', chunk => (body += chunk));
    req.on('end', () => {
      const message = JSON.parse(body) as { id?: string | number; method: string };
      const send = (status: number, payload: object) => {
        res.writeHead(status, { 'content-type': 'application/json', 'mcp-session-id': 'session-1' });
        res.end(JSON.stringify({ jsonrpc: '2.0', id: message.id ?? null, ...payload }));
      };
      const error = (code: number, text: string, status = 200) => send(status, { error: { code, message: text } });
      if (message.id === undefined) {
        res.writeHead(202).end();
        return;
      }
      switch (message.method) {
        case 'initialize':
          state.initializes += 1;
          send(200, { result: { protocolVersion: '2025-11-25', capabilities: { tools: {} }, serverInfo: { name: 'ping-upstream', version: '1.0.0' } } });
          return;
        case 'tools/list':
          send(200, { result: { tools: [] } });
          return;
        case 'ping':
          state.pings += 1;
          if (reply === 'ok') send(200, { result: {} });
          else if (reply === 'method-not-found') error(-32601, 'Method not found: ping');
          else if (reply === 'internal') error(-32603, 'Internal error');
          else if (reply === 'session-lost') error(-32001, 'Session not found');
          else if (reply === 'server-error') error(-32000, 'Bad Request: No valid session ID provided');
          else error(-32001, 'Session not found', 404);
          return;
        default:
          error(-32601, `Method not found: ${message.method}`);
      }
    });
  });
  server.on('connection', socket => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/mcp`,
    get pings() {
      return state.pings;
    },
    get initializes() {
      return state.initializes;
    },
    kill: () =>
      new Promise<void>(resolve => {
        for (const socket of sockets) socket.destroy();
        server.close(() => resolve());
      })
  };
}

const cleanups: Array<() => Promise<unknown>> = [];

afterEach(async () => {
  while (cleanups.length) await cleanups.pop()!().catch(() => {});
});

async function until(predicate: () => boolean, timeoutMs = 5_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!predicate()) {
    if (Date.now() > deadline) throw new Error('condition not reached in time');
    await new Promise(resolve => setTimeout(resolve, 5));
  }
}

async function supervised(reply: PingReply) {
  const peer = await upstream(reply);
  const server = new ManagedServer(
    `ping-${reply}`,
    { kind: 'remote', transport: 'http', url: peer.url, headers: {}, hub: true },
    { pingIntervalMs: 50, backoffInitialMs: 50 }
  );
  cleanups.push(() => peer.kill());
  cleanups.push(() => server.stop());
  await server.start();
  expect(server.state).toBe('up');
  return { peer, server };
}

describe('the keepalive ping over Streamable HTTP', () => {
  it('keeps a server that answers -32601 up and keeps asking', async () => {
    const { peer, server } = await supervised('method-not-found');
    await until(() => peer.pings >= 3);
    expect(server.state).toBe('up');
    expect(peer.initializes).toBe(1);
  });

  it('still notices a -32601 server that goes away afterwards', async () => {
    const { peer, server } = await supervised('method-not-found');
    await until(() => peer.pings >= 1);
    await peer.kill();
    await until(() => server.state !== 'up');
    expect(server.state).toBe('down');
  });

  it('keeps a server up through another JSON-RPC error and keeps asking', async () => {
    const { peer, server } = await supervised('internal');
    await until(() => peer.pings >= 3);
    expect(server.state).toBe('up');
    expect(peer.initializes).toBe(1);
  });

  it.each([
    ['-32001 Session not found at HTTP 200', 'session-lost'],
    ['-32000 at HTTP 200', 'server-error'],
    ['Session not found at HTTP 404', 'session-404']
  ] as const)('reconnects a server whose session is gone: %s', async (_what, reply) => {
    const { peer } = await supervised(reply);
    await until(() => peer.initializes >= 2);
  });

  it('leaves a server that answers ping properly alone', async () => {
    const { peer, server } = await supervised('ok');
    await until(() => peer.pings >= 3);
    expect(server.state).toBe('up');
    expect(peer.initializes).toBe(1);
  });
});
