import type { AdminQueueJobDetail, AdminQueueSnapshot, AdminQueueSummary } from "@app/contract";
import type { ConnectionOptions, Queue } from "bullmq";
import { AppError } from "../../shared/errors.js";
import { createManagedQueue } from "../../shared/queue-factory.js";

/**
 * 队列检查器抽象：Admin 路由只依赖该接口，单测可注入内存 stub，零真实 Redis 连接。
 */
export interface QueueInspector {
  listQueues(): Promise<AdminQueueSummary[]>;
  getSnapshot(queueName: string): Promise<AdminQueueSnapshot>;
  getJob(queueName: string, jobId: string): Promise<AdminQueueJobDetail | null>;
  /** 重试指定任务；任务不存在时返回 false，由上层翻译为 404 */
  retry(queueName: string, jobId: string): Promise<boolean>;
  retryAllFailed(queueName: string, limit?: number): Promise<number>;
  pause(queueName: string): Promise<void>;
  resume(queueName: string): Promise<void>;
  close(): Promise<void>;
}

/**
 * 生产实现：按 ADMIN_QUEUE_NAMES 注册多个 BullMQ 队列，读取计数/失败任务并支持暂停恢复。
 */
export class BullMqQueueInspector implements QueueInspector {
  private readonly queues = new Map<string, Queue<unknown>>();
  private readonly failedJobLimit: number;

  constructor(deps: {
    connection: ConnectionOptions;
    queueNames: readonly string[];
    failedJobLimit?: number;
  }) {
    const names = deps.queueNames.map((name) => name.trim()).filter((name) => name.length > 0);
    for (const name of names) {
      const queue = createManagedQueue<unknown>({ queueName: name, connection: deps.connection });
      queue.on("error", () => undefined);
      this.queues.set(name, queue);
    }
    this.failedJobLimit = Math.max(1, deps.failedJobLimit ?? 20);
  }

  private requireQueue(queueName: string): Queue<unknown> {
    const queue = this.queues.get(queueName);
    if (!queue) throw new AppError(404, "QUEUE_NOT_FOUND", `Queue not found: ${queueName}`);
    return queue;
  }

  async listQueues(): Promise<AdminQueueSummary[]> {
    return Promise.all(
      [...this.queues.entries()].map(async ([name, queue]) => {
        const [counts, paused] = await Promise.all([
          queue.getJobCounts("waiting", "active", "completed", "failed"),
          queue.isPaused(),
        ]);
        return {
          name,
          waiting: counts.waiting ?? 0,
          active: counts.active ?? 0,
          completed: counts.completed ?? 0,
          failed: counts.failed ?? 0,
          paused,
        };
      }),
    );
  }

  async getSnapshot(queueName: string): Promise<AdminQueueSnapshot> {
    const queue = this.requireQueue(queueName);
    const [counts, failedJobs, paused] = await Promise.all([
      queue.getJobCounts("waiting", "active", "completed", "failed"),
      queue.getFailed(0, this.failedJobLimit - 1),
      queue.isPaused(),
    ]);

    return {
      queue: queueName,
      waiting: counts.waiting ?? 0,
      active: counts.active ?? 0,
      completed: counts.completed ?? 0,
      failed: counts.failed ?? 0,
      paused,
      failedJobs: failedJobs.map((job) => ({
        id: String(job.id ?? ""),
        name: job.name,
        attemptsMade: job.attemptsMade,
        failedReason: job.failedReason || "unknown",
        createdAt: new Date(job.timestamp).toISOString(),
      })),
    };
  }

  async getJob(queueName: string, jobId: string): Promise<AdminQueueJobDetail | null> {
    const job = await this.requireQueue(queueName).getJob(jobId);
    if (!job) return null;
    const state = await job.getState();
    return {
      id: String(job.id ?? ""),
      name: job.name,
      state,
      attemptsMade: job.attemptsMade,
      failedReason: job.failedReason || null,
      createdAt: new Date(job.timestamp).toISOString(),
      processedAt: job.processedOn ? new Date(job.processedOn).toISOString() : null,
      finishedAt: job.finishedOn ? new Date(job.finishedOn).toISOString() : null,
      data:
        job.data && typeof job.data === "object" && !Array.isArray(job.data)
          ? (job.data as Record<string, unknown>)
          : {},
    };
  }

  async retry(queueName: string, jobId: string): Promise<boolean> {
    const job = await this.requireQueue(queueName).getJob(jobId);
    if (!job) return false;
    await job.retry();
    return true;
  }

  async retryAllFailed(queueName: string, limit = 100): Promise<number> {
    const queue = this.requireQueue(queueName);
    const jobs = await queue.getFailed(0, Math.max(1, limit) - 1);
    let retried = 0;
    for (const job of jobs) {
      try {
        await job.retry();
        retried += 1;
      } catch {
        // 单个任务重试失败不阻断其余任务
      }
    }
    return retried;
  }

  async pause(queueName: string): Promise<void> {
    await this.requireQueue(queueName).pause();
  }

  async resume(queueName: string): Promise<void> {
    await this.requireQueue(queueName).resume();
  }

  async close(): Promise<void> {
    await Promise.all(
      [...this.queues.values()].map((queue) => queue.close().catch(() => undefined)),
    );
  }
}
