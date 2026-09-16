import { CalendarService } from "../../packages/calendar/src/index";
import { pool } from "../../packages/db/src/index";

describe("Calendar Service", () => {
  let service: CalendarService;

  beforeAll(async () => {
    service = new CalendarService(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it("creates and retrieves an event", async () => {
    const event = await service.createEvent("user-1", {
      title: "Meeting",
      start_time: new Date("2025-06-01T10:00:00Z"),
      end_time: new Date("2025-06-01T11:00:00Z"),
    });
    expect(event.title).toBe("Meeting");
    const events = await service.getEvents("user-1");
    expect(events.length).toBeGreaterThanOrEqual(1);
  });

  it("checks conflicts", async () => {
    await service.createEvent("user-1", {
      title: "Meeting A",
      start_time: new Date("2025-06-01T10:00:00Z"),
      end_time: new Date("2025-06-01T11:00:00Z"),
    });
    const conflicts = await service.checkConflict("user-1", new Date("2025-06-01T10:30:00Z"), new Date("2025-06-01T11:30:00Z"));
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
  });

  it("creates and updates a reminder", async () => {
    const reminder = await service.createReminder("user-1", {
      title: "Call doctor",
      reminder_time: new Date("2025-06-01T09:00:00Z"),
    });
    expect(reminder.title).toBe("Call doctor");
    const updated = await service.updateReminder(reminder.id, "user-1", { completed: true });
    expect(updated!.completed).toBe(true);
  });

  it("deletes an event", async () => {
    const event = await service.createEvent("user-1", {
      title: "Delete me",
      start_time: new Date("2025-06-02T10:00:00Z"),
      end_time: new Date("2025-06-02T11:00:00Z"),
    });
    expect(await service.deleteEvent(event.id, "user-1")).toBe(true);
  });
});
