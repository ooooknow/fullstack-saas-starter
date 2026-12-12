import {
  type ConnectionOptions,
  type DefaultJobOptions,
  type Job,
  Queue,
  Worker,
  type WorkerOptions,
} from "bullmq";

export const STANDARD_JOB_OPTIONS: DefaultJobOptions = {
  attempts: 3,
  backoff: {
    type: "exponential",
    delay: 2000,
  },
  removeOnComplete: {
    age: 3600,
    count: 500,
  },
  removeOnFail: {
    age: 86400 * 3,
    count: 200,
  },
};

export interface QueueLogger {
  info(obj: Record<string, unknown>, msg: string): void;
  warn(obj: Record<string, unknown>, msg: string): void;
  error(obj: Record<string, unknown>, msg: string): void;
}

export function createManagedQueue<TData>(params: {
  queueName: string;
  connection: ConnectionOptions;
  defaultJobOptions?: DefaultJobOptions;
}): Queue<TData> {
  return new Queue<TData>(params.queueName, {
    connection: params.connection,
    defaultJobOptions: params.defaultJobOptions ?? STANDARD_JOB_OPTIONS,
  });
}

export function createManagedWorker<TData, TResult = void>(params: {
  queueName: string;
  connection: ConnectionOptions;
  concurrency?: number;
  processor: (job: Job<TData, TResult>) => Promise<TResult>;
  logger?: QueueLogger;
  workerOptions?: Omit<WorkerOptions, "connection" | "concurrency">;
}): Worker<TData, TResult> {
  const worker = new Worker<TData, TResult>(params.queueName, params.processor, {
    connection: params.connection,
    concurrency: params.concurrency ?? 3,
    ...params.workerOptions,
  });

  worker.on("completed", (job) => {
    params.logger?.info(
      { queue: params.queueName, jobId: job.id, attemptsMade: job.attemptsMade },
      "Worker job completed",
    );
  });

  worker.on("failed", (job, err) => {
    params.logger?.error(
      {
        queue: params.queueName,
        jobId: job?.id,
        attemptsMade: job?.attemptsMade,
        error: err.message,
      },
      "Worker job failed",
    );
  });

  return worker;
}

/**
 * 为独立 Worker 进程注册 SIGINT / SIGTERM 优雅停机处理（等待正在进行的任务完成并释放连接）。
 */
export function attachGracefulShutdown(params: {
  onShutdown: (signal: string) => Promise<void>;
  logger?: QueueLogger;
}): () => void {
  let shuttingDown = false;

  const handler = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    params.logger?.info({ signal }, "Received shutdown signal, draining worker gracefully");
    void params
      .onShutdown(signal)
      .then(() => process.exit(0))
      .catch((err: unknown) => {
        params.logger?.error(
          { signal, error: err instanceof Error ? err.message : String(err) },
          "Error during graceful shutdown",
        );
        process.exit(1);
      });
  };

  const onSigInt = () => handler("SIGINT");
  const onSigTerm = () => handler("SIGTERM");
  process.on("SIGINT", onSigInt);
  process.on("SIGTERM", onSigTerm);

  return () => {
    process.off("SIGINT", onSigInt);
    process.off("SIGTERM", onSigTerm);
  };
}
