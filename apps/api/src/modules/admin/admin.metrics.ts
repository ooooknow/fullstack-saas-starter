import type {
  AdminMetricsDailyPoint,
  AdminMetricsEventDefinition,
  AdminMetricsQuery,
  AdminMetricsResponse,
} from "@app/contract";
import { and, count, countDistinct, gte, inArray, lt, ne, sql } from "drizzle-orm";
import type { AppDatabase } from "../../db/client.js";
import { userEvents, users } from "../../db/schema.js";

/** 默认核心指标：产品可通过构造参数追加领域事件定义 */
export const DEFAULT_METRIC_EVENT_DEFINITIONS: AdminMetricsEventDefinition[] = [
  { key: "LOGIN", labelKey: "adminMetrics.logins" },
];

const DAY_MS = 86_400_000;

export interface RetentionCohortUser {
  id: string;
  createdAt: Date;
}

export interface RetentionEventRow {
  userId: string | null;
  createdAt: Date;
}

export interface RetentionComputation {
  retention: { d1: number; d7: number; d30: number };
  bases: { d1: number; d7: number; d30: number };
}

/**
 * Dn 留存：用户在 [注册后第 N 天, 第 N+1 天) 窗口内是否有事件。
 * 仅统计窗口已完整结束的用户，避免把“尚未到达观察期”的用户计入分母。
 */
export function computeRetention(
  users: readonly RetentionCohortUser[],
  events: readonly RetentionEventRow[],
  to: Date,
): RetentionComputation {
  const eventsByUser = new Map<string, number[]>();
  for (const row of events) {
    if (!row.userId) continue;
    const list = eventsByUser.get(row.userId) ?? [];
    list.push(row.createdAt.getTime());
    eventsByUser.set(row.userId, list);
  }

  const retention = { d1: 0, d7: 0, d30: 0 };
  const bases = { d1: 0, d7: 0, d30: 0 };
  for (const user of users) {
    const times = eventsByUser.get(user.id) ?? [];
    for (const [key, daysAfter] of [
      ["d1", 1],
      ["d7", 7],
      ["d30", 30],
    ] as const) {
      const windowStart = user.createdAt.getTime() + daysAfter * DAY_MS;
      const windowEnd = windowStart + DAY_MS;
      if (windowEnd > to.getTime()) continue;
      bases[key] += 1;
      if (times.some((time) => time >= windowStart && time < windowEnd)) retention[key] += 1;
    }
  }
  return { retention, bases };
}

function dateKey(value: Date | string): string {
  return value instanceof Date ? value.toISOString().slice(0, 10) : value.slice(0, 10);
}

function emptyPoint(date: string): AdminMetricsDailyPoint {
  return { date, newUsers: 0, activeUsers: 0, events: {} };
}

function percent(value: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((value / total) * 1000) / 10;
}

export function buildMetricsCsv(metrics: AdminMetricsResponse): string {
  const eventKeys = metrics.eventDefinitions.map((definition) => definition.key);
  const header = ["date", "newUsers", "activeUsers", ...eventKeys];
  const lines = [header.join(",")];
  for (const point of metrics.daily) {
    lines.push(
      [
        point.date,
        point.newUsers,
        point.activeUsers,
        ...eventKeys.map((key) => point.events[key] ?? 0),
      ].join(","),
    );
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export class AdminMetricsService {
  constructor(
    private readonly db: AppDatabase,
    private readonly eventDefinitions: AdminMetricsEventDefinition[] = DEFAULT_METRIC_EVENT_DEFINITIONS,
  ) {}

  async getMetrics(query: AdminMetricsQuery): Promise<AdminMetricsResponse> {
    const days = query.days;
    const to = new Date();
    const from = new Date(
      Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate() - (days - 1)),
    );

    const dates: string[] = [];
    for (let i = 0; i < days; i += 1) {
      const d = new Date(from.getTime() + i * 86_400_000);
      dates.push(dateKey(d));
    }
    const points = new Map(dates.map((date) => [date, emptyPoint(date)]));

    const userDay = sql<string>`to_char(date_trunc('day', ${users.createdAt} AT TIME ZONE 'UTC'), 'YYYY-MM-DD')`;
    const eventDay = sql<string>`to_char(date_trunc('day', ${userEvents.createdAt} AT TIME ZONE 'UTC'), 'YYYY-MM-DD')`;

    const [newUserRows, eventRows, activeRows, registeredUsers, activeUserTotalRows] =
      await Promise.all([
        this.db
          .select({ day: userDay, total: count() })
          .from(users)
          .where(
            and(gte(users.createdAt, from), lt(users.createdAt, to), ne(users.status, "DELETED")),
          )
          .groupBy(userDay),
        this.db
          .select({ day: eventDay, type: userEvents.type, total: count() })
          .from(userEvents)
          .where(and(gte(userEvents.createdAt, from), lt(userEvents.createdAt, to)))
          .groupBy(eventDay, userEvents.type),
        this.db
          .select({ day: eventDay, active: countDistinct(userEvents.userId) })
          .from(userEvents)
          .where(and(gte(userEvents.createdAt, from), lt(userEvents.createdAt, to)))
          .groupBy(eventDay),
        this.db
          .select({ id: users.id, createdAt: users.createdAt })
          .from(users)
          .where(
            and(gte(users.createdAt, from), lt(users.createdAt, to), ne(users.status, "DELETED")),
          ),
        this.db
          .select({ total: countDistinct(userEvents.userId) })
          .from(userEvents)
          .where(and(gte(userEvents.createdAt, from), lt(userEvents.createdAt, to))),
      ]);

    let newUsersTotal = 0;
    for (const row of newUserRows) {
      const point = points.get(dateKey(row.day));
      if (point) {
        point.newUsers = Number(row.total);
        newUsersTotal += Number(row.total);
      }
    }
    for (const row of eventRows) {
      const point = points.get(dateKey(row.day));
      if (point) point.events[row.type] = Number(row.total);
    }
    for (const row of activeRows) {
      const point = points.get(dateKey(row.day));
      if (point) point.activeUsers = Number(row.active);
    }

    const ids = registeredUsers.map((user) => user.id);
    const eventRowsForRetention = ids.length
      ? await this.db
          .select({ userId: userEvents.userId, createdAt: userEvents.createdAt })
          .from(userEvents)
          .where(
            and(
              inArray(userEvents.userId, ids),
              gte(userEvents.createdAt, from),
              lt(userEvents.createdAt, to),
            ),
          )
      : [];
    const { retention, bases } = computeRetention(registeredUsers, eventRowsForRetention, to);
    const activeUsersTotal = Number(activeUserTotalRows[0]?.total ?? 0);
    const eventsTotal = eventRows.reduce((sum, row) => sum + Number(row.total), 0);

    return {
      range: { from: from.toISOString(), to: to.toISOString(), days },
      totals: { newUsers: newUsersTotal, activeUsers: activeUsersTotal, events: eventsTotal },
      daily: dates.map((date) => points.get(date) as AdminMetricsDailyPoint),
      eventDefinitions: this.eventDefinitions,
      retention: {
        d1: percent(retention.d1, bases.d1),
        d7: percent(retention.d7, bases.d7),
        d30: percent(retention.d30, bases.d30),
      },
    };
  }

  async exportCsv(query: AdminMetricsQuery): Promise<{ filename: string; body: string }> {
    const metrics = await this.getMetrics(query);
    return {
      filename: `admin-metrics-${metrics.range.days}d.csv`,
      body: buildMetricsCsv(metrics),
    };
  }
}
