import { Pool } from "pg";
import { pool } from "../db/src/index";

export interface CalendarEvent {
  id: string;
  user_id: string;
  connection_id?: string;
  title: string;
  description?: string;
  start_time: Date;
  end_time: Date;
  location?: string;
  status: string;
  created_at: Date;
  updated_at: Date;
}

export interface Reminder {
  id: string;
  user_id: string;
  title: string;
  reminder_time: Date;
  completed: boolean;
  created_at: Date;
  updated_at: Date;
}

export class CalendarService {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async createEvent(userId: string, input: Partial<CalendarEvent> & { title: string; start_time: Date; end_time: Date }): Promise<CalendarEvent> {
    const result = await this.pool.query(
      `INSERT INTO calendar_events (user_id, connection_id, title, description, start_time, end_time, location, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [userId, input.connection_id || null, input.title, input.description || null, input.start_time, input.end_time, input.location || null, input.status || "confirmed"]
    );
    return result.rows[0];
  }

  async getEvents(userId: string, start?: Date, end?: Date): Promise<CalendarEvent[]> {
    let query = `SELECT * FROM calendar_events WHERE user_id = $1`;
    const values: any[] = [userId];
    let idx = 2;
    if (start) {
      query += ` AND start_time >= $${idx}`;
      values.push(start);
      idx++;
    }
    if (end) {
      query += ` AND end_time <= $${idx}`;
      values.push(end);
      idx++;
    }
    query += ` ORDER BY start_time ASC`;
    const result = await this.pool.query(query, values);
    return result.rows;
  }

  async getEventById(id: string, userId: string): Promise<CalendarEvent | null> {
    const result = await this.pool.query(`SELECT * FROM calendar_events WHERE id = $1 AND user_id = $2`, [id, userId]);
    return result.rows[0] || null;
  }

  async updateEvent(id: string, userId: string, input: Partial<CalendarEvent>): Promise<CalendarEvent | null> {
    const fields: string[] = [];
    const values: any[] = [userId];
    let idx = 2;
    if (input.title !== undefined) { fields.push(`title = $${idx}`); values.push(input.title); idx++; }
    if (input.description !== undefined) { fields.push(`description = $${idx}`); values.push(input.description); idx++; }
    if (input.start_time !== undefined) { fields.push(`start_time = $${idx}`); values.push(input.start_time); idx++; }
    if (input.end_time !== undefined) { fields.push(`end_time = $${idx}`); values.push(input.end_time); idx++; }
    if (input.location !== undefined) { fields.push(`location = $${idx}`); values.push(input.location); idx++; }
    if (input.status !== undefined) { fields.push(`status = $${idx}`); values.push(input.status); idx++; }
    if (fields.length === 0) return null;
    values.push(id);
    const result = await this.pool.query(`UPDATE calendar_events SET ${fields.join(", ")}, updated_at = NOW() WHERE user_id = $1 AND id = $${idx} RETURNING *`, values);
    return result.rows[0] || null;
  }

  async deleteEvent(id: string, userId: string): Promise<boolean> {
    const result = await this.pool.query(`DELETE FROM calendar_events WHERE id = $1 AND user_id = $2`, [id, userId]);
    return (result.rowCount || 0) > 0;
  }

  async checkConflict(userId: string, start: Date, end: Date, excludeId?: string): Promise<CalendarEvent[]> {
    let query = `SELECT * FROM calendar_events WHERE user_id = $1 AND status != 'cancelled' AND start_time < $2 AND end_time > $3`;
    const values: any[] = [userId, end, start];
    if (excludeId) {
      query += ` AND id != $4`;
      values.push(excludeId);
    }
    const result = await this.pool.query(query, values);
    return result.rows;
  }

  async createReminder(userId: string, input: Partial<Reminder> & { title: string; reminder_time: Date }): Promise<Reminder> {
    const result = await this.pool.query(
      `INSERT INTO reminders (user_id, title, reminder_time, completed) VALUES ($1, $2, $3, $4) RETURNING *`,
      [userId, input.title, input.reminder_time, input.completed || false]
    );
    return result.rows[0];
  }

  async getReminders(userId: string, completed?: boolean): Promise<Reminder[]> {
    let query = `SELECT * FROM reminders WHERE user_id = $1`;
    const values: any[] = [userId];
    if (completed !== undefined) {
      query += ` AND completed = $2`;
      values.push(completed);
    }
    query += ` ORDER BY reminder_time ASC`;
    const result = await this.pool.query(query, values);
    return result.rows;
  }

  async updateReminder(id: string, userId: string, input: Partial<Reminder>): Promise<Reminder | null> {
    const fields: string[] = [];
    const values: any[] = [userId];
    let idx = 2;
    if (input.title !== undefined) { fields.push(`title = $${idx}`); values.push(input.title); idx++; }
    if (input.reminder_time !== undefined) { fields.push(`reminder_time = $${idx}`); values.push(input.reminder_time); idx++; }
    if (input.completed !== undefined) { fields.push(`completed = $${idx}`); values.push(input.completed); idx++; }
    if (fields.length === 0) return null;
    values.push(id);
    const result = await this.pool.query(`UPDATE reminders SET ${fields.join(", ")}, updated_at = NOW() WHERE user_id = $1 AND id = $${idx} RETURNING *`, values);
    return result.rows[0] || null;
  }

  async deleteReminder(id: string, userId: string): Promise<boolean> {
    const result = await this.pool.query(`DELETE FROM reminders WHERE id = $1 AND user_id = $2`, [id, userId]);
    return (result.rowCount || 0) > 0;
  }
}

export const calendarService = new CalendarService(pool);
