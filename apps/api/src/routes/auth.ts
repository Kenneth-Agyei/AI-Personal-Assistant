import { Router } from "express";
import { hashPassword, verifyPassword, generateAccessToken } from "@ai-personal-assistant/auth";
import { pool } from "@ai-personal-assistant/db";

const router = Router();

router.post("/register", async (req, res): Promise<void> => {
  const { email, password, name } = req.body ?? {};
  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required", code: "VALIDATION_ERROR" });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: "Password must be at least 8 characters", code: "VALIDATION_ERROR" });
    return;
  }
  try {
    const existing = await pool.query("SELECT id FROM users WHERE email = $1", [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      res.status(409).json({ error: "Email already registered", code: "EMAIL_TAKEN" });
      return;
    }
    const passwordHash = await hashPassword(password);
    const result = await pool.query(
      "INSERT INTO users (email, password_hash, name) VALUES ($1, $2, $3) RETURNING id, email, name",
      [email.toLowerCase(), passwordHash, name ?? null]
    );
    const user = result.rows[0];
    const token = generateAccessToken(user.id);
    res.status(201).json({ user, token });
  } catch {
    res.status(500).json({ error: "Registration failed", code: "REGISTRATION_ERROR" });
  }
});

router.post("/login", async (req, res): Promise<void> => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required", code: "VALIDATION_ERROR" });
    return;
  }
  try {
    const result = await pool.query(
      "SELECT id, email, password_hash, name FROM users WHERE email = $1",
      [email.toLowerCase()]
    );
    if (result.rows.length === 0) {
      res.status(401).json({ error: "Invalid credentials", code: "INVALID_CREDENTIALS" });
      return;
    }
    const user = result.rows[0];
    const valid = await verifyPassword(password, user.password_hash);
    if (!valid) {
      res.status(401).json({ error: "Invalid credentials", code: "INVALID_CREDENTIALS" });
      return;
    }
    const token = generateAccessToken(user.id);
    res.json({ user: { id: user.id, email: user.email, name: user.name }, token });
  } catch {
    res.status(500).json({ error: "Login failed", code: "LOGIN_ERROR" });
  }
});

export { router as authRoutes };
