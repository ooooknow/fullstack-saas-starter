import { describe, expect, it } from "vitest";
import type { AppDatabase } from "../../db/client.js";
import { type AdminResourceRepository, AdminResourceService } from "./admin-resource.js";

interface Item {
  id: string;
  name: string;
}

class MemoryRepo implements AdminResourceRepository<Item, { name: string }, { name?: string }> {
  private readonly rows = new Map<string, Item>();

  async list(params: { limit: number; offset: number; search?: string }) {
    const all = [...this.rows.values()].filter((row) =>
      params.search ? row.name.includes(params.search) : true,
    );
    return { items: all.slice(params.offset, params.offset + params.limit), total: all.length };
  }

  async findById(id: string) {
    return this.rows.get(id) ?? null;
  }

  async create(input: { name: string }) {
    const item = { id: `item_${this.rows.size + 1}`, name: input.name };
    this.rows.set(item.id, item);
    return item;
  }

  async update(id: string, input: { name?: string }) {
    const current = this.rows.get(id);
    if (!current) return null;
    const next = { ...current, ...input };
    this.rows.set(id, next);
    return next;
  }

  async remove(id: string) {
    return this.rows.delete(id);
  }
}

describe("AdminResourceService", () => {
  it("supports list/get/create/update/delete and writes audit records", async () => {
    const audits: unknown[] = [];
    const db = {
      insert: () => ({
        values: async (value: unknown) => {
          audits.push(value);
        },
      }),
    } as unknown as AppDatabase;
    const service = new AdminResourceService<Item, { name: string }, { name?: string }>({
      db,
      repository: new MemoryRepo(),
      resource: "widget",
      getActorEmail: async () => "admin@example.com",
    });
    const audit = { actorId: "admin", requestId: "req", ip: "127.0.0.1", userAgent: "test" };

    const created = await service.create("admin", { name: "Alpha" }, audit);
    expect((await service.get(created.id)).name).toBe("Alpha");
    expect((await service.list({ page: 1, pageSize: 10 })).items).toHaveLength(1);
    expect((await service.update("admin", created.id, { name: "Beta" }, audit)).name).toBe("Beta");
    await service.remove("admin", created.id, audit);
    expect(audits).toHaveLength(3);
  });
});
