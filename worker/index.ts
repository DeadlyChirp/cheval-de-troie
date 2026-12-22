import { DurableObject } from 'cloudflare:workers';
import { handle, type Deps } from './handler.ts';
import { Limits, type Sql, type Ticket } from './limits.ts';

interface Env {
  AI: Ai;
  ASSETS: Fetcher;
  BUDGET: DurableObjectNamespace<Budget>;
  DAILY_NEURONS: number;
}

export class Budget extends DurableObject<Env> {
  private readonly limits: Limits;

  constructor(state: DurableObjectState, env: Env) {
    super(state, env);
    this.limits = new Limits(state.storage.sql as Sql, {
      dailyNeurons: env.DAILY_NEURONS, reserve: 10, perIp: 16, windowMs: 10 * 60_000,
    });
  }

  take(visitor: string): Ticket {
    return this.limits.take(visitor, Date.now());
  }

  settle(neurons: number): void {
    this.limits.settle(neurons, Date.now());
  }
}

/** The address of a visitor is only kept as a hash that changes every day, for ten minutes. */
async function visitorOf(request: Request): Promise<string> {
  const day = new Date().toISOString().slice(0, 10);
  const bytes = new TextEncoder().encode(`${day} ${request.headers.get('cf-connecting-ip') ?? 'local'}`);
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].slice(0, 12).map((b) => b.toString(16)).join('');
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== '/api/run') return env.ASSETS.fetch(request);
    const budget = env.BUDGET.get(env.BUDGET.idFromName('all'));
    const visitor = await visitorOf(request);
    const deps: Deps = {
      take: async () => await budget.take(visitor),
      settle: async (neurons) => await budget.settle(neurons),
      ai: async (input) => (await env.AI.run(input.model as never, input as never)) as Awaited<ReturnType<Deps['ai']>>,
    };
    return handle(request, deps);
  },
} satisfies ExportedHandler<Env>;
