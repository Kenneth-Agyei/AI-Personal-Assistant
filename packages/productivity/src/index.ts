import { Pool } from "pg";
import { pool } from "../db/src/index";

export interface Task {
  id: string;
  user_id: string;
  title: string;
  description?: string;
  priority: string;
  status: string;
  deadline?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface Goal {
  id: string;
  user_id: string;
  title: string;
  description?: string;
  target_date?: Date;
  status: string;
  progress: number;
  created_at: Date;
  updated_at: Date;
}

export interface Habit {
  id: string;
  user_id: string;
  title: string;
  frequency: string;
  streak: number;
  last_completed?: Date;
  created_at: Date;
  updated_at: Date;
}

export class ProductivityService {
  private pool: Pool;

  constructor(pool: Pool) {
    this.pool = pool;
  }

  async createTask(userId: string, input: Partial<Task> & { title: string }): Promise<Task> {
    const result = await this.pool.query(
      `INSERT INTO tasks (user_id, title, description, priority, status, deadline) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [userId, input.title, input.description || null, input.priority || "medium", input.status || "pending", input.deadline || null]
    );
    return result.rows[0];
  }

  async getTasks(userId: string, status?: string): Promise<Task[]> {
    let query = `SELECT * FROM tasks WHERE user_id = $1`;
    const values: any[] = [userId];
    if (status) {
      query += ` AND status = $2`;
      values.push(status);
    }
    query += ` ORDER BY created_at DESC`;
    const result = await this.pool.query(query, values);
    return result.rows;
  }

  async updateTask(id: string, userId: string, input: Partial<Task>): Promise<Task | null> {
    const fields: string[] = [];
    const values: any[] = [userId];
    let idx = 2;
    if (input.title !== undefined) { fields.push(`title = $${idx}`); values.push(input.title); idx++; }
    if (input.description !== undefined) { fields.push(`description = $${idx}`); values.push(input.description); idx++; }
    if (input.priority !== undefined) { fields.push(`priority = $${idx}`); values.push(input.priority); idx++; }
    if (input.status !== undefined) { fields.push(`status = $${idx}`); values.push(input.status); idx++; }
    if (input.deadline !== undefined) { fields.push(`deadline = $${idx}`); values.push(input.deadline); idx++; }
    if (fields.length === 0) return null;
    values.push(id);
    const result = await this.pool.query(`UPDATE tasks SET ${fields.join(", ")}, updated_at = NOW() WHERE user_id = $1 AND id = $${idx} RETURNING *`, values);
    return result.rows[0] || null;
  }

  async deleteTask(id: string, userId: string): Promise<boolean> {
    const result = await this.pool.query(`DELETE FROM tasks WHERE id = $1 AND user_id = $2`, [id, userId]);
    return (result.rowCount || 0) > 0;
  }

  async createGoal(userId: string, input: Partial<Goal> & { title: string }): Promise<Goal> {
    const result = await this.pool.query(
      `INSERT INTO goals (user_id, title, description, target_date, status, progress) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [userId, input.title, input.description || null, input.target_date || null, input.status || "active", input.progress || 0]
    );
    return result.rows[0];
  }

  async getGoals(userId: string): Promise<Goal[]> {
    const result = await this.pool.query(`SELECT * FROM goals WHERE user_id = $1 ORDER BY created_at DESC`, [userId]);
    return result.rows;
  }

  async updateGoal(id: string, userId: string, input: Partial<Goal>): Promise<Goal | null> {
    const fields: string[] = [];
    const values: any[] = [userId];
    let idx = 2;
    if (input.title !== undefined) { fields.push(`title = $${idx}`); values.push(input.title); idx++; }
    if (input.description !== undefined) { fields.push(`description = $${idx}`); values.push(input.description); idx++; }
    if (input.target_date !== undefined) { fields.push(`target_date = $${idx}`); values.push(input.target_date); idx++; }
    if (input.status !== undefined) { fields.push(`status = $${idx}`); values.push(input.status); idx++; }
    if (input.progress !== undefined) { fields.push(`progress = $${idx}`); values.push(input.progress); idx++; }
    if (fields.length === 0) return null;
    values.push(id);
    const result = await this.pool.query(`UPDATE goals SET ${fields.join(", ")}, updated_at = NOW() WHERE user_id = $1 AND id = $${idx} RETURNING *`, values);
    return result.rows[0] || null;
  }

  async deleteGoal(id: string, userId: string): Promise<boolean> {
    const result = await this.pool.query(`DELETE FROM goals WHERE id = $1 AND user_id = $2`, [id, userId]);
    return (result.rowCount || 0) > 0;
  }

  async createHabit(userId: string, input: Partial<Habit> & { title: string }): Promise<Habit> {
    const result = await this.pool.query(
      `INSERT INTO habits (user_id, title, frequency, streak, last_completed) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [userId, input.title, input.frequency || "daily", input.streak || 0, input.last_completed || null]
    );
    return result.rows[0];
  }

  async getHabits(userId: string): Promise<Habit[]> {
    const result = await this.pool.query(`SELECT * FROM habits WHERE user_id = $1 ORDER BY created_at DESC`, [userId]);
    return result.rows;
  }

  async updateHabit(id: string, userId: string, input: Partial<Habit>): Promise<Habit | null> {
    const fields: string[] = [];
    const values: any[] = [userId];
    let idx = 2;
    if (input.title !== undefined) { fields.push(`title = $${idx}`); values.push(input.title); idx++; }
    if (input.frequency !== undefined) { fields.push(`frequency = $${idx}`); values.push(input.frequency); idx++; }
    if (input.streak !== undefined) { fields.push(`streak = $${idx}`); values.push(input.streak); idx++; }
    if (input.last_completed !== undefined) { fields.push(`last_completed = $${idx}`); values.push(input.last_completed); idx++; }
    if (fields.length === 0) return null;
    values.push(id);
    const result = await this.pool.query(`UPDATE habits SET ${fields.join(", ")}, updated_at = NOW() WHERE user_id = $1 AND id = $${idx} RETURNING *`, values);
    return result.rows[0] || null;
  }

  async deleteHabit(id: string, userId: string): Promise<boolean> {
    const result = await this.pool.query(`DELETE FROM habits WHERE id = $1 AND user_id = $2`, [id, userId]);
    return (result.rowCount || 0) > 0;
  }
}

export const productivityService = new ProductivityService(pool);
