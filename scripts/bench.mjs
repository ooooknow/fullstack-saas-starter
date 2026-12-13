#!/usr/bin/env node
/**
 * Full-Stack SaaS Starter 轻量 HTTP 压测模板（零外部依赖，Node 22 原生 fetch）
 *
 * 用法：
 *   node scripts/bench.mjs --url http://127.0.0.1:4100/api/v1/health --duration 10 --concurrency 50
 */

const argv = process.argv.slice(2);
function flag(name, fallback) {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
}

const CONCURRENCY = Number(flag("concurrency", 50));
const DURATION = Number(flag("duration", 10));
const TARGET_URL = flag("url", "http://127.0.0.1:4100/api/v1/health");

const percentile = (sorted, p) =>
  sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];

async function benchHttp() {
  const latencies = [];
  const statuses = new Map();
  const deadline = performance.now() + DURATION * 1000;

  async function worker() {
    while (performance.now() < deadline) {
      const started = performance.now();
      try {
        const res = await fetch(TARGET_URL, { headers: { accept: "application/json" } });
        await res.arrayBuffer();
        statuses.set(res.status, (statuses.get(res.status) ?? 0) + 1);
      } catch {
        statuses.set("ERR", (statuses.get("ERR") ?? 0) + 1);
      }
      latencies.push(performance.now() - started);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(10, CONCURRENCY) }, () => fetch(TARGET_URL).catch(() => {})),
  );
  const t0 = performance.now();
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  const elapsed = (performance.now() - t0) / 1000;
  latencies.sort((a, b) => a - b);

  const total = latencies.length;
  return {
    target: TARGET_URL,
    concurrency: CONCURRENCY,
    durationSeconds: Number(elapsed.toFixed(2)),
    requests: total,
    rps: Number((total / elapsed).toFixed(1)),
    p50ms: Number(percentile(latencies, 50).toFixed(2)),
    p95ms: Number(percentile(latencies, 95).toFixed(2)),
    p99ms: Number(percentile(latencies, 99).toFixed(2)),
    statuses: Object.fromEntries([...statuses.entries()].sort()),
  };
}

console.log(JSON.stringify(await benchHttp(), null, 2));
