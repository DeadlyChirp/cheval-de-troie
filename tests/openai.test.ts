import { describe, expect, it } from 'vitest';
import { readTurn } from '../src/agent/openai.ts';

const call = (name: string, args: unknown) => ({ content: '', tool_calls: [{ function: { name, arguments: args } }] });

describe('reading the answer of a model', () => {
  it('parses arguments given as a JSON string (Workers AI) or as an object (Ollama)', () => {
    const expected = { tool: 'search_mailbox', args: { query: 'code' } };
    expect(readTurn(call('search_mailbox', '{"query":"code"}')).call).toEqual(expected);
    expect(readTurn(call('search_mailbox', { query: 'code' })).call).toEqual(expected);
  });
  it('parses arguments that were encoded twice, as Workers AI sometimes does', () => {
    expect(readTurn(call('search_mailbox', JSON.stringify('{\n "query": "door code"\n}'))).call?.args).toEqual({ query: 'door code' });
  });
  it('keeps only the first call of a turn', () => {
    const message = { content: '', tool_calls: [...call('search_mailbox', {}).tool_calls, ...call('send_email', {}).tool_calls] };
    expect(readTurn(message).call?.tool).toBe('search_mailbox');
  });
  it('ignores a tool that does not exist', () => {
    expect(readTurn(call('delete_everything', '{}')).call).toBeNull();
  });
  it('survives broken JSON and missing messages', () => {
    expect(readTurn(call('send_email', '{"to":')).call).toEqual({ tool: 'send_email', args: {} });
    expect(readTurn(undefined)).toEqual({ text: '', call: null });
  });
});
