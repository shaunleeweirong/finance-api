import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock database module before any imports
vi.mock("../../src/config/database.js", () => ({
  pool: {
    query: vi.fn(),
  },
}));

vi.mock("../../src/config/redis.js", () => ({
  redis: {
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue("OK"),
    keys: vi.fn().mockResolvedValue([]),
    del: vi.fn().mockResolvedValue(0),
    on: vi.fn(),
  },
}));

vi.mock("../../src/config/index.js", () => ({
  config: { JWT_SECRET: "test-secret-key-for-testing" },
}));

import {
  registerUser,
  loginUser,
  signToken,
  verifyToken,
  getUserById,
} from "../../src/services/auth.js";
import { pool } from "../../src/config/database.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

const mockPool = pool as any;

// ---------------------------------------------------------------------------
// registerUser
// ---------------------------------------------------------------------------
describe("registerUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers a new user and returns user + token", async () => {
    // First query: check existing user — none found
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    // Second query: insert user
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          email: "test@example.com",
          plan: "free",
          created_at: "2025-01-01T00:00:00Z",
        },
      ],
    });

    const result = await registerUser("test@example.com", "securepassword123");

    expect(result).not.toHaveProperty("error");
    expect(result).toHaveProperty("user");
    expect(result).toHaveProperty("token");

    const { user, token } = result as any;
    expect(user.id).toBe(1);
    expect(user.email).toBe("test@example.com");
    expect(user.plan).toBe("free");
    expect(user.createdAt).toBe("2025-01-01T00:00:00Z");
    expect(typeof token).toBe("string");
  });

  it("returns error when email already exists", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [{ id: 1 }],
    });

    const result = await registerUser("existing@example.com", "securepassword123");

    expect(result).toEqual({ error: "Email already registered" });
    // Should not attempt to insert
    expect(mockPool.query).toHaveBeenCalledTimes(1);
  });

  it("hashes the password before storing", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 2,
          email: "hash@example.com",
          plan: "free",
          created_at: "2025-01-01T00:00:00Z",
        },
      ],
    });

    await registerUser("hash@example.com", "mypassword");

    // Verify the INSERT call includes a hashed password (not plaintext)
    const insertCall = mockPool.query.mock.calls[1];
    const passwordArg = insertCall[1][1]; // second parameter ($2) is the hash
    expect(passwordArg).not.toBe("mypassword");
    expect(typeof passwordArg).toBe("string");
    // bcrypt hashes start with $2b$
    expect(passwordArg).toMatch(/^\$2[aby]\$/);
  });

  it("stores email in lowercase", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 3,
          email: "upper@example.com",
          plan: "free",
          created_at: "2025-01-01T00:00:00Z",
        },
      ],
    });

    await registerUser("UPPER@Example.COM", "securepassword123");

    // Check the SELECT query uses LOWER
    const selectCall = mockPool.query.mock.calls[0];
    expect(selectCall[0]).toContain("LOWER");

    // Check the INSERT query uses LOWER
    const insertCall = mockPool.query.mock.calls[1];
    expect(insertCall[0]).toContain("LOWER");
  });

  it("generates a valid JWT token", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 5,
          email: "jwt@example.com",
          plan: "free",
          created_at: "2025-01-01T00:00:00Z",
        },
      ],
    });

    const result = await registerUser("jwt@example.com", "securepassword123");
    const { token } = result as any;

    const decoded = jwt.verify(token, "test-secret-key-for-testing") as any;
    expect(decoded.userId).toBe(5);
    expect(decoded.email).toBe("jwt@example.com");
    expect(decoded.plan).toBe("free");
  });
});

// ---------------------------------------------------------------------------
// loginUser
// ---------------------------------------------------------------------------
describe("loginUser", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("logs in successfully with correct credentials", async () => {
    const passwordHash = await bcrypt.hash("correctpassword", 10);
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          email: "login@example.com",
          password_hash: passwordHash,
          plan: "pro",
        },
      ],
    });

    const result = await loginUser("login@example.com", "correctpassword");

    expect(result).not.toHaveProperty("error");
    expect(result).toHaveProperty("user");
    expect(result).toHaveProperty("token");

    const { user, token } = result as any;
    expect(user.id).toBe(1);
    expect(user.email).toBe("login@example.com");
    expect(user.plan).toBe("pro");
    expect(typeof token).toBe("string");
  });

  it("returns error for wrong password", async () => {
    const passwordHash = await bcrypt.hash("correctpassword", 10);
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          email: "login@example.com",
          password_hash: passwordHash,
          plan: "free",
        },
      ],
    });

    const result = await loginUser("login@example.com", "wrongpassword");

    expect(result).toEqual({ error: "Invalid email or password" });
  });

  it("returns error for non-existent email", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    const result = await loginUser("nobody@example.com", "anypassword");

    expect(result).toEqual({ error: "Invalid email or password" });
  });

  it("uses case-insensitive email lookup", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    await loginUser("TEST@Example.COM", "anypassword");

    const queryCall = mockPool.query.mock.calls[0];
    expect(queryCall[0]).toContain("LOWER");
  });

  it("does not reveal whether email exists on failure", async () => {
    // Non-existent email
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    const result1 = await loginUser("nobody@example.com", "password");

    // Wrong password
    const passwordHash = await bcrypt.hash("correct", 10);
    mockPool.query.mockResolvedValueOnce({
      rows: [{ id: 1, email: "test@example.com", password_hash: passwordHash, plan: "free" }],
    });
    const result2 = await loginUser("test@example.com", "wrong");

    // Both should return the same generic error message
    expect(result1).toEqual(result2);
    expect(result1).toEqual({ error: "Invalid email or password" });
  });
});

// ---------------------------------------------------------------------------
// signToken / verifyToken
// ---------------------------------------------------------------------------
describe("signToken / verifyToken", () => {
  it("round-trips a JWT payload", () => {
    const payload = { userId: 42, email: "roundtrip@example.com", plan: "pro" };
    const token = signToken(payload);
    const decoded = verifyToken(token);

    expect(decoded.userId).toBe(42);
    expect(decoded.email).toBe("roundtrip@example.com");
    expect(decoded.plan).toBe("pro");
  });

  it("includes expiration in signed token", () => {
    const payload = { userId: 1, email: "exp@example.com", plan: "free" };
    const token = signToken(payload);
    const decoded = jwt.decode(token) as any;

    expect(decoded).toHaveProperty("exp");
    expect(decoded).toHaveProperty("iat");
    // exp should be in the future
    expect(decoded.exp).toBeGreaterThan(decoded.iat);
  });

  it("throws on invalid token", () => {
    expect(() => verifyToken("invalid.token.here")).toThrow();
  });

  it("throws on token signed with wrong secret", () => {
    const token = jwt.sign(
      { userId: 1, email: "a@b.com", plan: "free" },
      "wrong-secret",
    );
    expect(() => verifyToken(token)).toThrow();
  });

  it("throws on expired token", () => {
    const token = jwt.sign(
      { userId: 1, email: "expired@example.com", plan: "free" },
      "test-secret-key-for-testing",
      { expiresIn: "0s" },
    );
    // Token is already expired
    expect(() => verifyToken(token)).toThrow();
  });
});

// ---------------------------------------------------------------------------
// getUserById
// ---------------------------------------------------------------------------
describe("getUserById", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns user when found", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 10,
          email: "found@example.com",
          plan: "pro",
          stripe_customer_id: "cus_abc123",
          created_at: "2025-01-15T12:00:00Z",
        },
      ],
    });

    const user = await getUserById(10);

    expect(user).toEqual({
      id: 10,
      email: "found@example.com",
      plan: "pro",
      stripeCustomerId: "cus_abc123",
      createdAt: "2025-01-15T12:00:00Z",
    });
  });

  it("returns null when user not found", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    const user = await getUserById(999);

    expect(user).toBeNull();
  });

  it("queries with the correct user id parameter", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    await getUserById(42);

    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("WHERE id = $1"),
      [42],
    );
  });

  it("maps snake_case database fields to camelCase", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 7,
          email: "camel@example.com",
          plan: "free",
          stripe_customer_id: null,
          created_at: "2025-06-01T00:00:00Z",
        },
      ],
    });

    const user = await getUserById(7);

    expect(user).toHaveProperty("stripeCustomerId");
    expect(user).toHaveProperty("createdAt");
    expect(user).not.toHaveProperty("stripe_customer_id");
    expect(user).not.toHaveProperty("created_at");
  });
});

// ---------------------------------------------------------------------------
// Route-level validation
// ---------------------------------------------------------------------------
describe("authRoutes route-level validation", () => {
  // We test the service-layer validation logic that routes depend on.
  // Full route integration would require Fastify injection which is
  // handled at a higher level. Here we verify the service functions
  // handle edge cases that routes would encounter.

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registerUser handles empty email by querying (route should validate before calling)", async () => {
    // The route validates before calling registerUser, but the service
    // should not crash if called with empty values
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          email: "",
          plan: "free",
          created_at: "2025-01-01T00:00:00Z",
        },
      ],
    });

    // Service still processes -- route-level validation prevents this
    const result = await registerUser("", "validpassword123");
    expect(result).toHaveProperty("user");
  });

  it("loginUser returns error for empty results gracefully", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    const result = await loginUser("", "");

    expect(result).toEqual({ error: "Invalid email or password" });
  });

  it("registerUser token contains correct plan for new users", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          email: "plan@example.com",
          plan: "free",
          created_at: "2025-01-01T00:00:00Z",
        },
      ],
    });

    const result = await registerUser("plan@example.com", "securepassword123");
    const { token } = result as any;
    const decoded = jwt.verify(token, "test-secret-key-for-testing") as any;

    expect(decoded.plan).toBe("free");
  });

  it("loginUser token contains correct plan from database", async () => {
    const passwordHash = await bcrypt.hash("password123", 10);
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          email: "enterprise@example.com",
          password_hash: passwordHash,
          plan: "enterprise",
        },
      ],
    });

    const result = await loginUser("enterprise@example.com", "password123");
    const { token } = result as any;
    const decoded = jwt.verify(token, "test-secret-key-for-testing") as any;

    expect(decoded.plan).toBe("enterprise");
  });
});
