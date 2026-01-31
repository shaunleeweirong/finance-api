import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from "vitest";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { createHash } from "crypto";

// ---------------------------------------------------------------------------
// vi.hoisted — mock functions accessible in both mock factories and tests
// ---------------------------------------------------------------------------
const {
  mockPoolQuery,
  mockRedisGet,
  mockRedisSet,
  mockRedisIncr,
  mockRedisExpire,
  TEST_JWT_SECRET,
} = vi.hoisted(() => ({
  mockPoolQuery: vi.fn(),
  mockRedisGet: vi.fn(),
  mockRedisSet: vi.fn(),
  mockRedisIncr: vi.fn(),
  mockRedisExpire: vi.fn(),
  TEST_JWT_SECRET: "test-secret-key-for-e2e-testing",
}));

// ---------------------------------------------------------------------------
// Mock external dependencies — must come before any source imports
// ---------------------------------------------------------------------------
vi.mock("../../src/config/index.js", () => ({
  config: {
    DATABASE_URL: "postgresql://localhost/test",
    REDIS_URL: "redis://localhost:6379",
    PORT: 0,
    JWT_SECRET: TEST_JWT_SECRET,
    SEC_USER_AGENT: "test-agent",
    STRIPE_SECRET_KEY: undefined,
    STRIPE_WEBHOOK_SECRET: undefined,
  },
}));

vi.mock("../../src/config/database.js", () => ({
  pool: {
    query: mockPoolQuery,
    on: vi.fn(),
  },
}));

vi.mock("../../src/config/redis.js", () => ({
  redis: {
    get: mockRedisGet,
    set: mockRedisSet,
    incr: mockRedisIncr,
    expire: mockRedisExpire,
    keys: vi.fn().mockResolvedValue([]),
    del: vi.fn().mockResolvedValue(0),
    on: vi.fn(),
    status: "ready",
  },
}));

// ---------------------------------------------------------------------------
// Import the Fastify app AFTER mocks are in place
// ---------------------------------------------------------------------------
import { app } from "../../src/server.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Hash an API key the same way the authenticate middleware does. */
function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/** Create a signed JWT for a test user. */
function createTestToken(
  payload: { userId: number; email: string; plan: string } = {
    userId: 1,
    email: "test@example.com",
    plan: "free",
  },
): string {
  return jwt.sign(payload, TEST_JWT_SECRET, { expiresIn: "1h" });
}

// ---------------------------------------------------------------------------
// Setup / teardown
// ---------------------------------------------------------------------------
beforeAll(async () => {
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.clearAllMocks();

  // Default Redis stubs — most tests need these to not block
  mockRedisGet.mockResolvedValue(null);
  mockRedisSet.mockResolvedValue("OK");
  mockRedisIncr.mockResolvedValue(1);
  mockRedisExpire.mockResolvedValue(1);
});

// ===========================================================================
// 1. Health check
// ===========================================================================
describe("Health check", () => {
  it("GET /health returns 200 with { status: 'ok' }", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/health",
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body).toEqual({ status: "ok" });
  });
});

// ===========================================================================
// 2. Auth flow
// ===========================================================================
describe("Auth flow", () => {
  describe("POST /v1/auth/register", () => {
    it("returns 201 with user and token on successful registration", async () => {
      // First query: check existing user — none found
      mockPoolQuery.mockResolvedValueOnce({ rows: [] });
      // Second query: insert user
      mockPoolQuery.mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            email: "newuser@example.com",
            plan: "free",
            created_at: "2025-01-01T00:00:00Z",
          },
        ],
      });

      const response = await app.inject({
        method: "POST",
        url: "/v1/auth/register",
        payload: { email: "newuser@example.com", password: "securepassword123" },
      });

      expect(response.statusCode).toBe(201);
      const body = response.json();

      // Response follows the success() format: { data: [...], meta: {...} }
      expect(body).toHaveProperty("data");
      expect(body).toHaveProperty("meta");
      expect(body.data).toHaveLength(1);
      expect(body.data[0]).toHaveProperty("user");
      expect(body.data[0]).toHaveProperty("token");
      expect(body.data[0].user.email).toBe("newuser@example.com");
      expect(body.data[0].user.plan).toBe("free");
      expect(typeof body.data[0].token).toBe("string");
    });

    it("returns 409 when email already exists", async () => {
      mockPoolQuery.mockResolvedValueOnce({ rows: [{ id: 1 }] });

      const response = await app.inject({
        method: "POST",
        url: "/v1/auth/register",
        payload: { email: "existing@example.com", password: "securepassword123" },
      });

      expect(response.statusCode).toBe(409);
      const body = response.json();
      expect(body).toHaveProperty("error");
      expect(body.error.message).toBe("Email already registered");
    });

    it("returns 400 when email or password is missing", async () => {
      const response = await app.inject({
        method: "POST",
        url: "/v1/auth/register",
        payload: { email: "test@example.com" },
      });

      expect(response.statusCode).toBe(400);
      const body = response.json();
      expect(body).toHaveProperty("error");
      expect(body.error.message).toContain("required");
    });
  });

  describe("POST /v1/auth/login", () => {
    it("returns 200 with user and token on successful login", async () => {
      const passwordHash = await bcrypt.hash("correctpassword", 10);
      mockPoolQuery.mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            email: "login@example.com",
            password_hash: passwordHash,
            plan: "pro",
          },
        ],
      });

      const response = await app.inject({
        method: "POST",
        url: "/v1/auth/login",
        payload: { email: "login@example.com", password: "correctpassword" },
      });

      expect(response.statusCode).toBe(200);
      const body = response.json();

      expect(body).toHaveProperty("data");
      expect(body).toHaveProperty("meta");
      expect(body.data).toHaveLength(1);
      expect(body.data[0]).toHaveProperty("user");
      expect(body.data[0]).toHaveProperty("token");
      expect(body.data[0].user.email).toBe("login@example.com");
      expect(body.data[0].user.plan).toBe("pro");
      expect(typeof body.data[0].token).toBe("string");
    });

    it("returns 401 with wrong password", async () => {
      const passwordHash = await bcrypt.hash("correctpassword", 10);
      mockPoolQuery.mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            email: "login@example.com",
            password_hash: passwordHash,
            plan: "free",
          },
        ],
      });

      const response = await app.inject({
        method: "POST",
        url: "/v1/auth/login",
        payload: { email: "login@example.com", password: "wrongpassword" },
      });

      expect(response.statusCode).toBe(401);
      const body = response.json();
      expect(body).toHaveProperty("error");
      expect(body.error.message).toBe("Invalid email or password");
    });
  });

  describe("GET /v1/auth/me", () => {
    it("returns 200 with user data when valid Bearer token is provided", async () => {
      const token = createTestToken({
        userId: 1,
        email: "me@example.com",
        plan: "free",
      });

      // getUserById query
      mockPoolQuery.mockResolvedValueOnce({
        rows: [
          {
            id: 1,
            email: "me@example.com",
            plan: "free",
            stripe_customer_id: null,
            created_at: "2025-01-15T12:00:00Z",
          },
        ],
      });

      const response = await app.inject({
        method: "GET",
        url: "/v1/auth/me",
        headers: { authorization: `Bearer ${token}` },
      });

      expect(response.statusCode).toBe(200);
      const body = response.json();
      expect(body).toHaveProperty("data");
      expect(body.data).toHaveLength(1);
      expect(body.data[0].id).toBe(1);
      expect(body.data[0].email).toBe("me@example.com");
      expect(body.data[0].plan).toBe("free");
    });

    it("returns 401 when no token is provided", async () => {
      const response = await app.inject({
        method: "GET",
        url: "/v1/auth/me",
      });

      expect(response.statusCode).toBe(401);
      const body = response.json();
      expect(body).toHaveProperty("error");
      expect(body.error.status).toBe(401);
    });

    it("returns 401 when token is invalid", async () => {
      const response = await app.inject({
        method: "GET",
        url: "/v1/auth/me",
        headers: { authorization: "Bearer invalid.token.here" },
      });

      expect(response.statusCode).toBe(401);
      const body = response.json();
      expect(body).toHaveProperty("error");
    });
  });
});

// ===========================================================================
// 3. Data endpoints require API key
// ===========================================================================
describe("Data endpoints require API key", () => {
  const TEST_API_KEY = "fda_testapikey1234567890abcdef";
  const TEST_KEY_HASH = hashApiKey(TEST_API_KEY);

  it("GET /v1/profile/AAPL without X-API-Key returns 401", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/v1/profile/AAPL",
    });

    expect(response.statusCode).toBe(401);
    const body = response.json();
    expect(body).toHaveProperty("error");
    expect(body.error.message).toContain("API key");
  });

  it("GET /v1/profile/AAPL with valid X-API-Key returns 200", async () => {
    // authenticate middleware: Redis cache miss, then DB lookup for api key
    mockRedisGet.mockResolvedValueOnce(null);
    mockPoolQuery.mockResolvedValueOnce({
      rows: [{ key_id: 1, user_id: 1, plan: "free" }],
    });
    // redis.set for caching the api key
    mockRedisSet.mockResolvedValueOnce("OK");
    // pool.query for UPDATE last_used_at (fire-and-forget)
    mockPoolQuery.mockResolvedValueOnce({ rows: [] });

    // rate-limit middleware: redis.incr for per-second burst
    mockRedisIncr.mockResolvedValueOnce(1);
    mockRedisExpire.mockResolvedValueOnce(1);
    // rate-limit middleware: redis.incr for daily quota
    mockRedisIncr.mockResolvedValueOnce(1);
    mockRedisExpire.mockResolvedValueOnce(1);

    // cache middleware: redis.get for cache check (miss)
    mockRedisGet.mockResolvedValueOnce(null);

    // getCompanyByTicker query
    mockPoolQuery.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          cik: "0000320193",
          ticker: "AAPL",
          name: "Apple Inc",
          sic_code: "3571",
          sector: "Technology",
          industry: "Consumer Electronics",
          exchange: "NASDAQ",
          fiscal_year_end: "0930",
        },
      ],
    });

    const response = await app.inject({
      method: "GET",
      url: "/v1/profile/AAPL",
      headers: { "x-api-key": TEST_API_KEY },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body).toHaveProperty("data");
    expect(body.data).toHaveLength(1);
    expect(body.data[0].ticker).toBe("AAPL");
    expect(body.data[0].name).toBe("Apple Inc");
  });

  it("GET /v1/profile/AAPL with apikey query param also works", async () => {
    // authenticate middleware: Redis cache miss, then DB lookup
    mockRedisGet.mockResolvedValueOnce(null);
    mockPoolQuery.mockResolvedValueOnce({
      rows: [{ key_id: 1, user_id: 1, plan: "pro" }],
    });
    mockRedisSet.mockResolvedValueOnce("OK");
    mockPoolQuery.mockResolvedValueOnce({ rows: [] });

    // rate-limit
    mockRedisIncr.mockResolvedValueOnce(1);
    mockRedisExpire.mockResolvedValueOnce(1);
    mockRedisIncr.mockResolvedValueOnce(1);
    mockRedisExpire.mockResolvedValueOnce(1);

    // cache miss
    mockRedisGet.mockResolvedValueOnce(null);

    // company query
    mockPoolQuery.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          cik: "0000320193",
          ticker: "AAPL",
          name: "Apple Inc",
          sic_code: "3571",
          sector: "Technology",
          industry: "Consumer Electronics",
          exchange: "NASDAQ",
          fiscal_year_end: "0930",
        },
      ],
    });

    const response = await app.inject({
      method: "GET",
      url: `/v1/profile/AAPL?apikey=${TEST_API_KEY}`,
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();
    expect(body.data[0].ticker).toBe("AAPL");
  });
});

// ===========================================================================
// 4. Response format
// ===========================================================================
describe("Response format", () => {
  const TEST_API_KEY = "fda_testapikey1234567890abcdef";

  /** Set up mocks for an authenticated data request through the middleware chain. */
  function setupAuthenticatedRequest() {
    // authenticate middleware
    mockRedisGet.mockResolvedValueOnce(null);
    mockPoolQuery.mockResolvedValueOnce({
      rows: [{ key_id: 1, user_id: 1, plan: "free" }],
    });
    mockRedisSet.mockResolvedValueOnce("OK");
    mockPoolQuery.mockResolvedValueOnce({ rows: [] });

    // rate-limit
    mockRedisIncr.mockResolvedValueOnce(1);
    mockRedisExpire.mockResolvedValueOnce(1);
    mockRedisIncr.mockResolvedValueOnce(1);
    mockRedisExpire.mockResolvedValueOnce(1);

    // cache miss
    mockRedisGet.mockResolvedValueOnce(null);
  }

  it("successful data response has { data: [...], meta: {...} }", async () => {
    setupAuthenticatedRequest();

    // company query
    mockPoolQuery.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          cik: "0000320193",
          ticker: "AAPL",
          name: "Apple Inc",
          sic_code: "3571",
          sector: "Technology",
          industry: "Consumer Electronics",
          exchange: "NASDAQ",
          fiscal_year_end: "0930",
        },
      ],
    });

    const response = await app.inject({
      method: "GET",
      url: "/v1/profile/AAPL",
      headers: { "x-api-key": TEST_API_KEY },
    });

    expect(response.statusCode).toBe(200);
    const body = response.json();

    // Verify success response structure
    expect(body).toHaveProperty("data");
    expect(body).toHaveProperty("meta");
    expect(Array.isArray(body.data)).toBe(true);
    expect(body.meta).toHaveProperty("total");
    expect(body.meta).toHaveProperty("limit");
    expect(body.meta).toHaveProperty("offset");
  });

  it("error response has { error: { message, status } }", async () => {
    // No API key → 401 from authenticate middleware
    const response = await app.inject({
      method: "GET",
      url: "/v1/profile/AAPL",
    });

    expect(response.statusCode).toBe(401);
    const body = response.json();

    // Verify error response structure
    expect(body).toHaveProperty("error");
    expect(body.error).toHaveProperty("message");
    expect(body.error).toHaveProperty("status");
    expect(typeof body.error.message).toBe("string");
    expect(typeof body.error.status).toBe("number");
  });

  it("auth error response also follows { error: { message, status } } format", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/v1/auth/register",
      payload: {},
    });

    expect(response.statusCode).toBe(400);
    const body = response.json();

    expect(body).toHaveProperty("error");
    expect(body.error).toHaveProperty("message");
    expect(body.error).toHaveProperty("status");
    expect(body.error.status).toBe(400);
  });
});

// ===========================================================================
// 5. Rate limiting headers
// ===========================================================================
describe("Rate limiting headers", () => {
  const TEST_API_KEY = "fda_ratelimittestkey12345678";

  it("data endpoint response includes X-RateLimit-Limit and X-RateLimit-Remaining headers", async () => {
    // authenticate middleware
    mockRedisGet.mockResolvedValueOnce(null);
    mockPoolQuery.mockResolvedValueOnce({
      rows: [{ key_id: 1, user_id: 1, plan: "free" }],
    });
    mockRedisSet.mockResolvedValueOnce("OK");
    mockPoolQuery.mockResolvedValueOnce({ rows: [] });

    // rate-limit: per-second burst
    mockRedisIncr.mockResolvedValueOnce(1);
    mockRedisExpire.mockResolvedValueOnce(1);
    // rate-limit: daily quota (return count = 1 so remaining = dailyQuota - 1)
    mockRedisIncr.mockResolvedValueOnce(1);
    mockRedisExpire.mockResolvedValueOnce(1);

    // cache miss
    mockRedisGet.mockResolvedValueOnce(null);

    // company query
    mockPoolQuery.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          cik: "0000320193",
          ticker: "AAPL",
          name: "Apple Inc",
          sic_code: "3571",
          sector: "Technology",
          industry: "Consumer Electronics",
          exchange: "NASDAQ",
          fiscal_year_end: "0930",
        },
      ],
    });

    const response = await app.inject({
      method: "GET",
      url: "/v1/profile/AAPL",
      headers: { "x-api-key": TEST_API_KEY },
    });

    expect(response.statusCode).toBe(200);

    // Free plan daily quota = 500
    expect(response.headers["x-ratelimit-limit"]).toBeDefined();
    expect(response.headers["x-ratelimit-remaining"]).toBeDefined();

    // Verify the values are sensible numbers
    const limit = Number(response.headers["x-ratelimit-limit"]);
    const remaining = Number(response.headers["x-ratelimit-remaining"]);
    expect(limit).toBeGreaterThan(0);
    expect(remaining).toBeGreaterThanOrEqual(0);
    expect(remaining).toBeLessThanOrEqual(limit);
  });

  it("includes X-RateLimit-Reset header", async () => {
    // authenticate
    mockRedisGet.mockResolvedValueOnce(null);
    mockPoolQuery.mockResolvedValueOnce({
      rows: [{ key_id: 2, user_id: 2, plan: "pro" }],
    });
    mockRedisSet.mockResolvedValueOnce("OK");
    mockPoolQuery.mockResolvedValueOnce({ rows: [] });

    // rate-limit
    mockRedisIncr.mockResolvedValueOnce(1);
    mockRedisExpire.mockResolvedValueOnce(1);
    mockRedisIncr.mockResolvedValueOnce(1);
    mockRedisExpire.mockResolvedValueOnce(1);

    // cache miss
    mockRedisGet.mockResolvedValueOnce(null);

    // company query
    mockPoolQuery.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          cik: "0000320193",
          ticker: "AAPL",
          name: "Apple Inc",
          sic_code: "3571",
          sector: "Technology",
          industry: "Consumer Electronics",
          exchange: "NASDAQ",
          fiscal_year_end: "0930",
        },
      ],
    });

    const response = await app.inject({
      method: "GET",
      url: "/v1/profile/AAPL",
      headers: { "x-api-key": TEST_API_KEY },
    });

    expect(response.statusCode).toBe(200);
    expect(response.headers["x-ratelimit-reset"]).toBeDefined();
    expect(response.headers["x-ratelimit-reset"]).toMatch(/T00:00:00Z$/);
  });

  it("rate limit values reflect the user plan", async () => {
    // authenticate — pro plan user
    mockRedisGet.mockResolvedValueOnce(null);
    mockPoolQuery.mockResolvedValueOnce({
      rows: [{ key_id: 3, user_id: 3, plan: "pro" }],
    });
    mockRedisSet.mockResolvedValueOnce("OK");
    mockPoolQuery.mockResolvedValueOnce({ rows: [] });

    // rate-limit: per-second
    mockRedisIncr.mockResolvedValueOnce(1);
    mockRedisExpire.mockResolvedValueOnce(1);
    // rate-limit: daily (count = 10)
    mockRedisIncr.mockResolvedValueOnce(10);
    mockRedisExpire.mockResolvedValueOnce(1);

    // cache miss
    mockRedisGet.mockResolvedValueOnce(null);

    // company query
    mockPoolQuery.mockResolvedValueOnce({
      rows: [
        {
          id: 1,
          cik: "0000320193",
          ticker: "AAPL",
          name: "Apple Inc",
          sic_code: "3571",
          sector: null,
          industry: null,
          exchange: null,
          fiscal_year_end: null,
        },
      ],
    });

    const response = await app.inject({
      method: "GET",
      url: "/v1/profile/AAPL",
      headers: { "x-api-key": TEST_API_KEY },
    });

    expect(response.statusCode).toBe(200);

    // Pro plan daily quota = 50000
    const limit = Number(response.headers["x-ratelimit-limit"]);
    expect(limit).toBe(50000);

    // remaining = 50000 - 10 = 49990
    const remaining = Number(response.headers["x-ratelimit-remaining"]);
    expect(remaining).toBe(49990);
  });
});
