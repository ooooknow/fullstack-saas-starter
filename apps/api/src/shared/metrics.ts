import type { FastifyInstance } from "fastify";
import { Counter, collectDefaultMetrics, Gauge, Histogram, Registry } from "prom-client";

export interface DbPoolSnapshot {
  total: number;
  idle: number;
  waiting: number;
}

export class ApiMetrics {
  readonly registry = new Registry();
  readonly contentType: string;
  private readonly requests: Counter<"method" | "route" | "status">;
  private readonly duration: Histogram<"method" | "route" | "status">;
  private readonly serverErrors: Counter<"route">;
  private readonly dbPool: Gauge<"state">;
  private readonly queueJobs: Gauge<"queue" | "state">;

  constructor() {
    collectDefaultMetrics({ register: this.registry, prefix: "app_" });
    this.requests = new Counter({
      name: "app_http_requests_total",
      help: "HTTP requests by method, route and status",
      labelNames: ["method", "route", "status"],
      registers: [this.registry],
    });
    this.duration = new Histogram({
      name: "app_http_request_duration_seconds",
      help: "HTTP request duration in seconds",
      labelNames: ["method", "route", "status"],
      buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
      registers: [this.registry],
    });
    this.serverErrors = new Counter({
      name: "app_http_5xx_total",
      help: "HTTP 5xx responses by route",
      labelNames: ["route"],
      registers: [this.registry],
    });
    this.dbPool = new Gauge({
      name: "app_db_pool_connections",
      help: "PostgreSQL pool connections by state",
      labelNames: ["state"],
      registers: [this.registry],
    });
    this.queueJobs = new Gauge({
      name: "app_queue_jobs",
      help: "BullMQ jobs by queue and state",
      labelNames: ["queue", "state"],
      registers: [this.registry],
    });
    this.contentType = this.registry.contentType;
  }

  observeRequest(method: string, route: string, status: number, elapsedMs: number): void {
    const labels = { method, route, status: String(status) };
    this.requests.inc(labels);
    this.duration.observe(labels, Math.max(0, elapsedMs) / 1000);
    if (status >= 500) this.serverErrors.inc({ route });
  }

  setDbPool(snapshot: DbPoolSnapshot): void {
    this.dbPool.set({ state: "total" }, snapshot.total);
    this.dbPool.set({ state: "idle" }, snapshot.idle);
    this.dbPool.set({ state: "waiting" }, snapshot.waiting);
  }

  setQueueJobs(queue: string, counts: Record<string, number>): void {
    for (const [state, count] of Object.entries(counts)) {
      this.queueJobs.set({ queue, state }, count);
    }
  }

  async render(): Promise<string> {
    return this.registry.metrics();
  }
}

export async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error(`metrics refresh timed out after ${timeoutMs}ms`)),
          timeoutMs,
        );
        timer.unref?.();
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface MetricsRouteDeps {
  metrics: ApiMetrics;
  refresh?: () => Promise<void>;
}

export function registerMetricsRoute(app: FastifyInstance, deps: MetricsRouteDeps): void {
  app.get(
    "/metrics",
    { config: { rateLimit: { max: 120, timeWindow: "1 minute" } } },
    async (_request, reply) => {
      await deps.refresh?.();
      reply.header("content-type", deps.metrics.contentType);
      return deps.metrics.render();
    },
  );
}
