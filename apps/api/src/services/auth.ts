import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { pool } from "../config/database.js";
import { config } from "../config/index.js";

const SALT_ROUNDS = 12;
const TOKEN_EXPIRY = "7d";

export interface JwtPayload {
  userId: number;
  email: string;
  plan: string;
}

export async function registerUser(email: string, password: string) {
  // Check if user already exists
  const existing = await pool.query(
    "SELECT id FROM users WHERE LOWER(email) = LOWER($1)",
    [email],
  );
  if (existing.rows.length > 0) {
    return { error: "Email already registered" };
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const result = await pool.query(
    `INSERT INTO users (email, password_hash, plan)
     VALUES (LOWER($1), $2, 'free')
     RETURNING id, email, plan, created_at`,
    [email, passwordHash],
  );

  const user = result.rows[0];
  const token = signToken({ userId: user.id, email: user.email, plan: user.plan });

  return {
    user: {
      id: user.id,
      email: user.email,
      plan: user.plan,
      createdAt: user.created_at,
    },
    token,
  };
}

export async function loginUser(email: string, password: string) {
  const result = await pool.query(
    "SELECT id, email, password_hash, plan FROM users WHERE LOWER(email) = LOWER($1)",
    [email],
  );

  if (result.rows.length === 0) {
    return { error: "Invalid email or password" };
  }

  const user = result.rows[0];
  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    return { error: "Invalid email or password" };
  }

  const token = signToken({ userId: user.id, email: user.email, plan: user.plan });

  return {
    user: { id: user.id, email: user.email, plan: user.plan },
    token,
  };
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, config.JWT_SECRET) as JwtPayload;
}

export async function getUserById(userId: number) {
  const result = await pool.query(
    "SELECT id, email, plan, stripe_customer_id, created_at FROM users WHERE id = $1",
    [userId],
  );
  if (result.rows.length === 0) return null;
  const r = result.rows[0];
  return {
    id: r.id,
    email: r.email,
    plan: r.plan,
    stripeCustomerId: r.stripe_customer_id,
    createdAt: r.created_at,
  };
}
