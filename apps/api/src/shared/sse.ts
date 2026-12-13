import type { FastifyReply, FastifyRequest } from "fastify";

export interface SseEventMessage {
  event: string;
  data: unknown;
}

export interface PubSubSubscriberLike {
  subscribe(channel: string): Promise<unknown>;
  unsubscribe(channel: string): Promise<unknown>;
  on(event: "message", listener: (channel: string, message: string) => void): unknown;
  off?(event: "message", listener: (channel: string, message: string) => void): unknown;
  quit(): Promise<unknown>;
}

export function formatSseFrame(event: string, data: unknown): string {
  const serialized = typeof data === "string" ? data : JSON.stringify(data);
  const dataLines = serialized
    .split("\n")
    .map((line) => `data: ${line}`)
    .join("\n");
  return `event: ${event}\n${dataLines}\n\n`;
}

/**
 * 直连 LLM 流（chat / structured stream）的 SSE 响应启动器：hijack 原始响应并写入标准零缓冲头。
 */
export function startSseResponse(params: {
  request: FastifyRequest;
  reply: FastifyReply;
  allowedOrigins: readonly string[];
}): void {
  const origin = params.request.headers.origin;
  const headers: Record<string, string> = {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
    "x-request-id": params.request.id,
  };
  if (typeof origin === "string" && params.allowedOrigins.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Credentials"] = "true";
    headers.Vary = "Origin";
  }
  params.reply.hijack();
  params.reply.raw.writeHead(200, headers);
}

/**
 * 通用 Redis Pub/Sub -> HTTP SSE 响应器：
 * - 若资源已处于终态（initialTerminalEvent），立即吐终态帧并关闭响应；
 * - 实时转发 Redis 频道事件，内置 15s 心跳保活（`: ping`）；
 * - 监听客户端断开（request.raw close）自动退订、释放连接与定时器，防内存与连接泄漏。
 */
export async function streamRedisChannelAsSse(params: {
  request: FastifyRequest;
  reply: FastifyReply;
  channel: string;
  allowedOrigins: readonly string[];
  createSubscriber: () => PubSubSubscriberLike;
  initialEvent?: SseEventMessage;
  initialTerminalEvent?: SseEventMessage;
  /** 订阅完成后复检 DB 终态，消除先查 DB 再 subscribe 之间的竞态窗口 */
  checkTerminalAfterSubscribe?: () => Promise<SseEventMessage | undefined>;
  isTerminalPayload?: (rawMessage: string) => boolean;
  heartbeatMs?: number;
}): Promise<void> {
  const origin = params.request.headers.origin;
  const headers: Record<string, string> = {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
    "x-request-id": params.request.id,
  };

  if (typeof origin === "string" && params.allowedOrigins.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Credentials"] = "true";
    headers.Vary = "Origin";
  }

  params.reply.hijack();
  params.reply.raw.writeHead(200, headers);

  if (params.initialTerminalEvent) {
    params.reply.raw.write(
      formatSseFrame(params.initialTerminalEvent.event, params.initialTerminalEvent.data),
    );
    params.reply.raw.end();
    return;
  }

  if (params.initialEvent) {
    params.reply.raw.write(formatSseFrame(params.initialEvent.event, params.initialEvent.data));
  }

  const subscriber = params.createSubscriber();
  let closed = false;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  const onMessage = (channel: string, rawMessage: string) => {
    if (closed || channel !== params.channel) return;
    let parsed: { event?: string; terminal?: boolean } | null = null;
    try {
      parsed = JSON.parse(rawMessage) as { event?: string; terminal?: boolean };
    } catch {
      parsed = null;
    }

    const eventName = parsed?.event ?? "progress";
    params.reply.raw.write(formatSseFrame(eventName, rawMessage));

    const shouldClose =
      parsed?.terminal === true || params.isTerminalPayload?.(rawMessage) === true;
    if (shouldClose) {
      void cleanup(true);
    }
  };

  const cleanup = async (endResponse: boolean) => {
    if (closed) return;
    closed = true;
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    subscriber.off?.("message", onMessage);
    await subscriber.unsubscribe(params.channel).catch(() => undefined);
    await subscriber.quit().catch(() => undefined);
    if (endResponse && !params.reply.raw.writableEnded) {
      params.reply.raw.end();
    }
  };

  params.request.raw.on("close", () => {
    void cleanup(false);
  });

  heartbeatTimer = setInterval(() => {
    if (!closed && !params.reply.raw.writableEnded) {
      params.reply.raw.write(": ping\n\n");
    }
  }, params.heartbeatMs ?? 15_000);

  subscriber.on("message", onMessage);
  try {
    await subscriber.subscribe(params.channel);
    if (!closed && params.checkTerminalAfterSubscribe) {
      const terminalAfterSub = await params.checkTerminalAfterSubscribe();
      if (terminalAfterSub && !closed) {
        params.reply.raw.write(formatSseFrame(terminalAfterSub.event, terminalAfterSub.data));
        await cleanup(true);
      }
    }
  } catch (error) {
    params.reply.raw.write(
      formatSseFrame("error", {
        message: error instanceof Error ? error.message : "Failed to subscribe to progress events",
      }),
    );
    await cleanup(true);
  }
}
