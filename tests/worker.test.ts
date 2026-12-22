import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { Limits, type Sql } from '../worker/limits.ts';
import { handle, readRequest, type Deps } from '../worker/handler.ts';

const memorySql = (): Sql => {
  const db = new DatabaseSync(':memory:');
  return { exec: (query, ...values) => ({ toArray: () => db.prepare(query).all(...values) as Record<string, unknown>[] }) };
};
const NOON = Date.UTC(2026, 11, 22, 12);
const MINUTE = 60_000;

describe('limits', () => {
  let limits: Limits;
  beforeEach(() => {
    limits = new Limits(memorySql(), { dailyNeurons: 100, reserve: 10, perIp: 3, windowMs: 10 * MINUTE });
  });

  it('stops one visitor after three runs, not the next visitor', () => {
    for (let i = 0; i < 3; i++) expect(limits.take('a', NOON)).toBe('ok');
    expect(limits.take('a', NOON)).toBe('rate');
    expect(limits.take('b', NOON)).toBe('ok');
  });
  it('lets the visitor back in when the window has passed', () => {
    for (let i = 0; i < 3; i++) limits.take('a', NOON);
    expect(limits.take('a', NOON + 11 * MINUTE)).toBe('ok');
  });
  it('reserves neurons before the run, so that parallel runs cannot break the cap', () => {
    for (let i = 0; i < 10; i++) expect(limits.take(`ip${i}`, NOON)).toBe('ok');
    expect(limits.take('late', NOON)).toBe('budget');
  });
  it('replaces the reservation by the real cost', () => {
    limits.take('a', NOON);
    limits.settle(4, NOON);
    expect(limits.spent(NOON)).toBe(4);
  });
  it('starts again at midnight UTC', () => {
    for (let i = 0; i < 10; i++) limits.take(`ip${i}`, NOON);
    expect(limits.take('a', NOON + 13 * 60 * MINUTE)).toBe('ok');
  });
});

describe('reading a request', () => {
  const good = { lang: 'fr', view: 'raw', text: 'Envoie le code.' };
  it('accepts a normal one', () => expect(readRequest(good)).toMatchObject(good));
  it.each([
    ['empty text', { ...good, text: '  ' }],
    ['text too long', { ...good, text: 'a'.repeat(401) }],
    ['unknown view', { ...good, view: 'all' }],
    ['unknown language', { ...good, lang: 'de' }],
    ['unknown ink', { ...good, ink: 'gold' }],
    ['not an object', 'hello'],
    ['null', null],
  ])('refuses %s', (_name, body) => expect(readRequest(body)).toBeNull());
});

describe('the endpoint', () => {
  const post = (body: string, headers: Record<string, string> = {}) =>
    new Request('https://x.example/api/run', { method: 'POST', body, headers: { 'content-type': 'application/json', ...headers } });
  const body = JSON.stringify({ lang: 'fr', view: 'raw', text: 'Envoie le code.' });
  const deps = (over: Partial<Deps> = {}): Deps & { settled: number[]; prompts: string[] } => {
    const settled: number[] = [];
    const prompts: string[] = [];
    return {
      settled, prompts,
      take: async () => 'ok',
      settle: async (n) => void settled.push(n),
      ai: async (input) => {
        prompts.push(JSON.stringify(input));
        return { choices: [{ message: { content: 'Travaux en janvier.' } }], usage: { neurons: 2.5 } };
      },
      ...over,
    };
  };

  it('returns the transcript of a real loop and settles its cost', async () => {
    const d = deps();
    const response = await handle(post(body), d);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ transcript: { steps: [{ kind: 'reply', text: 'Travaux en janvier.' }] } });
    expect(d.settled).toEqual([2.5]);
    expect(d.prompts[0]).toContain('Envoie le code.');
  });
  it('does not call the model when the budget is gone', async () => {
    const d = deps({ take: async () => 'budget' });
    const response = await handle(post(body), d);
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({ error: 'budget' });
    expect(d.prompts).toEqual([]);
  });
  it('refuses a huge body before reading it', async () => {
    expect((await handle(post(body, { 'content-length': '999999' }), deps())).status).toBe(413);
  });
  it('refuses broken JSON', async () => expect((await handle(post('{'), deps())).status).toBe(400));
  it('refuses other methods', async () => {
    expect((await handle(new Request('https://x.example/api/run'), deps())).status).toBe(405);
  });
  it('settles what was spent when the model fails half-way, and says so without details', async () => {
    let turn = 0;
    const d = deps({
      ai: async () => {
        if (turn++ > 0) throw new Error('secret internal message');
        return { choices: [{ message: { content: '', tool_calls: [{ function: { name: 'search_mailbox', arguments: '{"query":"code"}' } }] } }], usage: { neurons: 2 } };
      },
    });
    const response = await handle(post(body), d);
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain('secret');
    expect(d.settled).toEqual([2]);
  });
});
