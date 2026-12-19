import { describe, expect, it } from "vitest";
import { ApiMetrics } from "./metrics.js";

describe("ApiMetrics", () => {
  it("renders HTTP, DB pool and queue gauges", async () => {
    const metrics = new ApiMetrics();
    metrics.observeRequest("GET", "/api/v1/health", 200, 12);
    metrics.setDbPool({ total: 2, idle: 1, waiting: 0 });
    metrics.setQueueJobs("demo", { waiting: 1, failed: 0 });

    const text = await metrics.render();
    expect(text).toContain("app_http_requests_total");
    expect(text).toContain("app_http_request_duration_seconds");
    expect(text).toContain("app_db_pool_connections");
    expect(text).toContain("app_queue_jobs");
  });
});
