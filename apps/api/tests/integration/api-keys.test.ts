import { describe, it, expect, vi, beforeEach } from "vitest";
import crypto from "crypto";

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

import { createApiKey, listApiKeys, revokeApiKey } from "../../src/services/api-keys.js";
import { pool } from "../../src/config/database.js";

const mockPool = pool as any;

// ---------------------------------------------------------------------------
// createApiKey
// ---------------------------------------------------------------------------
describe("createApiKey", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("generates key with fda_ prefix", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          key_prefix: "fda_abcd",
          name: "test-key",
          is_active: true,
          created_at: "2025-01-01T00:00:00Z",
        },
      ],
    });

    const result = await createApiKey(1, "test-key");
    expect(result.key).toMatch(/^fda_/);
  });

  it("generates key with 68 characters (fda_ + 64 hex chars)", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          key_prefix: "fda_abcd",
          name: "test-key",
          is_active: true,
          created_at: "2025-01-01T00:00:00Z",
        },
      ],
    });

    const result = await createApiKey(1, "test-key");
    expect(result.key).toHaveLength(68); // "fda_" (4) + 64 hex chars
  });

  it("stores SHA-256 hash of the key, not the raw key", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          key_prefix: "fda_abcd",
          name: "my-key",
          is_active: true,
          created_at: "2025-01-01T00:00:00Z",
        },
      ],
    });

    const result = await createApiKey(42, "my-key");

    const callArgs = mockPool.query.mock.calls[0][1];
    const storedHash = callArgs[1]; // second param is key_hash
    const expectedHash = crypto
      .createHash("sha256")
      .update(result.key)
      .digest("hex");

    expect(storedHash).toBe(expectedHash);
    expect(storedHash).not.toBe(result.key);
    expect(storedHash).toHaveLength(64); // SHA-256 hex length
  });

  it("stores key_prefix as first 8 characters of the raw key", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          key_prefix: "fda_abcd",
          name: "my-key",
          is_active: true,
          created_at: "2025-01-01T00:00:00Z",
        },
      ],
    });

    const result = await createApiKey(1, "my-key");

    const callArgs = mockPool.query.mock.calls[0][1];
    const storedPrefix = callArgs[2]; // third param is key_prefix
    expect(storedPrefix).toBe(result.key.slice(0, 8));
  });

  it("passes userId and name to the INSERT query", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 5,
          key_prefix: "fda_abcd",
          name: "production",
          is_active: true,
          created_at: "2025-06-15T00:00:00Z",
        },
      ],
    });

    await createApiKey(99, "production");

    const callArgs = mockPool.query.mock.calls[0][1];
    expect(callArgs[0]).toBe(99); // user_id
    expect(callArgs[3]).toBe("production"); // name
  });

  it("returns the raw key along with the DB row data", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 7,
          key_prefix: "fda_1234",
          name: "dev-key",
          is_active: true,
          created_at: "2025-03-01T00:00:00Z",
        },
      ],
    });

    const result = await createApiKey(1, "dev-key");

    expect(result.id).toBe(7);
    expect(result.key_prefix).toBe("fda_1234");
    expect(result.name).toBe("dev-key");
    expect(result.is_active).toBe(true);
    expect(result.created_at).toBe("2025-03-01T00:00:00Z");
    expect(result.key).toBeDefined();
    expect(result.key).toMatch(/^fda_/);
  });

  it("executes an INSERT query with RETURNING clause", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          key_prefix: "fda_abcd",
          name: "test",
          is_active: true,
          created_at: "2025-01-01T00:00:00Z",
        },
      ],
    });

    await createApiKey(1, "test");

    const sql = mockPool.query.mock.calls[0][0];
    expect(sql).toContain("INSERT INTO api_keys");
    expect(sql).toContain("RETURNING");
  });
});

// ---------------------------------------------------------------------------
// listApiKeys
// ---------------------------------------------------------------------------
describe("listApiKeys", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns keys for user mapped to camelCase", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          key_prefix: "fda_abcd",
          name: "key-1",
          is_active: true,
          created_at: "2025-01-01T00:00:00Z",
          last_used_at: "2025-01-15T12:00:00Z",
        },
        {
          id: 2,
          key_prefix: "fda_efgh",
          name: "key-2",
          is_active: false,
          created_at: "2025-02-01T00:00:00Z",
          last_used_at: null,
        },
      ],
    });

    const result = await listApiKeys(42);

    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      id: 1,
      keyPrefix: "fda_abcd",
      name: "key-1",
      isActive: true,
      createdAt: "2025-01-01T00:00:00Z",
      lastUsedAt: "2025-01-15T12:00:00Z",
    });
    expect(result[1]).toEqual({
      id: 2,
      keyPrefix: "fda_efgh",
      name: "key-2",
      isActive: false,
      createdAt: "2025-02-01T00:00:00Z",
      lastUsedAt: null,
    });
  });

  it("returns empty array when user has no keys", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    const result = await listApiKeys(999);

    expect(result).toEqual([]);
  });

  it("queries with the correct userId parameter", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    await listApiKeys(77);

    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("WHERE user_id = $1"),
      [77],
    );
  });

  it("orders results by created_at DESC", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    await listApiKeys(1);

    const sql = mockPool.query.mock.calls[0][0];
    expect(sql).toContain("ORDER BY created_at DESC");
  });

  it("does not return key_hash in results", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          key_prefix: "fda_abcd",
          name: "key",
          is_active: true,
          created_at: "2025-01-01T00:00:00Z",
          last_used_at: null,
        },
      ],
    });

    const result = await listApiKeys(1);

    expect(result[0]).not.toHaveProperty("keyHash");
    expect(result[0]).not.toHaveProperty("key_hash");
  });
});

// ---------------------------------------------------------------------------
// revokeApiKey
// ---------------------------------------------------------------------------
describe("revokeApiKey", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns true when key is successfully revoked", async () => {
    mockPool.query.mockResolvedValueOnce({
      rows: [{ id: 5 }],
    });

    const result = await revokeApiKey(1, 5);

    expect(result).toBe(true);
  });

  it("returns false when key does not exist", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    const result = await revokeApiKey(1, 999);

    expect(result).toBe(false);
  });

  it("returns false when key belongs to a different user", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [] });

    const result = await revokeApiKey(2, 5);

    expect(result).toBe(false);
  });

  it("sets is_active to false in the UPDATE query", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [{ id: 3 }] });

    await revokeApiKey(1, 3);

    const sql = mockPool.query.mock.calls[0][0];
    expect(sql).toContain("SET is_active = false");
  });

  it("scopes the update to both keyId and userId", async () => {
    mockPool.query.mockResolvedValueOnce({ rows: [{ id: 10 }] });

    await revokeApiKey(7, 10);

    expect(mockPool.query).toHaveBeenCalledWith(
      expect.stringContaining("WHERE id = $1 AND user_id = $2"),
      [10, 7],
    );
  });
});

// ---------------------------------------------------------------------------
// Route-level: apiKeyRoutes
// ---------------------------------------------------------------------------

// We need to mock the auth service for route tests
vi.mock("../../src/services/auth.js", () => ({
  verifyToken: vi.fn(),
}));

import { verifyToken } from "../../src/services/auth.js";
import Fastify from "fastify";
import { apiKeyRoutes } from "../../src/routes/v1/api-keys.js";

const mockVerifyToken = verifyToken as any;

describe("apiKeyRoutes", () => {
  let app: any;

  beforeEach(async () => {
    vi.clearAllMocks();

    app = Fastify();
    await app.register(apiKeyRoutes);
    await app.ready();
  });

  // -------------------------------------------------------------------------
  // JWT auth enforcement
  // -------------------------------------------------------------------------
  it("returns 401 when Authorization header is missing", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api-keys",
    });

    expect(response.statusCode).toBe(401);
    const body = JSON.parse(response.body);
    expect(body.error.message).toBe("Authorization header required");
  });

  it("returns 401 when Authorization header does not start with Bearer", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api-keys",
      headers: { authorization: "Basic abc123" },
    });

    expect(response.statusCode).toBe(401);
    const body = JSON.parse(response.body);
    expect(body.error.message).toBe("Authorization header required");
  });

  it("returns 401 when token is invalid", async () => {
    mockVerifyToken.mockImplementation(() => {
      throw new Error("invalid token");
    });

    const response = await app.inject({
      method: "GET",
      url: "/api-keys",
      headers: { authorization: "Bearer bad-token" },
    });

    expect(response.statusCode).toBe(401);
    const body = JSON.parse(response.body);
    expect(body.error.message).toBe("Invalid or expired token");
  });

  // -------------------------------------------------------------------------
  // POST /api-keys — create key
  // -------------------------------------------------------------------------
  it("POST /api-keys creates a new key and returns 201", async () => {
    mockVerifyToken.mockReturnValue({ userId: 1, email: "test@test.com", plan: "free" });

    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 10,
          key_prefix: "fda_abcd",
          name: "my-key",
          is_active: true,
          created_at: "2025-01-01T00:00:00Z",
        },
      ],
    });

    const response = await app.inject({
      method: "POST",
      url: "/api-keys",
      headers: { authorization: "Bearer valid-token" },
      payload: { name: "my-key" },
    });

    expect(response.statusCode).toBe(201);
    const body = JSON.parse(response.body);
    expect(body.data).toHaveLength(1);
    expect(body.data[0].id).toBe(10);
    expect(body.data[0].key).toMatch(/^fda_/);
    expect(body.data[0].keyPrefix).toBe("fda_abcd");
    expect(body.data[0].name).toBe("my-key");
    expect(body.data[0].createdAt).toBe("2025-01-01T00:00:00Z");
    expect(body.meta).toEqual({ total: 1, limit: 1, offset: 0 });
  });

  it("POST /api-keys uses 'default' as name when not provided", async () => {
    mockVerifyToken.mockReturnValue({ userId: 1, email: "test@test.com", plan: "free" });

    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 11,
          key_prefix: "fda_wxyz",
          name: "default",
          is_active: true,
          created_at: "2025-01-01T00:00:00Z",
        },
      ],
    });

    const response = await app.inject({
      method: "POST",
      url: "/api-keys",
      headers: { authorization: "Bearer valid-token" },
      payload: {},
    });

    expect(response.statusCode).toBe(201);
    const insertParams = mockPool.query.mock.calls[0][1];
    expect(insertParams[3]).toBe("default"); // name param
  });

  // -------------------------------------------------------------------------
  // GET /api-keys — list keys
  // -------------------------------------------------------------------------
  it("GET /api-keys returns list of keys for authenticated user", async () => {
    mockVerifyToken.mockReturnValue({ userId: 5, email: "user@test.com", plan: "pro" });

    mockPool.query.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          key_prefix: "fda_aaaa",
          name: "key-one",
          is_active: true,
          created_at: "2025-01-01T00:00:00Z",
          last_used_at: "2025-01-10T00:00:00Z",
        },
        {
          id: 2,
          key_prefix: "fda_bbbb",
          name: "key-two",
          is_active: false,
          created_at: "2025-02-01T00:00:00Z",
          last_used_at: null,
        },
      ],
    });

    const response = await app.inject({
      method: "GET",
      url: "/api-keys",
      headers: { authorization: "Bearer valid-token" },
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.data).toHaveLength(2);
    expect(body.data[0].keyPrefix).toBe("fda_aaaa");
    expect(body.data[0].isActive).toBe(true);
    expect(body.data[1].keyPrefix).toBe("fda_bbbb");
    expect(body.data[1].isActive).toBe(false);
    expect(body.meta.total).toBe(2);
  });

  it("GET /api-keys returns empty data when user has no keys", async () => {
    mockVerifyToken.mockReturnValue({ userId: 5, email: "user@test.com", plan: "pro" });

    mockPool.query.mockResolvedValueOnce({ rows: [] });

    const response = await app.inject({
      method: "GET",
      url: "/api-keys",
      headers: { authorization: "Bearer valid-token" },
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.data).toEqual([]);
    expect(body.meta.total).toBe(0);
  });

  // -------------------------------------------------------------------------
  // DELETE /api-keys/:id — revoke key
  // -------------------------------------------------------------------------
  it("DELETE /api-keys/:id revokes key and returns success", async () => {
    mockVerifyToken.mockReturnValue({ userId: 3, email: "user@test.com", plan: "free" });

    mockPool.query.mockResolvedValueOnce({
      rows: [{ id: 15 }],
    });

    const response = await app.inject({
      method: "DELETE",
      url: "/api-keys/15",
      headers: { authorization: "Bearer valid-token" },
    });

    expect(response.statusCode).toBe(200);
    const body = JSON.parse(response.body);
    expect(body.data).toEqual([{ id: 15, revoked: true }]);
    expect(body.meta).toEqual({ total: 1, limit: 1, offset: 0 });
  });

  it("DELETE /api-keys/:id returns 404 when key not found", async () => {
    mockVerifyToken.mockReturnValue({ userId: 3, email: "user@test.com", plan: "free" });

    mockPool.query.mockResolvedValueOnce({ rows: [] });

    const response = await app.inject({
      method: "DELETE",
      url: "/api-keys/999",
      headers: { authorization: "Bearer valid-token" },
    });

    expect(response.statusCode).toBe(404);
    const body = JSON.parse(response.body);
    expect(body.error.message).toBe("API key not found");
  });

  it("DELETE /api-keys/:id returns 400 for non-numeric ID", async () => {
    mockVerifyToken.mockReturnValue({ userId: 3, email: "user@test.com", plan: "free" });

    const response = await app.inject({
      method: "DELETE",
      url: "/api-keys/abc",
      headers: { authorization: "Bearer valid-token" },
    });

    expect(response.statusCode).toBe(400);
    const body = JSON.parse(response.body);
    expect(body.error.message).toBe("Invalid key ID");
  });
});
