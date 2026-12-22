/** Daily neuron cap and per-visitor limit. Runs inside a Durable Object, on its SQLite storage. */
export interface Sql {
  exec(query: string, ...values: (string | number)[]): { toArray(): Record<string, unknown>[] };
}

export interface LimitSettings {
  dailyNeurons: number;
  /** Held back when a run starts, replaced by the real cost when it ends. */
  reserve: number;
  perIp: number;
  windowMs: number;
}

export type Ticket = 'ok' | 'rate' | 'budget';

const dayOf = (now: number) => new Date(now).toISOString().slice(0, 10);

export class Limits {
  private readonly sql: Sql;
  private readonly settings: LimitSettings;

  constructor(sql: Sql, settings: LimitSettings) {
    this.sql = sql;
    this.settings = settings;
    sql.exec('CREATE TABLE IF NOT EXISTS spent (day TEXT PRIMARY KEY, neurons REAL NOT NULL)').toArray();
    sql.exec('CREATE TABLE IF NOT EXISTS visits (visitor TEXT NOT NULL, at INTEGER NOT NULL)').toArray();
  }

  spent(now: number): number {
    return Number(this.sql.exec('SELECT neurons FROM spent WHERE day = ?', dayOf(now)).toArray()[0]?.['neurons'] ?? 0);
  }

  take(visitor: string, now: number): Ticket {
    const { dailyNeurons, reserve, perIp, windowMs } = this.settings;
    this.sql.exec('DELETE FROM visits WHERE at < ?', now - windowMs).toArray();
    const recent = Number(this.sql.exec('SELECT COUNT(*) AS n FROM visits WHERE visitor = ?', visitor).toArray()[0]?.['n'] ?? 0);
    if (recent >= perIp) return 'rate';
    if (this.spent(now) + reserve > dailyNeurons) return 'budget';
    this.sql.exec('INSERT INTO visits (visitor, at) VALUES (?, ?)', visitor, now).toArray();
    this.add(reserve, now);
    return 'ok';
  }

  settle(neurons: number, now: number): void {
    this.add(neurons - this.settings.reserve, now);
  }

  private add(neurons: number, now: number): void {
    this.sql
      .exec('INSERT INTO spent (day, neurons) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET neurons = max(0, neurons + excluded.neurons)', dayOf(now), neurons)
      .toArray();
  }
}
