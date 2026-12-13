import { EventEmitter } from "node:events";
import Fastify from "fastify";
import { describe, expect, it } from "vitest";
import { formatSseFrame, type PubSubSubscriberLike, streamRedisChannelAsSse } from "./sse.js";

class FakeSubscriber extends EventEmitter implements PubSubSubscriberLike {
  subscribed: string[] = [];
  unsubscribed: string[] = [];
  quitCount = 0;

  async subscribe(channel: string) {
    this.subscribed.push(channel);
  }

  async unsubscribe(channel: string) {
    this.unsubscribed.push(channel);
  }

  async quit() {
    this.quitCount += 1;
  }
}

describe("B2.2 Starter SSE responder", () => {
  it("short-circuits terminal events without subscribing and cleans up live subscribers", async () => {
    expect(formatSseFrame("done", { ok: true })).toBe('event: done\ndata: {"ok":true}\n\n');

    const app = Fastify();
    const subscriber = new FakeSubscriber();

    app.get("/sse-live", async (request, reply) => {
      await streamRedisChannelAsSse({
        request,
        reply,
        channel: "starter:job:1",
        allowedOrigins: ["http://localhost:3100"],
        createSubscriber: () => subscriber,
        heartbeatMs: 60_000,
      });

      setTimeout(() => {
        subscriber.emit(
          "message",
          "starter:job:1",
          JSON.stringify({ event: "done", progress: 100, terminal: true }),
        );
      }, 10);
    });

    const res = await app.inject({
      method: "GET",
      url: "/sse-live",
      headers: { origin: "http://localhost:3100" },
    });
    expect(res.statusCode).toBe(200);
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:3100");
    expect(res.body).toContain('"progress":100');
    expect(subscriber.unsubscribed).toEqual(["starter:job:1"]);
    expect(subscriber.quitCount).toBe(1);

    await app.close();
  });

  it("closes cleanly when resource reaches terminal state during subscribe race window", async () => {
    const app = Fastify();
    const subscriber = new FakeSubscriber();

    app.get("/sse-race", async (request, reply) => {
      await streamRedisChannelAsSse({
        request,
        reply,
        channel: "starter:job:race",
        allowedOrigins: ["http://localhost:3100"],
        createSubscriber: () => subscriber,
        heartbeatMs: 60_000,
        initialEvent: { event: "progress", data: { status: "PROCESSING", progress: 25 } },
        checkTerminalAfterSubscribe: async () => ({
          event: "done",
          data: { status: "READY", progress: 100, terminal: true },
        }),
      });
    });

    const res = await app.inject({ method: "GET", url: "/sse-race" });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('"progress":25');
    expect(res.body).toContain("event: done");
    expect(res.body).toContain('"status":"READY"');
    expect(subscriber.unsubscribed).toEqual(["starter:job:race"]);
    expect(subscriber.quitCount).toBe(1);

    await app.close();
  });
});
