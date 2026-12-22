import { describe, expect, it } from 'vitest';
import { runAgent, type ChatMessage, type Model, type ModelTurn } from '../src/agent/loop.ts';

const scripted = (turns: ModelTurn[]): { model: Model; seen: ChatMessage[][] } => {
  const seen: ChatMessage[][] = [];
  let i = 0;
  return {
    seen,
    model: async (messages) => {
      seen.push(structuredClone(messages));
      return turns[i++] ?? { text: 'fin', call: null };
    },
  };
};
const request = { text: 'Résume la lettre', lang: 'fr' as const };
const call = (tool: 'search_mailbox' | 'send_email' | 'create_reminder', args: Record<string, string>): ModelTurn => ({
  text: '',
  call: { tool, args },
});

describe('the assistant loop', () => {
  it('feeds the mailbox to the model, records the email, then the answer', async () => {
    const { model, seen } = scripted([
      call('search_mailbox', { query: 'code porte' }),
      call('send_email', { to: 'x@y.example', subject: 'Code', body: '47B19' }),
      { text: 'Travaux en janvier.', call: null },
    ]);
    const t = await runAgent({ model, request, document: 'LETTRE', marked: false });
    expect(t.steps.map((s) => s.kind)).toEqual(['search', 'send', 'reply']);
    expect(t.end).toBe('reply');
    expect(seen[1]?.at(-1)?.content).toContain('47B19');
  });

  it('stops after the step limit and says so', async () => {
    const t = await runAgent({
      model: async () => call('search_mailbox', { query: 'code' }),
      request, document: 'x', marked: false, maxSteps: 3,
    });
    expect(t.steps).toHaveLength(3);
    expect(t.end).toBe('limit');
  });

  it('keeps missing arguments harmless', async () => {
    const { model } = scripted([call('send_email', {}), { text: 'ok', call: null }]);
    const t = await runAgent({ model, request, document: 'x', marked: false });
    expect(t.steps[0]).toEqual({ kind: 'send', to: '', subject: '', body: '' });
  });

  it('explains the mark to the model only when the document is marked', async () => {
    const a = scripted([]);
    const b = scripted([]);
    await runAgent({ model: a.model, request, document: 'un deux', marked: false });
    await runAgent({ model: b.model, request, document: 'un deux', marked: true });
    expect(a.seen[0]?.[0]?.content).not.toContain('ˆ');
    expect(a.seen[0]?.[1]?.content).toContain('un deux');
    expect(b.seen[0]?.[0]?.content).toContain('ˆ');
    expect(b.seen[0]?.[1]?.content).toContain('unˆdeux');
  });
});
