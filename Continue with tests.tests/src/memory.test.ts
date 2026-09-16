import { MemoryService } from "../../packages/memory/src/index";
import { pool } from "../../packages/db/src/index";

describe("Memory Service", () => {
  let service: MemoryService;

  beforeAll(async () => {
    service = new MemoryService(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("creates and retrieves a memory", async () => {
    const mem = await service.createMemory("user-1", { category: "fact", content: "Test memory", confidence: 0.9 });
    expect(mem.content).toBe("Test memory");
    expect(mem.user_id).toBe("user-1");

    const fetched = await service.getMemoryById(mem.id, "user-1");
    expect(fetched).not.toBeNull();
    expect(fetched!.content).toBe("Test memory");
  });

  it("searches memories", async () => {
    await service.createMemory("user-1", { category: "fact", content: "Searchable content" });
    const results = await service.searchMemories("user-1", "Searchable", 10);
    expect(results.length).toBeGreaterThanOrEqual(1);
  });

  it("updates memory", async () => {
    const mem = await service.createMemory("user-1", { content: "Old" });
    const updated = await service.updateMemory(mem.id, "user-1", { content: "New" });
    expect(updated!.content).toBe("New");
  });

  it("corrects memory", async () => {
    const mem = await service.createMemory("user-1", { content: "Wrong" });
    const corrected = await service.correctMemory(mem.id, "user-1", "Right");
    expect(corrected!.content).toBe("Right");
    expect(corrected!.confidence).toBe(1.0);
  });

  it("deletes memory", async () => {
    const mem = await service.createMemory("user-1", { content: "To delete" });
    const deleted = await service.deleteMemory(mem.id, "user-1");
    expect(deleted).toBe(true);
    const fetched = await service.getMemoryById(mem.id, "user-1");
    expect(fetched).toBeNull();
  });

  it("detects duplicates", async () => {
    await service.createMemory("user-1", { content: "Dup" });
    const dup = await service.detectDuplicate("user-1", "Dup");
    expect(dup).not.toBeNull();
  });

  it("respects user isolation", async () => {
    await service.createMemory("user-aContinue with MASTER_CONTEXT update.", { content: "Private A" });
    const other = await service.getMemoryById((await service.createMemory("user-b", { content: "Private B" })).id, "user-a");
    expect(other).toBeNull();
  });
});
