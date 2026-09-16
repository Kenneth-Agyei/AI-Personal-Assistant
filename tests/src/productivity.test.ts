import { ProductivityService } from "../../packages/productivity/src/index";
import { pool } from "../../packages/db/src/index";

describe("Productivity Service", () => {
  let service: ProductivityService;

  beforeAll(async () => {
    service = new ProductivityService(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("creates and retrieves a task", async () => {
    const task = await service.createTask("user-1", { title: "Test task", priority: "high" });
    expect(task.title).toBe("Test task");
    const tasks = await service.getTasks("user-1");
    expect(tasks.length).toBeGreaterThanOrEqual(1);
  });

  it("updates a task", async () => {
    const task = await service.createTask("user-1", { title: "Update me" });
    const updated = await service.updateTask(task.id, "user-1", { status: "completed" });
    expect(updated!.status).toBe("completed");
  });

  it("deletes a task", async () => {
    const task = await service.createTask("user-1", { title: "Delete me" });
    const deleted = await service.deleteTask(task.id, "user-1");
    expect(deleted).toBe(true);
  });

  it("creates and retrieves a goal", async () => {
    const goal = await service.createGoal("user-1", { title: "Learn TypeScript" });
    expect(goal.title).toBe("Learn TypeScript");
    const goals = await service.getGoals("user-1");
    expect(goals.length).toBeGreaterThanOrEqual(1);
  });

  it("updates a goal", async () => {
    const goal = await service.createGoal("user-1", { title: "Progress" });
    const updated = await service.updateGoal(goal.id, "user-1", { progress: 0.5 });
    expect(updated!.progress).toBe(0.5);
  });

  it("deletes a goal", async () => {
    const goal = await service.createGoal("user-1", { title: "Remove" });
    expect(await service.deleteGoal(goal.id, "user-1")).toBe(true);
  });

  it("creates and retrieves a habit", async () => {
    const habit = await service.createHabit("user-1", { title: "Read daily", frequency: "daily" });
    expect(habit.title).toBe("Read daily");
    const habits = await service.getHabits("user-1");
    expect(habits.length).toBeGreaterThanOrEqual(1);
  });

  it("updates a habit", async () => {
    const habit = await service.createHabit("user-1", { title: "Exercise" });
    const updated = await service.updateHabit(habit.id, "user-1", { streak: 3 });
    expect(updated!.streak).toBe(3);
  });

  it("deletes a habit", async () => {
    const habit = await service.createHabit("user-1", { title: "Meditate" });
    expect(await service.deleteHabit(habit.id, "user-1")).toBe(true);
  });
});
